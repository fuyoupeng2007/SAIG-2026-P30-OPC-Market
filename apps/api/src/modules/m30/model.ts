export type Product = {
  name: string;
  price: number;
  desc: string;
  sold: boolean;
};
export type FAQ = { q: string; a: string };
export const topics = {
  intro: ["小店介绍", "主营品类、制作特点或摊位故事"],
  landmark: ["位置指引", "附近路口、地标或摊位标识"],
  buy: ["怎么买", "到摊选好款式和数量，向摊主核对总价后再付款。"],
  payment: ["收款方式", "付款前请与摊主确认可用方式，本页不收款。"],
  reserve: [
    "预订留货",
    "请先向摊主确认款式、数量和取货时间，问答不会自动留货。",
  ],
  pickup: ["到摊取货", "到摊核对品名、数量与外观，预订商品请先确认备货情况。"],
  delivery: ["发货时效", "备货天数、快递、到货范围与时间"],
  discount: ["优惠团购", "满减门槛、团购起订量、有效时间"],
  gift: ["礼盒包装", "包装形式、费用、可否附贺卡"],
  invoice: ["票据发票", "能否开票、票据种类和申请方式"],
  care: ["使用保养", "使用方法、清洗与保存建议"],
  notes: ["其他提醒", "配料、试用、色差、临时出摊调整等"],
} as const;
export type Topic = keyof typeof topics;
export const topicKeys = Object.keys(topics) as Topic[];
export const defaults = {
  custom: "如需定制，请先确认可做的款式、费用和工期。",
  shipping: "邮寄范围和费用请先咨询摊主，确认后再下单。",
  returns: "如遇问题，请保留商品和购买凭据，联系摊主核实处理。",
};
export const basicTopics: Topic[] = ["buy", "payment", "reserve", "pickup"];
export type Ledger = {
  extra?: Partial<Record<Topic, string>>;
  name: string;
  owner: string;
  stall: string;
  hours: string;
  products: Product[];
  custom: string;
  shipping: string;
  returns: string;
  faq: FAQ[];
};
export type Shop = Ledger & { slug: string; seconds: number; sample: boolean };
export const policies = {
  custom: "定制",
  shipping: "邮寄",
  returns: "售后",
} as const;
export const keys = Object.keys(policies) as (keyof typeof policies)[];
export function missing(s: Ledger, preview = false) {
  return [
    !s.name && "店名",
    !s.owner && "主理人昵称",
    !(preview && !s.stall) &&
      !/^[A-Z]-\d{2,3}$/.test(s.stall) &&
      "摊位号（如 A-08）",
    !s.hours && "出摊时间",
    !s.products.length && "商品名和价格（如 银戒 68 元）",
    ...keys.map((k) => !s[k] && policies[k] + "规则（可填待确认）"),
  ].filter(Boolean) as string[];
}
export const fields = (s: Ledger) => [
  ...topicKeys.map((k) => s.extra?.[k] ?? ""),
  s.name,
  s.owner,
  s.stall,
  s.hours,
  ...keys.map((k) => s[k]),
  ...s.products.flatMap((p) => [p.name, p.desc]),
  ...s.faq.flatMap((f) => [f.q, f.a]),
];
export function starter(s: Ledger): Ledger {
  const draft = structuredClone(s);
  draft.owner ||= "摊主";
  for (const k of keys) draft[k] ||= defaults[k];
  draft.extra = { ...s.extra };
  for (const k of basicTopics) draft.extra[k] ||= topics[k][1];
  return draft;
}
// 试聊只使用当前草稿，未填写的资料明确标为待确认，不能据此发布。
export function forTrial(s: Ledger): Ledger {
  return {
    ...s,
    name: s.name?.trim() || "筹备中的小店",
    owner: s.owner?.trim() || "摊主",
    hours: s.hours?.trim() || "出摊时间待确认",
  };
}
export function checkLedger(s: Ledger, preview = false) {
  const need = missing(s, preview);
  if (
    !s.name.trim() ||
    !s.hours.trim() ||
    !s.owner.trim() ||
    keys.some((k) => !s[k].trim())
  )
    need.push("必填信息不能为空白");
  if (
    s.products.some(
      (p) =>
        !p.name.trim() ||
        !Number.isFinite(p.price) ||
        p.price <= 0 ||
        p.price > 1e7 ||
        Number(p.price.toFixed(2)) !== p.price,
    )
  )
    need.push("商品名和有效单价（最多两位小数）");
  if (new Set(s.products.map((p) => p.name.trim())).size !== s.products.length)
    need.push("同名商品请用规格区分");
  if (s.faq.some((f) => !f.q.trim() || !f.a.trim()))
    need.push("填完整自定义问答，或移除空行");
  if (
    new Set(s.faq.map((f) => f.q.replace(/[？?。\s]/g, ""))).size !==
    s.faq.length
  )
    need.push("合并重复问题");
  if (fields(s).some((v) => v.length > 200)) need.push("每项内容不超过 200 字");
  return need;
}
