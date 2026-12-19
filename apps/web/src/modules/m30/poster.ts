import { makeQR } from "../../shared/qr.ts";
import type { Shop } from "../../../../api/src/modules/m30/model.ts";
import {
  illustration,
  street,
  uri,
} from "../../../../api/src/modules/m30/art.ts";
function load(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}
export const slogans: Record<string, string> = {
  hongzhuan: "在红砖街角，试一枚手敲的银戒。",
  jiangfeng: "带上自己的杯子，来选一杯冷萃。",
  laojie: "把今天走过的街角，寄给想念的人。",
  muyu: "木香、花香、柑橘香，到摊闻一闻。",
  hanbu: "挑一块喜欢的花布，把日常装进包里。",
};
export function features(s: Shop, first: number) {
  const rows = s.products.map((p, i) => ({ ...p, i })).filter((p) => !p.sold);
  return [
    ...rows.filter((p) => p.i === first),
    ...rows.filter((p) => p.i !== first),
  ].slice(0, 3);
}
export function card(s: Shop, first: number) {
  return [
    s.name.slice(0, 30) + (s.sample ? "（虚拟样店）" : ""),
    "武汉·黎黄陂路 " + s.stall,
    s.hours.slice(0, 65),
    ...features(s, first).map((p) => p.name.slice(0, 20) + " ¥" + p.price),
    "价格和库存请到摊确认",
  ].join("\n");
}
export async function poster(
  s: Shop,
  first: number,
  slogan: string,
  kind: number,
  target: string,
  style: number,
  hint: string,
) {
  const rows = features(s, first);
  const [banner, qr, ...images] = await Promise.all([
    load(uri(street)),
    makeQR(target).then(load),
    ...rows.map((p) => load(uri(illustration(p.name, p.i)))),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1500;
  const c = canvas.getContext("2d")!;
  const [ink, accent, paper, gold] = [
    ["#183f38", "#ae3d2b", "#fff6e5", "#ffcf80"],
    ["#722e26", "#973a26", "#fff1dc", "#ffdb95"],
    ["#243650", "#355378", "#f3f1e6", "#ffe09e"],
  ][style];
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    r = 0,
  ) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const text = (
    v: string,
    x: number,
    y: number,
    size: number,
    color: string,
    max = 960,
    align: CanvasTextAlign = "center",
    serif = false,
    bold = false,
  ) => {
    c.fillStyle = color;
    c.textAlign = align;
    c.font =
      (bold ? "bold " : "") +
      size +
      "px " +
      (serif ? '"SimSun",serif' : '"Microsoft YaHei",sans-serif');
    c.fillText(v, x, y, max);
  };
  box(0, 0, 1080, 1500, paper);
  box(0, 0, 1080, 84, ink);
  text(
    "巷 里 开 张     /     OPC  MARKET",
    48,
    55,
    29,
    paper,
    570,
    "left",
    false,
    true,
  );
  text("武汉   ·   黎黄陂路", 1032, 55, 29, paper, 380, "right");
  c.drawImage(banner, 0, 84, 1080, 358);
  for (let i = 0; i < 36; i++) {
    c.beginPath();
    c.arc(15 + i * 30, 443, 15, 0, Math.PI * 2);
    c.fillStyle = paper;
    c.fill();
  }
  text(s.name, 540, 560, 89, ink, 960, "center", true, true);
  text(slogan, 540, 635, 37, accent, 954);
  [44, 792].forEach((x) => box(x, 701, 244, 2, "#c4b59d"));
  text(
    rows.length ? "✦    到 摊 看 看    ✦" : "今日商品已售罄",
    540,
    712,
    31,
    ink,
    475,
    "center",
    false,
    true,
  );
  rows.forEach((p, i) => {
    const x = 540 - rows.length * 167 + i * 334 + 13;
    c.save();
    c.beginPath();
    c.roundRect(x, 758, 308, 211, 24);
    c.clip();
    c.drawImage(images[i], x, 735, 308, 257);
    c.restore();
    text(p.name, x + 154, 1025, 36, ink, 306, "center", true, true);
    text("¥ " + p.price, x + 154, 1083, 42, accent, 287, "center", false, true);
  });
  if (!rows.length) text("下一次出摊，再来看看吧。", 540, 928, 46, ink);
  box(0, 1130, 1080, 370, ink);
  text(
    "摊位  " + s.stall + "    /    " + s.owner,
    57,
    1220,
    49,
    paper,
    603,
    "left",
    true,
    true,
  );
  text(s.hours, 57, 1287, 37, paper, 610, "left");
  text(
    kind === 0
      ? "扫码存摊位名片"
      : kind === 1
        ? "同网扫码逛店 · 问店主"
        : "扫码逛店 · 问店主",
    57,
    1376,
    39,
    gold,
    610,
    "left",
    false,
    true,
  );
  text(hint, 57, 1426, 26, paper, 615, "left");
  text(
    (s.sample ? "虚拟样店   ·   " : "") +
      "AI 生成示意   ·   价格与库存请到摊确认",
    57,
    1471,
    21,
    paper,
    615,
    "left",
  );
  c.imageSmoothingEnabled = false;
  c.drawImage(qr, 698, 1153, 324, 324);
  return canvas;
}
