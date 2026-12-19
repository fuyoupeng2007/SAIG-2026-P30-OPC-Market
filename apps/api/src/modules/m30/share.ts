import { receiveInvite } from "./serveChat.ts";
import { createServer, type Server } from "node:http";
import { networkInterfaces } from "node:os";
import { randomUUID } from "node:crypto";
import type { Express } from "express";
import type { Shop } from "./model.ts";
import { website } from "./website.ts";
const localNet = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
export function networks() {
  return Object.entries(networkInterfaces())
    .filter(
      ([name]) =>
        !/VMware|Hyper-V|VirtualBox|vEthernet|Wsl|Docker|loopback/i.test(name),
    )
    .flatMap(([name, entries]) =>
      (entries ?? [])
        .filter(
          (n) => !n.internal && n.family === "IPv4" && localNet.test(n.address),
        )
        .map((n) => ({ ip: n.address, name })),
    );
}
type Invite = { ip: string; path: string; until: number; url: string };
export function attachSharing(
  app: Express,
  find: (slug: string) => Shop | undefined,
) {
  const invitations = new Map<string, Invite>();
  const listeners = new Map<string, Server>();
  let pending = false;
  function stop(slug: string) {
    const old = invitations.get(slug);
    if (!old) return;
    invitations.delete(slug);
    if (![...invitations.values()].some((i) => i.ip === old.ip)) {
      const server = listeners.get(old.ip);
      listeners.delete(old.ip);
      server?.close();
      server?.closeAllConnections();
    }
  }
  async function start(ip: string) {
    if (listeners.has(ip)) return;
    const svr = createServer((req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("X-Robots-Tag", "noindex,nofollow");
      const active = [...invitations.entries()].find(
        ([, x]) => x.ip === ip && x.until > Date.now() && x.path === req.url,
      );
      const shop = active && find(active[0]);
      if (
        !shop ||
        req.headers.host !== ip + ":3004" ||
        !localNet.test(req.socket.remoteAddress || "") ||
        (req.method !== "GET" && req.method !== "POST")
      ) {
        res.writeHead(404);
        res.end();
        return;
      }
      if (req.method === "POST") {
        void receiveInvite(shop, req, res);
        return;
      }
      try {
        const page = website(shop, true);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(page);
      } catch {
        res.writeHead(503);
        res.end("Shop unavailable");
      }
    });
    await new Promise<void>((resolve, reject) => {
      svr.once("error", reject);
      svr.listen(3004, ip, () => resolve());
    });
    svr.unref();
    listeners.set(ip, svr);
  }
  const base = "/api/shops/:slug";
  app.get(base + "/website", (req, res) => {
    const s = find(String(req.params.slug));
    if (!s) {
      res.sendStatus(404);
      return;
    }
    res.attachment("index.html").type("html").send(website(s));
  });
  app.get(base + "/invite", (req, res) => {
    res.json({
      networks: networks(),
      invite: invitations.get(String(req.params.slug)) ?? null,
    });
  });
  app.post(base + "/invite", async (req, res) => {
    if (
      req.get("x-market-share") !== "30" ||
      !/^http:\/\/(localhost|127\.0\.0\.1):3004$/.test(req.get("origin") || "")
    ) {
      res.sendStatus(403);
      return;
    }
    if (pending) {
      res.sendStatus(409);
      return;
    }
    const slug = String(req.params.slug);
    if (req.body?.stop === true) {
      stop(slug);
      res.json({ invite: null });
      return;
    }
    const ip = String(req.body?.ip);
    const shop = find(slug);
    if (!shop || !networks().some((n) => n.ip === ip)) {
      res.sendStatus(400);
      return;
    }
    pending = true;
    try {
      website(shop);
      const old = invitations.get(slug);
      if (old?.ip === ip && old.until > Date.now()) {
        res.json({ invite: old });
        return;
      }
      await start(ip);
      if (old && old.ip !== ip) stop(slug);
      const path = "/visit/" + randomUUID();
      const ttl = 2 * 60 * 60 * 1000;
      const invite = {
        path,
        ip,
        until: Date.now() + ttl,
        url: "http://" + ip + ":3004" + path,
      };
      invitations.set(slug, invite);
      setTimeout(() => {
        if (invitations.get(slug) === invite) stop(slug);
      }, ttl).unref();
      res.json({ invite });
    } catch {
      res
        .status(503)
        .json({ error: "无法开启同网分享，请检查所选网络和 3004 端口。" });
    } finally {
      pending = false;
    }
  });
  return stop;
}
