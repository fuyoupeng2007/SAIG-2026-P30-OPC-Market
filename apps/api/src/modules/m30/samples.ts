import type { Shop, Ledger } from "./model.ts";
function sample(
  slug: string,
  name: string,
  owner: string,
  stall: string,
  hours: string,
  custom: string,
  shipping: string,
  returns: string,
  items: [string, number, string][],
  q: string,
  a: string,
): Shop {
  return {
    slug,
    name,
    owner,
    stall,
    hours,
    custom,
    shipping,
    returns,
    products: items.map(([name, price, desc]) => ({
      name,
      price,
      desc,
      sold: false,
    })),
    faq: [{ q, a }],
    sample: true,
    seconds: 0,
  };
}
export const samples = [
  sample(
    "hongzhuan",
    "红砖手作银饰铺",
    "阿禾",
    "A-08",
    "周六、周日 14:00–20:00",
    "可刻字，需提前 3 天",
    "支持邮寄，运费 8 元",
    "质量问题 7 天内可换，刻字款不支持无理由退换",
    [
      ["锤纹银戒", 68, "S925 银 · 开口设计，手工敲纹"],
      ["江月耳环", 88, "S925 银 · 圆环直径约 18 mm"],
      ["砖影吊坠", 128, "银片压纹 · 含 45 cm 细链"],
    ],
    "可以试戴吗",
    "银戒可到摊试戴，耳环仅供比对。",
  ),
  sample(
    "jiangfeng",
    "江风冷萃茶摊",
    "林屿",
    "B-03",
    "周五至周日 12:00–19:00",
    "可选少冰或去冰",
    "仅限自提，不邮寄",
    "当场错单可换，离摊后不退换",
    [
      ["茉莉冷萃", 16, "茉莉绿茶 · 350 ml，不另加糖"],
      ["青柠乌龙", 19, "鲜切青柠 · 400 ml，含糖浆"],
      ["桂花红茶", 18, "干桂花 · 350 ml，含蜂蜜"],
    ],
    "可以自带杯吗",
    "可以，请带容量不少于 400 ml 的杯子。",
  ),
  sample(
    "laojie",
    "老街印记插画社",
    "豆沙",
    "A-15",
    "周末 10:00–18:00",
    "可约绘，工期 7 天",
    "支持邮寄，运费到付",
    "印刷瑕疵可换，定制稿确认后不退",
    [
      ["街角明信片", 8, "红砖街景 · 10 × 15 cm"],
      ["钟楼版画", 56, "双色套印 · A4 纸本"],
      ["拱窗书签", 12, "棉纸压纹 · 一套 2 张"],
    ],
    "有信封吗",
    "每张明信片附牛皮纸信封一个。",
  ),
  sample(
    "muyu",
    "木屿香薰手作",
    "小满",
    "C-02",
    "周六 15:00–21:00",
    "暂不定制",
    "支持邮寄，运费 10 元",
    "未拆封 7 天内可退换",
    [
      ["雪松蜡烛", 59, "木质香调 · 90 g，参考燃烧约 18 小时"],
      ["桂花线香", 36, "花香调 · 每支约 25 分钟，适合日常点香"],
      ["柑橘香片", 29, "柑橘香调 · 挂片一枚"],
    ],
    "有试闻装吗",
    "摊位有试闻样品，仅供现场闻香。",
  ),
  sample(
    "hanbu",
    "汉口老布拼布馆",
    "周阿姨",
    "B-11",
    "周日 09:00–17:00",
    "可选布色，制作约 5 天",
    "支持邮寄，满 100 元包邮",
    "缝线问题 15 天内可修补",
    [
      ["蓝格布包", 79, "棉布拼接 · 32 × 36 cm"],
      ["碎花零钱包", 32, "黄铜拉链 · 12 × 9 cm"],
      ["方格杯垫", 18, "双层棉布 · 一对"],
    ],
    "可以机洗吗",
    "建议冷水手洗，分色晾干。",
  ),
];
export function speech(s: Ledger) {
  return [
    "店名" +
      s.name +
      "，我是" +
      s.owner +
      "，黎黄陂路" +
      s.stall +
      "，" +
      s.hours,
    s.products.map((p) => p.name + p.price + "元（" + p.desc + "）").join("，"),
    "定制：" +
      s.custom +
      "；邮寄：" +
      s.shipping +
      "；售后：" +
      s.returns +
      "；问：" +
      s.faq[0].q +
      "？答：" +
      s.faq[0].a.replace(/。$/, ""),
  ];
}
export const demos = [samples[0], samples[1], samples[3]].map((s) => ({
  label: s.owner,
  lines: speech(s),
}));
const risky = speech(samples[3]);
risky[1] = "全网最好" + risky[1].replace("木质香调", "保证助眠，木质香调");
demos.push({ label: "夸大词拦截", lines: risky });
