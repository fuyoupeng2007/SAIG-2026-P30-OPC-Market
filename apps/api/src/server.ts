import { serveConversation } from "./modules/m30/serveChat.ts";
import { attachSharing } from "./modules/m30/share.ts";
import { dictation } from "./modules/m30/speech.ts";
import express from "express";
import { networkInterfaces } from "node:os";
import {
  readFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { audit } from "./core/compliance.ts";
import { DEFAULT_DB_PATH, SpuDatabase } from "./core/db.ts";
import { answer } from "./modules/m30/agent.ts";
import { parse } from "./modules/m30/parser.ts";
import { withSampleDetails } from "./modules/m30/profiles.ts";
import { samples } from "./modules/m30/samples.ts";
import {
  fields,
  topicKeys,
  checkLedger,
  forTrial,
  keys,
  type Ledger,
  type Shop,
} from "./modules/m30/model.ts";
import { snapshot } from "./modules/m30/snapshot.ts";

function validate(s: Ledger, preview = false) {
  if (
    !s ||
    (s.extra !== undefined &&
      (!s.extra ||
        typeof s.extra !== "object" ||
        Array.isArray(s.extra) ||
        Object.keys(s.extra).some(
          (k) =>
            !topicKeys.includes(k as any) ||
            typeof (s.extra as Record<string, unknown>)[k] !== "string",
        ))) ||
    !Array.isArray(s.products) ||
    !Array.isArray(s.faq) ||
    s.products.length > 40 ||
    s.faq.length > 40
  )
    return false;
  if (
    !s.products.every(
      (p) =>
        p &&
        typeof p.name === "string" &&
        p.name.trim() &&
        Number.isFinite(p.price) &&
        p.price > 0 &&
        p.price <= 1e7 &&
        Number(p.price.toFixed(2)) === p.price &&
        typeof p.sold === "boolean" &&
        typeof p.desc === "string",
    )
  )
    return false;
  if (
    !s.faq.every(
      (f) =>
        f &&
        typeof f.q === "string" &&
        f.q.trim() &&
        typeof f.a === "string" &&
        f.a.trim(),
    )
  )
    return false;
  return (
    fields(s).every((f) => typeof f === "string" && f.length <= 200) &&
    [s.name, s.owner, s.hours, ...keys.map((k) => s[k])].every((f) =>
      f.trim(),
    ) &&
    !checkLedger(s, preview).length
  );
}
export function createApi(file = "data/shops.json", dbPath?: string) {
  const app = express();
  const resolvedDbPath =
    dbPath ??
    (file === "data/shops.json"
      ? DEFAULT_DB_PATH
      : file.replace(/\.json$/i, "") + ".db");
  let shops: Shop[] = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : structuredClone(samples);
  const spuDb = new SpuDatabase(resolvedDbPath, shops);
  app.locals.spuDb = spuDb;
  function commit(next: Shop[]) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + ".tmp", JSON.stringify(next, null, 2));
    renameSync(file + ".tmp", file);
    const keepSlugs = new Set(next.map((s) => s.slug));
    for (const s of next) spuDb.upsertShop(s);
    for (const existing of spuDb.listShops()) {
      if (!keepSlugs.has(existing.slug)) spuDb.deleteShop(existing.slug);
    }
    shops = next;
  }
  function normalizeShopBody(body: Record<string, unknown>, existing?: Shop): Shop | { error: string; hits?: string[] } {
    const products = Array.isArray(body.products)
      ? body.products
      : existing?.products ?? [];
    const faq = Array.isArray(body.faq) ? body.faq : existing?.faq ?? [];
    const draft: Ledger = {
      name: typeof body.name === "string" ? body.name.trim() : existing?.name ?? "",
      owner: typeof body.owner === "string" ? body.owner.trim() : existing?.owner ?? "",
      stall: typeof body.stall === "string" ? body.stall.trim() : existing?.stall ?? "A-01",
      hours: typeof body.hours === "string" ? body.hours.trim() : existing?.hours ?? "周末 10:00–18:00",
      custom: typeof body.custom === "string" ? body.custom.trim() : existing?.custom ?? "如需定制请先咨询摊主",
      shipping: typeof body.shipping === "string" ? body.shipping.trim() : existing?.shipping ?? "支持到摊自提",
      returns: typeof body.returns === "string" ? body.returns.trim() : existing?.returns ?? "质量问题 7 天内可换",
      products,
      faq,
      ...(existing?.extra ? { extra: existing.extra } : {}),
    };
    if (!validate(draft)) {
      return { error: "请核对店名、摊位号（如 A-08）、商品价格、FAQ 及合规要求" };
    }
    const unsafe = [
      ...new Set(fields(draft).flatMap((f) => audit(f).hits.map((h) => h.word))),
    ];
    if (unsafe.length) return { error: "请移除风险词", hits: unsafe };
    return {
      ...draft,
      slug:
        existing?.slug ||
        (typeof body.slug === "string" && /^[\w-]{2,32}$/.test(body.slug)
          ? body.slug
          : "shop-" + randomUUID().slice(0, 8)),
      sample: existing?.sample ?? false,
      seconds: existing?.seconds ?? 0,
    };
  }
  app.use(express.json({ limit: "64kb" }));
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use("/api/shop-voice", dictation);
  app.get("/api/health", (_req, res) =>
    res.json({ ok: true, shops: shops.length, db: spuDb.overview().journalMode }),
  );
  // ---- SQLite 持久化总览与 4 模块 CRUD API ----
  app.get("/api/db/overview", (_req, res) => res.json(spuDb.overview()));
  app.post("/api/db/seed", (_req, res) => {
    const overview = spuDb.seed(samples);
    shops = spuDb.listShops();
    res.json({ ok: true, overview });
  });

  // #30 opc_shops
  app.get("/api/db/opc-shops", (_req, res) =>
    res.json(spuDb.listShops().map(withSampleDetails)),
  );
  app.get("/api/db/opc-shops/:slug", (req, res) => {
    const shop = spuDb.getShop(req.params.slug);
    if (!shop) {
      res.status(404).json({ error: "店铺不存在" });
      return;
    }
    res.json(withSampleDetails(shop));
  });
  app.post("/api/db/opc-shops", (req, res) => {
    const result = normalizeShopBody(req.body || {});
    if ("error" in result) {
      res.status(422).json(result);
      return;
    }
    if (spuDb.getShop(result.slug)) {
      res.status(409).json({ error: "店铺 slug 已存在" });
      return;
    }
    const next = [result, ...shops.filter((s) => s.slug !== result.slug)];
    commit(next);
    res.status(201).json(withSampleDetails(result));
  });
  app.put("/api/db/opc-shops/:slug", (req, res) => {
    const existing = spuDb.getShop(req.params.slug);
    if (!existing) {
      res.status(404).json({ error: "店铺不存在" });
      return;
    }
    const result = normalizeShopBody(req.body || {}, existing);
    if ("error" in result) {
      res.status(422).json(result);
      return;
    }
    const foundInMemory = shops.some((s) => s.slug === existing.slug);
    const next = foundInMemory
      ? shops.map((s) => (s.slug === existing.slug ? result : s))
      : [result, ...shops];
    commit(next);
    res.json(withSampleDetails(result));
  });
  app.delete("/api/db/opc-shops/:slug", (req, res) => {
    const existing = spuDb.getShop(req.params.slug);
    if (!existing) {
      res.status(404).json({ error: "店铺不存在" });
      return;
    }
    if (existing.sample) {
      res.status(409).json({ error: "保留示例店铺，无法删除" });
      return;
    }
    commit(shops.filter((s) => s.slug !== existing.slug));
    stopSharing(existing.slug);
    res.sendStatus(204);
  });

  app.get("/api/network-info", (_req, res) => {
    const ips = Object.values(networkInterfaces())
      .flat()
      .filter(
        (n) =>
          n &&
          !n.internal &&
          n.family === "IPv4" &&
          /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address),
      )
      .map((n) => n!.address);
    res.json({ ips: [...new Set(ips)], port: 3004 });
  });
  const base = "/api/shops";
  app.post("/api/parse", (req, res) =>
    res.json(parse(String(req.body?.text || ""))),
  );
  app.get(base, (_req, res) => res.json(shops.map(withSampleDetails)));
  app.get(base + "/:slug", (req, res) => {
    const shop = shops.find((s) => s.slug === req.params.slug);
    if (shop) res.json(withSampleDetails(shop));
    else res.status(404).json({ error: "店铺不存在" });
  });
  app.get(base + "/:slug/html", (req, res) => {
    const s = shops.find((s) => s.slug === req.params.slug);
    if (!s) {
      res.sendStatus(404);
      return;
    }
    res
      .attachment(s.slug + ".html")
      .type("html")
      .send(snapshot(withSampleDetails(s)));
  });
  app.post(base + "/:slug/ask", (req, res) => {
    const s = shops.find((s) => s.slug === req.params.slug);
    if (!s) {
      res.sendStatus(404);
      return;
    }
    res.json(
      answer(
        withSampleDetails(s),
        String(req.body?.question || ""),
        Number.isInteger(req.body?.index) ? req.body.index : undefined,
      ),
    );
  });
  app.use(base, (req, res, next) => {
    const local = (host: string) => /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(host);
    if (
      !local(req.socket.remoteAddress || "") ||
      !local(req.get("x-forwarded-for") || "127.0.0.1") ||
      !["127.0.0.1", "localhost", "[::1]"].includes(req.hostname) ||
      (req.get("origin") &&
        !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):(3004|8004)$/.test(
          req.get("origin")!,
        ))
    ) {
      res.status(403).json({ error: "请在本机 localhost:3004 管理店铺" });
      return;
    }
    next();
  });
  app.post(base + "/draft/chat", async (req, res) => {
    const raw = req.body?.draft;
    if (
      !req.is("application/json") ||
      !raw ||
      !["name", "hours", "owner", "stall"].every(
        (k) => typeof raw[k] === "string",
      )
    ) {
      res.status(400).json({ error: "无法读取开店草稿，请重新试问。" });
      return;
    }
    const draft = forTrial(raw);
    if (
      !validate(draft, true) ||
      fields(draft).some((v) => audit(v).hits.length)
    ) {
      res.status(422).json({ error: "请核对商品、价格及风险提示后再试聊。" });
      return;
    }
    const shop: Shop = {
      ...draft,
      stall: draft.stall || "摊位待确认",
      slug: "draft",
      sample: false,
      seconds: 0,
    };
    await serveConversation(shop, req, res, req.body);
  });
  app.post(base + "/:slug/chat", async (req, res) => {
    const s = shops.find((x) => x.slug === req.params.slug);
    if (!s) {
      res.sendStatus(404);
      return;
    }
    if (!req.is("application/json")) {
      res.sendStatus(415);
      return;
    }
    await serveConversation(withSampleDetails(s), req, res, req.body);
  });
  const stopSharing = attachSharing(app, (slug) => {
    const s = shops.find((x) => x.slug === slug);
    return s && withSampleDetails(s);
  });
  const publish: express.RequestHandler = (req, res) => {
    const old = shops.find((s) => s.slug === req.params.slug);
    if (req.method === "PATCH" && !old) {
      res.sendStatus(404);
      return;
    }
    const raw = String(req.body?.text || "");
    const check = parse(raw);
    const s: Ledger = old
      ? { ...old, ...req.body }
      : (req.body?.draft ?? check.ledger);
    const hits = check.hits;
    if (!old && hits.length) {
      res
        .status(422)
        .json({ error: "请移除风险词", hits, rewrite: check.rewrite });
      return;
    }
    if (!validate(s)) {
      res.status(422).json({
        error: "请核对价格、必填字段与 FAQ",
        missing: old ? [] : check.missing,
      });
      return;
    }
    const unsafe = fields(s).flatMap((f) => audit(f).hits);
    if (unsafe.length || hits.length) {
      res
        .status(422)
        .json({ error: "请移除风险词", hits: [...unsafe, ...hits] });
      return;
    }
    const { name, owner, stall, hours, custom, shipping, returns } = s;
    const published: Shop = {
      ...(s.extra ? { extra: s.extra } : {}),
      name,
      owner,
      stall,
      hours,
      custom,
      shipping,
      returns,
      products: s.products.map(({ name, price, sold, desc }) => ({
        name,
        price,
        sold,
        desc,
      })),
      faq: s.faq.map(({ q, a }) => ({ q, a })),
      slug: old?.slug || randomUUID().slice(0, 12),
      sample: old?.sample || false,
      seconds:
        old?.seconds ??
        Math.max(
          0,
          Math.ceil(
            (Date.now() - (Number(req.body.started) || Date.now())) / 1000,
          ),
        ),
    };
    commit(
      old
        ? shops.map((x) => (x === old ? published : x))
        : [published, ...shops],
    );
    res.status(old ? 200 : 201).json(withSampleDetails(published));
  };
  app.post(base, publish);
  app.patch(base + "/:slug", publish);
  app.delete(base + "/:slug", (req, res) => {
    const shop = shops.find((s) => s.slug === req.params.slug);
    if (!shop) {
      res.sendStatus(404);
      return;
    }
    if (shop.sample) {
      res.status(409).json({ error: "保留示例" });
      return;
    }
    commit(shops.filter((s) => s !== shop));
    stopSharing(shop.slug);
    res.sendStatus(204);
  });
  return app;
}
