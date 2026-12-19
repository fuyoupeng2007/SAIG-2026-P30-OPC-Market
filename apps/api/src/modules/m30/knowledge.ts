import type { Ledger } from "./model.ts";
// 只收录人工复核的常识，不通过网页推断摊主的价格、成分、承诺或库存。
const guides: [RegExp, string, string, [string, RegExp, string][]][] = [
  [
    /银戒|银饰|银耳|银链|925银|925 银|银手镯/,
    "加拿大文物保护研究所 · 银器保养",
    "https://www.canada.ca/en/conservation-institute/services/conservation-preservation-publications/canadian-conservation-institute-notes/care-silver.html",
    [
      [
        "银饰为什么会变黑？",
        /发黑|变黑|氧化|失去光泽|变暗/,
        "银接触空气中的含硫化合物后，表面可能形成暗色的硫化银。仅凭发黑不能鉴定材质。",
      ],
      [
        "能用金属抛光剂吗？",
        /抛光|金属清洁剂|研磨/,
        "普通金属抛光剂可能磨损银表面，尤其要留意有镀层或做旧处理的款式。清洁前请核对工艺。",
      ],
      [
        "擦银布能天天用吗？",
        /擦银布|每天擦|天天擦/,
        "擦银布也含细微研磨材料。避免反复用力摩擦，特殊表面请先询问制作者。",
      ],
    ],
  ],
  [
    /绿茶|红茶|茶饮|乌龙|冷萃茶|茶摊|茶铺|茶叶|奶茶/,
    "市场监管总局 · 关于茶叶的消费提示",
    "https://www.samr.gov.cn/spcjs/yjjl/art/2021/art_2696af76e25c4af589267de48d7e3d5b.html",
    [
      [
        "绿茶、乌龙和红茶有什么区别？",
        /半发酵|全发酵|发酵程度|(?:乌龙|红茶|绿茶|青茶).*(?:区别|差别|一样|不同|发酵|哪类|什么茶)/,
        "按常见制茶分类，绿茶不发酵，乌龙茶也叫青茶，属半发酵茶，红茶属全发酵茶。",
      ],
      [
        "茶里有咖啡因吗？",
        /咖啡因|咖啡碱/,
        "茶叶天然含咖啡碱，也叫咖啡因。单杯含量需看实际配方与检测，不能从茶名判断具体数值。",
      ],
      [
        "茶叶分哪几类？",
        /六大茶|茶叶分|茶的分类|茶分几类/,
        "常见六大茶类为绿茶、白茶、黄茶、乌龙茶、黑茶和红茶。具体在卖哪些请看商品卡。",
      ],
    ],
  ],
  [
    /版画|明信片|书签|插画|纸品|海报/,
    "美国国会图书馆 · 纸品保存",
    "https://wwws.loc.gov/preservation/care/paper.html",
    [
      [
        "版画能放窗边吗？",
        /暴晒|太阳|阳光|窗边|褪色|直晒|日晒/,
        "光照会加速纸品老化和褪色。展示时避开直射阳光和强光，原作可以用复制件替代展示。",
      ],
      [
        "明信片怎么收藏？",
        /无酸|收藏|保护套|收纳|怎么保管/,
        "纸品可收进尺寸合适的无酸、无木质素文件夹或纸盒。让底部有支撑，避免折角。",
      ],
      [
        "能用胶带固定吗？",
        /胶带|回形针|曲别针|订书钉/,
        "避免把胶带、回形针等直接用在纸品上。可以选用合适的保护夹或装裱卡纸。",
      ],
    ],
  ],
  [
    /蜡烛|香氛蜡/,
    "美国消防局 · 蜡烛使用提示",
    "https://www.usfa.fema.gov/gallery/pictographs/candles.html",
    [
      [
        "蜡烛离窗帘多远？",
        /距离|多远|窗帘|可燃物|防火|摆放|放哪里/,
        "点燃的蜡烛与窗帘、纸张等可燃物至少保持 12 英寸（约 31 厘米）距离，并放在不易倾倒的烛台上。",
      ],
      [
        "离开房间要熄灭吗？",
        /熄灭|睡觉|出门|离开|无人|过夜|吹灭|整晚/,
        "离开房间或准备睡觉时应先熄灭蜡烛。不要让点燃的蜡烛无人看管。",
      ],
      [
        "不用明火有什么选择？",
        /明火|无火|电子蜡烛/,
        "若不想使用明火，可考虑电池供电的无焰蜡烛。这是通用建议，能否购买请查店铺清单。",
      ],
    ],
  ],
  [
    /布包|布艺|棉布|拼布|帆布|布袋|布制/,
    "加拿大文物保护研究所 · 织物养护",
    "https://www.canada.ca/en/conservation-institute/services/care-objects/textiles-costumes/basic-care-textiles.html",
    [
      [
        "棉布包能暴晒吗？",
        /晒|阳光|褪色|强光|掉色/,
        "织物长时间曝晒容易褪色，纤维也会变脆。收纳和展示尽量避开强光。",
      ],
      [
        "布包长期怎么收纳？",
        /收藏|折痕|长期保存|收纳|叠放|怎么存放/,
        "织物可平放收纳以分散压力，尽量少折叠，避免长期挤压形成折痕。",
      ],
      [
        "潮湿天怎么防霉？",
        /潮湿|防潮|发霉|防霉|湿度/,
        "潮湿环境容易滋生霉菌。布包彻底干燥后再收起，选择干燥、通风的位置。",
      ],
    ],
  ],
];
export function references(s: Ledger) {
  const names = [s.name, ...s.products.map((p) => p.name)].join(" ");
  return guides
    .filter(([pattern]) => pattern.test(names))
    .flatMap(([, title, url, items]) =>
      items.map(([q, match, a]) => ({ q, match, a, title, url })),
    );
}
export function referenceFor(s: Ledger, q: string) {
  if (
    /邮寄|发货|快递|优惠|库存|售后|订购|预订|退换|有货|下单|卖吗|多少钱|价格|定制|团购|几点|营业|能买|能退|开票|收款|支付|克重|多少克/.test(
      q,
    )
  )
    return;
  const matches = references(s).filter((item) => item.match.test(q));
  return (
    matches.find((item) => item.q.replace(/[，？]/g, "") === q) ??
    (matches.length === 1 ? matches[0] : undefined)
  );
}
