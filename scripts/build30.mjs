// 仅更新市集页面，保留其他题目的已构建资产。完整构建后由统一入口接管。
import { build } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
execFileSync(
  process.execPath,
  [
    "node_modules/typescript/bin/tsc",
    "--project",
    "tsconfig30.json",
    "--noEmit",
  ],
  { stdio: "inherit" },
);
const result = await build({
  build: {
    write: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    reportCompressedSize: false,
    rollupOptions: {
      input: resolve("apps/web/src/modules/m30/standalone.tsx"),
      output: { inlineDynamicImports: true },
    },
  },
});
const js = result.output.find((e) => e.type === "chunk" && e.isEntry).code;
const css = result.output.find(
  (e) => e.type === "asset" && e.fileName.endsWith(".css"),
).source;
if (!js || !css) throw Error("Missing build asset");
const root = "apps/web/dist/s/";
mkdirSync(root, { recursive: true });
writeFileSync(root + "30.js", js);
writeFileSync(root + "30.css", css);
writeFileSync(
  root + "30.html",
  `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>巷里开张 · 黎黄陂路 OPC 市集</title><link rel="stylesheet" href="/s/30.css"></head><body style="margin:0"><div id="root"></div><script type="module" src="/s/30.js"></script></body></html>`,
);
