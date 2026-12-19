import { missing, type Ledger, type Product, type FAQ } from "./model.ts";
import { audit } from "../../core/compliance.ts";
const digits: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};
export function spokenNumber(value: string) {
  const unit: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
  let sum = 0,
    part = 0;
  for (const char of value) {
    if (unit[char]) {
      sum += (part || 1) * unit[char];
      part = 0;
    } else part = part * 10 + digits[char];
  }
  return String(sum + part);
}
const hoursPattern =
  /(?:每)?(?:(?:周|星期|礼拜)[一二三四五六日天末](?:[、到至\-]?(?:(?:周|星期)?[一二三四五六日天]))?|每天|每日|工作日)?\s*(?:上午|下午|晚上|中午|早上|晚|早)?\d{1,2}(?::\d\d|点半?|时)?\s*(?:到|至|[-~–—])\s*(?:上午|下午|晚上|中午|晚|早)?\d{1,2}(?::\d\d|点半?|时)?/;
// 听写通常没有标点，先恢复可确定的边界，不猜店名和价格。
export function splitSpeech(value: string) {
  return value
    .normalize("NFKC")
    .replace(
      /([a-zA-Z])\s*(?:区|座)?\s*[- ]?\s*([零〇一二两三四五六七八九十百\d]+)\s*(?:号(?:摊位|摊|档口)?|摊位)/g,
      (_, z, n) =>
        z.toUpperCase() +
        "-" +
        (Number.isNaN(+n) ? spokenNumber(n) : n).padStart(2, "0"),
    )
    .replace(
      /([a-zA-Z])\s*区\s*([零〇一二两三四五六七八九十百]+)/g,
      (_, z, n) => z.toUpperCase() + "-" + spokenNumber(n).padStart(2, "0"),
    )
    .replace(
      /(?<!周|星期|礼拜)[零〇一二两三四五六七八九十百千]+点[零〇一二两三四五六七八九]{1,2}(?=元|块)/g,
      (x) => {
        const [a, b] = x.split("点");
        return spokenNumber(a) + "." + [...b].map((c) => digits[c]).join("");
      },
    )
    .replace(
      /([零〇一二两三四五六七八九十百千\d]+)块([一二三四五六七八九])(?:毛|角)?(?:钱)?(?=钱|一杯|一个|一件|[，,。;；\s]|$)/g,
      (_, n, d) =>
        (Number.isNaN(+n) ? spokenNumber(n) : n) + "." + digits[d] + "元",
    )
    .replace(
      /(?<=[\u4e00-\u9fa5\d])(?=店名|小店叫|我叫|我是|主理人|摊主叫|我的店叫|我卖|主营|主打|商品是|营业时间|出摊时间|每周|周末|每天|工作日|在黎黄陂路)/g,
      ",",
    )
    .replace(
      /(?<=[\u4e00-\u9fa5])(?:我的)?(?:摊位号?|档口)?(?:是|位于|我?在)?\s*([a-zA-Z]\s*[-区]?\s*\d{1,3})(?!\d)/g,
      (whole, z) => (/s925/i.test(z) ? whole : "," + z + ","),
    )
    .replace(
      /(?<=[零〇一二两三四五六七八九十百千\d](?:元|块钱|块|圆))(?!钱|起|一[个件张份杯对套斤包枚支串盒瓶双束朵枝]|每|以内|以下|以上|包邮|运费|[（(,，。；;！\s])(?=[\u4e00-\u9fa5])/g,
      ",",
    )
    .replace(
      /(?<=支付|付款|收款|自提|邮寄|快递|定制|刻字|出摊|发货|配送|自取|预订|开票|礼盒|取货)(?=(?:支持|不支持|可以|可|不|只能|仅限|暂不|只支持|接受|支持提前|可以提前|可提前)(?:邮寄|自提|快递|定制|刻字|退换|包邮|预订|预约|预定|发货|开票|刷卡|扫码支付)|运费(?:为|是|到付|[零一二三四五六七八九十\d])|质量问题|售后规则)/g,
      ",",
    )
    .replace(/(?:可,以|不,支持|暂,不|只,支持|支,持)/g, (m) =>
      m.replace(",", ""),
    )
    .replace(/[,]+/g, ",");
}
export function parse(raw: string) {
  const check = audit(raw);
  let t = splitSpeech(check.input)
    .replace(/[\r\n。]+/g, ";")
    .replace(/[【「“」”】]/g, "")
    .trim();
  // 只转换带金额或时刻单位的数字，保留店名与星期。
  t = t.replace(
    /(?<!周|星期|礼拜)[零〇一二两三四五六七八九十百千]+(?=元|块钱?|点(?![零一二三四五六七八九]元))/g,
    spokenNumber,
  );
  const faq: FAQ[] = [];
  t = t.replace(
    /(?:常见问题|问|FAQ)\s*:?\s*([^?;]+?)\??\s*答\s*:?\s*([^;]+)/gi,
    (_, q, a) => {
      faq.push({ q: q.trim(), a: a.trim() });
      return "";
    },
  );
  const stall = t.match(
    /(?<![a-z])([a-z])(?!\s*925)\s*[-区]?\s*(\d{1,3})(?!\d)/i,
  );
  const hours =
    t
      .replace(stall?.[0] || "", "")
      .match(hoursPattern)?.[0]
      ?.trim() ||
    t.match(/(?:周末|每天|周[一二三四五六日])(?:上午|下午|晚上|全天)/)?.[0] ||
    "";
  if (hours) t = t.replace(hours, "," + hours + ",");
  t = t.replace(
    /(?<=元|块钱|块|圆)一(?:个|件|张|份|杯|对|套|斤|包|枚|支|串|盒|瓶|双)/g,
    ",",
  );
  const owner =
    t.match(
      /(?:主理人|(?<!出)摊主|我是|我叫|老板)(?:是|叫)?\s*:?\s*([^,;、\s]{1,10}?)(?=在|我|店|卖|[,;、\s]|$)/,
    )?.[1] || "";
  const name =
    t
      .match(
        /(?:店名|小店叫|店叫|店铺名为|开了?一家(?:叫做|名叫|叫)?|开了|店铺叫|摊位叫|我的店是|小店名为)(?:是|叫|为)?\s*:?\s*([^,;、\s]+?)(?=在黎|主理人|我是|我卖|卖|[,;、\s]|$)/,
      )?.[1]
      ?.replace(/的店$/, "") ||
    t.match(
      /(?:^|[,; ])([^,;\s]{2,16}(?:铺|社|摊|馆|小店|工作室|茶店|工坊|店|花房|茶坊|咖啡屋))(?=[,;\s]|$)/,
    )?.[1] ||
    "";
  const s: Ledger = {
    name,
    owner,
    stall: stall
      ? stall[1].toUpperCase() + "-" + stall[2].padStart(2, "0")
      : "",
    hours,
    products: [],
    custom: "",
    shipping: "",
    returns: "",
    faq,
  };
  const products: Product[] = s.products;
  for (let part of t.split(";")) {
    part = part.trim();
    const label = part.match(/^(定制|邮寄|售后)\s*:\s*(.*)$/);
    if (label) {
      s[
        label[1] === "定制"
          ? "custom"
          : label[1] === "邮寄"
            ? "shipping"
            : "returns"
      ] = label[2];
      continue;
    }
    const descriptions: string[] = [];
    part = part.replace(
      /\(([^)]*)\)/g,
      (_, d) => "§" + (descriptions.push(d) - 1) + "§",
    );
    for (let piece of part.split(
      /[,、!]|(?<=元)\s*(?:和|还有|以及|及)|(?<=元)\s+(?=[^(§\s])/,
    )) {
      piece = piece.trim();
      if (!piece) continue;
      const topic = /发票|开票|收据/.test(piece)
        ? "invoice"
        : /优惠|打折|团购|满减/.test(piece)
          ? "discount"
          : /包装|礼盒|贺卡/.test(piece)
            ? "gift"
            : /支付|收款|现金|刷卡|付款/.test(piece)
              ? "payment"
              : /预订|预定|留货|预约/.test(piece)
                ? "reserve"
                : /保养|清洗|机洗|保存方法/.test(piece)
                  ? "care"
                  : null;
      if (topic) {
        s.extra ??= {};
        s.extra[topic] = [s.extra[topic], piece].filter(Boolean).join("，");
        continue;
      }
      if (
        /定制|刻字|定做/.test(piece) &&
        /邮寄|快递|自提/.test(piece) &&
        !/退|换/.test(piece)
      ) {
        s.custom = piece;
        s.shipping = piece;
        continue;
      }
      const policy = /售后|退|换|保修|修补|质量问题/.test(piece)
        ? "returns"
        : /邮|寄|运费|自提|配送|快递|发货|到付|自取/.test(piece)
          ? "shipping"
          : /定[做制]|刻字|客制/.test(piece)
            ? "custom"
            : null;
      if (policy) {
        s[policy] = [s[policy], piece.replace(/^(?:定制|邮寄|售后):/, "")]
          .filter(Boolean)
          .join("，");
        continue;
      }
      const detail = piece.match(/§(\d+)§/);
      const line = piece
        .replace(/§\d+§/g, "")
        .replace(
          /^(?:商品是|商品|产品|我家|我们|我|主要|主营|主打|有|卖|售卖|出售|还卖|还有|和|以及|:|\s)+/,
          "",
        );
      for (const m of line.matchAll(
        /([^¥;]+?)\s*(?:售价|价格|每件|单价|卖|:)?\s*(?:¥\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:元|块钱?|圆))/g,
      )) {
        let item = m[1]
          .trim()
          .replace(/^一(?:杯|支|束|份|件|碗|盒|张|枝|朵)(?=.{2})/, "")
          .replace(/^(?:.*(?:出摊|卖的是|售卖|卖|商品:|产品:)|[和及、\s]+)/, "")
          .replace(
            /(?:每个|每份|每杯|一束|一枝|一朵|一个|一件|一杯|一份|一斤|一张|一套|一对|一支|一包|一盒)$/,
            "",
          )
          .trim();
        if (item && !/[-.\d]$/.test(item) && Number(m[2] || m[3]) > 0)
          products.push({
            name: item,
            price: Number(m[2] || m[3]),
            sold: false,
            desc: detail ? descriptions[+detail[1]] : "",
          });
      }
    }
  }
  return { ledger: s, missing: missing(s), ...check };
}
