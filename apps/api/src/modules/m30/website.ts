import { buildSync } from "esbuild";
import { existsSync, readFileSync } from "node:fs";
import type { Shop } from "./model.ts";
let code = "";
export function website(s: Shop, invited = false) {
  if (!code)
    code = buildSync({
      entryPoints: ["apps/web/src/modules/m30/portable.tsx"],
      write: false,
      bundle: true,
      minify: true,
      platform: "browser",
      format: "iife",
      jsx: "automatic",
      target: "es2020",
      define: { "process.env.NODE_ENV": '"production"' },
    }).outputFiles[0].text;
  const root = "apps/web/dist/";
  const style = existsSync(root + "s/30.css")
    ? "s/30.css"
    : readFileSync(root + "index.html", "utf8").match(
        /href="\/(assets\/index-[\w-]+\.css)"/,
      )?.[1];
  if (!style) throw new Error("请先构建网页");
  const css = readFileSync(root + style, "utf8");
  const data = JSON.stringify(s).replaceAll("<", "\\u003c");
  const safe = s.name
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>${safe} · OPC 市集</title><style>${css}</style></head><body><div id="root" data-invited="${invited ? 1 : 0}"></div><script type="application/json" id="inventory">${data}</script><script>${code.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}
