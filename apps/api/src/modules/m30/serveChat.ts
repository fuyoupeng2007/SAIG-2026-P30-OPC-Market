import type { IncomingMessage, ServerResponse } from "node:http";
import type { Shop } from "./model.ts";
import { parseChat, converse } from "./conversation.ts";
// 本机与同网邀请共用。客户端仅提供对话，店铺及价目从服务端当前账本读取。
export async function serveConversation(
  s: Shop,
  req: IncomingMessage,
  res: ServerResponse,
  body: unknown,
) {
  const turn = parseChat(body);
  if (!turn) {
    res.writeHead(400);
    res.end();
    return;
  }
  const ctl = new AbortController();
  const abort = () => ctl.abort();
  res.once("close", abort);
  const timer = setTimeout(abort, 45000);
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const send = (event: unknown) => {
    if (!res.destroyed && !res.writableEnded)
      res.write(JSON.stringify(event) + "\n");
  };
  try {
    send({ step: "正在看这家店的商品和你前面说的话…" });
    const result = await converse(s, turn, ctl.signal, () =>
      send({ step: "正在组织回答…" }),
    );
    send({ reply: result });
  } catch {
    send({ error: "这次没有答完，请再试一次。" });
  } finally {
    clearTimeout(timer);
    res.off("close", abort);
    res.end();
  }
}
export async function receiveInvite(
  s: Shop,
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (
    req.headers.origin !== "http://" + req.headers.host ||
    req.headers["x-shop-chat"] !== "30" ||
    !req.headers["content-type"]?.startsWith("application/json")
  ) {
    res.writeHead(403);
    res.end();
    return;
  }
  const blocks: Buffer[] = [];
  let length = 0;
  try {
    for await (const block of req) {
      length += block.length;
      if (length > 32768) {
        res.writeHead(413);
        res.end();
        return;
      }
      blocks.push(block);
    }
    const data = JSON.parse(Buffer.concat(blocks).toString("utf8"));
    await serveConversation(s, req, res, data);
  } catch {
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
}
