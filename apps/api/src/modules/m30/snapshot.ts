import { street, illustration } from "./art.ts";
import { topicKeys, topics, keys, policies, type Shop } from "./model.ts";
function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export function snapshot(s: Shop) {
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(s.name)}</title><style>body{margin:auto;max-width:690px;padding:24px;background:#faf6f0;color:#261f1c;font:16px/1.7 system-ui;overflow-wrap:anywhere}figure{position:relative;margin:0}svg{width:100%;height:auto;display:block;border-radius:14px}small{position:absolute;bottom:4px;right:6px;background:#fff9eeed;color:#47362a;padding:1px 4px;font-size:10px;border-radius:4px}h1,h2{font-family:serif;margin:12px 0}article{display:flex;align-items:center;gap:18px;border-bottom:1px solid #dfd1c4;padding:15px 0;break-inside:avoid}article figure{flex:0 0 32%}b{color:#b84a39}header{color:#4a6b5d;margin-bottom:12px}p{margin:6px 0}</style><header>巷里开张 / 武汉 · 黎黄陂路 OPC 市集 / 虚拟摊位 · 离线快照</header><figure>${street}<small>AI 生成示意</small></figure><h1>${escape(s.name)}</h1>${escape(s.owner)} · ${escape(s.stall)} · ${escape(s.hours)}
 ${s.products.map((p, i) => `<article><figure>${illustration(p.name, i)}<small>AI 生成示意</small></figure><div><h2>${escape(p.name)}</h2>${escape(p.desc)}<p><b>¥${p.price} ${p.sold ? "已售罄" : "在售"}</b></p></div></article>`).join("")}
 <h2>到摊须知</h2>${keys.map((k) => `<p>${policies[k]} · ${escape(s[k])}</p>`).join("")}${topicKeys
   .filter((k) => s.extra?.[k])
   .map((k) => `<p>${topics[k][0]} · ${escape(s.extra![k]!)}</p>`)
   .join(
     "",
   )}${s.faq.map((f) => `<h3>${escape(f.q)}</h3>${escape(f.a)}`).join("")}<hr>价格与库存以现场确认为准 · 快照不随账本更新</html>`;
}
