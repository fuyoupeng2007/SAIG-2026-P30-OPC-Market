import { referenceFor } from "./knowledge.ts";
import {
  policies,
  topics,
  basicTopics,
  type Topic,
  type Ledger,
} from "./model.ts";
import { spokenNumber } from "./parser.ts";

const clean = (t: string) =>
  t
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s?!。,、;~…]/g, "");
const faqForm = (s: string) =>
  clean(s)
    .replace(
      /^(?:(?:你好|请问|想问一下|我想问|麻烦问下|你家|你们|店里|这边|请|可不可以|能不能|可否|支不支持|支持|有没有|是否|可以|允许|能|有|我))+/,
      "",
    )
    .replace(/(?:吗|嘛|么|呢|呀|啊|不|可以吗|行吗|可以|一下|吧)+$/, "");
const synonyms = [
  /试戴|戴一下|试一试戒指/,
  /自带杯|自己的杯|自己带杯|自己带的杯/,
  /试闻|闻一下|闻闻/,
  /信封/,
  /机洗|洗衣机|手洗|怎么洗|如何洗/,
  /礼盒|礼品盒/,
  /开发票|发票|开票/,
];
const intents: [Topic, RegExp][] = [
  ["intro", /介绍.{0,3}(小店|店铺|你们)|店铺故事|品牌故事|店铺简介/],
  [
    "buy",
    /怎么买|怎么下单|如何下单|购买流程|帮我下单|代我下单|怎么买到|如何购买|下单流程|能下单|网上买|直接买/,
  ],
  [
    "payment",
    /付款|付钱|支付|能用微信|微信可以|微信付|扫码吗|微信收|支持微信|微信吗|能扫码|收款|现金|刷卡|收钱|买单|怎么付|扫码付/,
  ],
  ["reserve", /预订|预定|预约|订货|留货|预留|留一|保留|提前订|帮我留|给我留/],
  ["pickup", /取货|自取|提货|到店取|哪里拿|到摊拿/],
  [
    "delivery",
    /多久能到|几天到|几天送达|什么时候到|哪家快递|什么快递|多久发货|几天发|什么时候发|发货时间|发货时效|几天能到|几天可以到|快递公司|发货要几天|发货要多久|几天能发|几天能寄|什么时候寄|物流时效|快递多久|多久到货/,
  ],
  [
    "discount",
    /打折|折扣|能不能便宜|能便宜|优惠|团购|便宜一点|便宜点|议价|满减|砍价|打几折|批发/,
  ],
  ["gift", /包装|礼盒|礼物盒|贺卡|礼品盒|打包费/],
  ["invoice", /发票|开票|票据|收据|小票/],
  ["care", /清洗|保养|怎么洗|洗衣机|机洗|怎么用|保存方式|保存方法|怎么存放/],
  ["notes", /注意事项|注意什么|特别提醒|购买须知/],
];
const attributes: [RegExp, RegExp][] = [
  [
    /材质|什么做的|什么材料|纯银|什么布/,
    /银|钢|铜|棉|麻|木|陶|纸|布|玻璃|皮革|塑料|金属/,
  ],
  [
    /多大|尺寸|大小|多长|直径|长度|多宽|几厘米|规格/,
    /cm|mm|ml|厘米|毫米|尺寸|直径|开口|规格|×|a[3-5]/i,
  ],
  [/几毫升|容量|多大杯|多少毫升|多少ml|多少升/, /ml|毫升|升/i],
  [/重量|多重|多少克|净重/, /\d\s*(?:g|克|斤)/i],
  [/香调|香型|什么味|味道|香味/, /香调|味|香型/],
  [/能烧多久|燃烧|时长|能用多久|能烧几|烧多长|点多久/, /小时|分钟|燃烧/],
  [/配料|成分|原料|用料|原材料/, /茶|蜂蜜|糖|果|奶|配料|成分|原料/],
  [/含糖|甜度|加糖|糖浆|无糖|蜂蜜|甜不甜|有糖/, /蜂蜜|糖|甜度/],
  [/颜色|配色|什么色/, /色|蓝|红|白|黑|紫|黄|绿/],
  [/几张|多少张|几个一套|一套几|一套有|1套几|1套有/, /\d+\s*(张|个|枚|件|对)/],
  [/保质期|生产日期/, /保质期|生产日期/],
];
const currency = (cents: number) => "¥" + Number((cents / 100).toFixed(2));
export function answer(s: Ledger, question: string, context?: number) {
  const q = clean(question.slice(0, 500))
    .replace(
      /^(?:您好|你好|想问一下|请问|麻烦问下|请告诉我|帮我查下|帮我查一下)+/,
      "",
    )
    .replace(
      /[零〇一二两三四五六七八九十百千]+(?=元|块|件|个|杯|份|张|对|套|支|盒|枚|条|只|束|朵|枝|瓶|包|双)/g,
      spokenNumber,
    );
  if (!q && question.trim())
    return {
      text:
        "你好，这里是" + s.name + "。可以问商品、比价、营业时间、配送和售后。",
      source: "依据：店铺信息",
      index: context,
    };
  const all = s.products.map((p, i) => ({ ...p, i }));
  const out = (text: string, source: string, index?: number) => ({
    text,
    source: "依据：" + source,
    index,
  });
  const unknown = (subject = "这项信息") =>
    out(
      "账本未登记" + subject + "，请向摊主确认。",
      "店铺账本 · 未登记",
      context,
    );
  if (!q) return unknown();
  if (
    /治疗|治愈|好处|功效|助眠|睡眠|失眠|安神|过敏|有效吗|减肥|疗效|抗菌|焦虑|降血|止痛|治病|安全性|入睡|保证|美白|祛|免疫|降压|药用|孕妇|疗愈|防敏/.test(
      q,
    )
  )
    return out(
      "无法确认或承诺任何功效、健康或适用性，请以商品标示为准。",
      "答复边界 · 不作功效承诺",
      context,
    );
  if (
    /电话|联系方式|手机号|加微信|微信号|私人地址|二维码收款|身份证|银行卡|付款码|验证码/.test(
      q,
    )
  )
    return out(
      "不提供私人联系方式或收款凭据，请在摊位与摊主核实。",
      "隐私及交易提醒",
      context,
    );
  const labels = (rows: typeof all) =>
    rows.map((p) => "商品卡 #" + (p.i + 1)).join("、");
  const show = (rows: typeof all) =>
    rows
      .map(
        (p) =>
          p.name +
          " ¥" +
          p.price +
          (p.sold ? "（已售罄）" : "（在售）") +
          (p.desc ? " · " + p.desc : ""),
      )
      .join("\n");
  const number = q.match(/(?:第|商品卡?#?)([一二三四五六七八九十\d]+)/)?.[1];
  const lookup = number
    ? Number(/^\d+$/.test(number) ? number : spokenNumber(number)) - 1
    : -1;
  if (number && !all[lookup]) return unknown("这个商品编号");
  const full = all.filter((p) => !!p.name.trim() && q.includes(clean(p.name)));
  let selected = all.filter((p) => {
    const name = clean(p.name);
    if (!name) return false;
    if (full.includes(p))
      return !full.some(
        (x) =>
          x !== p &&
          clean(x.name).includes(name) &&
          clean(x.name).length > name.length,
      );
    if (full.some((x) => clean(x.name).includes(name.slice(-2)))) return false;
    if (name.length < 3) return false;
    return [
      name.slice(-2),
      name.slice(0, 2),
      ...(name.includes("银戒") ? ["戒指"] : []),
    ].some((alias) =>
      q.replace(/多少钱|多少元|免邮|包邮/g, "").includes(alias),
    );
  });
  if (number) selected = [all[lookup]];
  const hasNamed = selected.length > 0;
  const price =
    /多少钱|几块|什么价|价格|售价|报价|价钱|多少块|什么价位|多贵|单价|怎么卖|几元|多少元|价位|卖多少|什么价格/;
  const stock =
    /有货|还有吗|还有货|库存|售罄|卖完|有现货|还有没有|能买嘛|有没有卖|是否在售|在卖|还能买|有卖|能买到/;
  const equal =
    /对比|比较|区别|差别|哪个贵|哪个便宜|哪件贵|哪件便宜|哪个划算|相差|差价|差多少|贵多少|便宜多少/;
  const sum =
    /合计|总价|一共|一起多少钱|加起来|共计|总共|合起来|一块多少钱|算一下|含运费|含邮|加上?邮费|加上?运费|连邮费|算上邮费|算上运费/;
  const qty = q
    .replace(
      /第\d+(?=件|个|杯|份|张|对|套|支|盒|枚|条|只|束|朵|枝|瓶|包|双|串)/g,
      "",
    )
    .match(
      /(\d{1,4})(?:件|个|杯|份|张|对|套|支|盒|枚|条|只|束|朵|枝|瓶|包|双|串)/,
    );
  const attr = attributes.find(([re]) => re.test(q));
  if (
    !hasNamed &&
    context != null &&
    all[context] &&
    (/它|这[款个件杯]|那[个款件]|这款|刚才|那款|上一个/.test(q) ||
      (!/推荐|所有|全部|哪款|哪些|有什|菜单|别的/.test(q) &&
        (attr ||
          qty ||
          /^(?:那|请问)?(?:现在)?(?:还有货|还有|有货|有现货|什么价|价格|材质|尺寸|容量|多少钱|库存|多大|多重|怎么卖|几块钱|售价多少|单价)(?:呢|吗|呀|啊)?$/.test(
            q,
          ))))
  )
    selected = [all[context]];
  if (
    !selected.length &&
    all.length === 1 &&
    /^(?:买|要|来)?\d+(?:件|个|杯|份|张|对|套|支|盒|枚|条|只|束|朵|枝|瓶|包|双)(?:一共|含邮|加运费)?(?:多少钱|怎么卖|几元|多少钱呢)$/.test(
      q,
    )
  )
    selected = all;
  const index =
    selected.length === 1
      ? selected[0].i
      : selected.length
        ? undefined
        : context;
  const facts: string[] = [],
    sources: string[] = [];
  const add = (text: string, source: string) => {
    if (!facts.includes(text)) {
      facts.push(text);
      sources.push(source);
    }
  };
  const faqIndex = s.faq.findIndex(
    (f) => clean(f.q) === q || clean(f.q) === clean(question),
  );
  const similar = s.faq
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => {
      const a = faqForm(f.q),
        b = faqForm(q);
      return (
        (a.length >= 2 && a === b) ||
        synonyms.some(
          (re) =>
            re.test(clean(f.q)) &&
            re.test(q) &&
            !(
              /费用|收费|加钱|多钱|贵|多久/.test(q) &&
              !/费用|收费|加钱|贵|多久/.test(a)
            ),
        )
      );
    });
  const sameMeaning = similar.find(({ f }) => faqForm(f.q) === faqForm(q));
  const faq =
    faqIndex >= 0
      ? faqIndex
      : (sameMeaning?.i ?? (similar.length === 1 ? similar[0].i : -1));
  if (
    faq >= 0 &&
    (!price.test(q) ||
      /定制费|刻字费|邮费|运费|快递费|礼盒多少钱|包装多少钱|刻字多少钱/.test(
        q,
      )) &&
    !stock.test(q) &&
    !sum.test(q)
  ) {
    add(s.faq[faq].a, "常见问题 #" + (faq + 1));
    if (faqIndex >= 0) return out(facts[0], sources[0], index);
  }
  const ref = faq < 0 ? referenceFor(s, q) : undefined;
  if (ref) {
    const advice =
      s.extra?.care && /清洗|擦|保养|晒|放|收纳|养护|收藏|抛光|存放/.test(q)
        ? "店主提醒：" + s.extra.care + "\n"
        : "";
    return {
      ...out(
        advice + "通用资料：" + ref.a,
        (advice ? "店主提醒 · " : "") + ref.title,
        index,
      ),
      url: ref.url,
    };
  }
  const delivery = intents.find(([k]) => k === "delivery")![1].test(q);
  const location =
    /地址|位置|怎么走|怎么去|摊位|几号摊|在哪|哪里|怎么找|导航|地标|哪个区|哪条路|哪儿|几号位|哪个摊|出摊地点/.test(
      q,
    ) && !/哪里发货|寄到哪里|发哪/.test(q);
  const hours =
    /几点|(?<!燃烧|制作|发货|送达|取货|预订|预约|配送|营业结束)时间|何时|什么时候|营业|周几|哪天|出摊|收摊|开门|关门|休息日|周末|星期|周[一二三四五六日天]|今天开|今天在|明天开|明天在|开到|几点收|几点来/.test(
      q,
    ) &&
    !delivery &&
    !/制作时间|定制时间|取货时间/.test(q);
  if (
    location ||
    hours ||
    /主理人|你是谁|摊主是谁|叫什么|店名|老板是谁|怎么称呼/.test(q)
  )
    add(
      s.name +
        " · " +
        s.owner +
        "，黎黄陂路 " +
        s.stall +
        "，" +
        s.hours +
        "。" +
        (location && s.extra?.landmark ? s.extra.landmark : "") +
        (/今天|明天|现在|还在吗/.test(q) ? "临时出摊状态请向摊主确认。" : ""),
      "摊位信息",
    );
  const service = {
    shipping:
      /邮|寄|运费|快递|配送|发货|自提|自取|送货|外送|外卖|到付|送到|送不送/,
    returns: /售后|退|换|修补|保修|维修|瑕疵|质量问题|坏了|破损|错单|损坏|补寄/,
    custom:
      /定制|订制|刻字|定做|订做|改尺寸|改大小|约绘|工期|加冰|少冰|去冰|冰量|改色|选色|选布|客制|制作时间/,
  };
  const specificFee =
    /运费|邮费|包邮|礼盒多少钱|包装多少钱|定制费|刻字费|包装费|快递费|配送费|邮寄多少钱|刻字多少钱|定制多少钱|优惠|打折|发票/.test(
      q,
    );
  const budget =
    q.match(
      /(\d+(?:\.\d+)?)(?:元|块)?(?:以内|以下|内|左右|预算|能买|可以买|买什么)/,
    )?.[1] ||
    q.match(
      /(?:预算(?:是|有|在)?|不超[过]?|最多|低于|不到|少于|不高于)(\d+(?:\.\d+)?)/,
    )?.[1];
  const range = q.match(
    /(\d+(?:\.\d+)?)(?:元|块)?(?:到|至|~|-)(\d+(?:\.\d+)?)(?:元|块)/,
  );
  const list =
    /推荐|最便宜|最低价|最贵|哪.{0,3}便宜|在售|商品介绍|有些什么|卖什么|卖的什么|店里有啥|什么产品|有哪些产品|哪些在卖|有什么卖|有什么货|卖哪些|商品有哪些|有哪些商品|哪些款|价目|菜单|有什么|卖啥|都有啥|商品列表|价格表|有什么好|有啥|哪些现货|现货有啥|看货|看一下商品|全部商品|产品列表|都有哪/.test(
      q,
    ) &&
    !attr &&
    !intents.some(([, pattern]) => pattern.test(q)) &&
    !/区别|差别|优惠/.test(q);
  const stockCount =
    /剩几|剩多少|还有多少|多少库存|库存多少|有几件|几件库存|还能买几/.test(q);
  if ((budget || range || list) && !(equal.test(q) && selected.length > 1)) {
    let rows = (selected.length ? selected : all)
      .filter(
        (p) =>
          !p.sold &&
          (!budget ||
            (/低于|不到|少于/.test(q)
              ? p.price < +budget
              : p.price <= +budget)) &&
          (!range || (p.price >= +range[1] && p.price <= +range[2])),
      )
      .sort((a, b) => a.price - b.price);
    if (/最便宜|最低价|哪.{0,3}便宜/.test(q))
      rows = rows.filter((p) => p.price === rows[0].price);
    if (/最贵/.test(q))
      rows = rows.filter((p) => p.price === rows.at(-1)!.price);
    if (rows.length) add(show(rows), labels(rows));
    else add("暂时没有符合条件的在售商品。", "商品账本 · 库存与价格");
    if (rows.length === 1) selected = rows;
  } else if (equal.test(q)) {
    const rows = selected.length ? selected : all;
    if (rows.length < 2)
      return out("请再告诉我另一件商品的名称。", labels(rows), index);
    add(
      show(rows) +
        (rows.length === 2
          ? "\n单价相差 " +
            currency(
              Math.abs(
                Math.round(rows[0].price * 100) -
                  Math.round(rows[1].price * 100),
              ),
            ) +
            "。"
          : ""),
      labels(rows),
    );
  } else if (
    selected.length &&
    (sum.test(q) || (qty && !stockCount && !specificFee && price.test(q)))
  ) {
    if (selected.some((p) => p.sold))
      add(
        "有商品已售罄，请换一款再核算。\n" + show(selected),
        labels(selected),
      );
    else if (
      (selected.length > 1 && qty && !/各1/.test(q)) ||
      Number(qty?.[1]) === 0
    )
      add("请按商品分别询问数量和价格，我不会代为下单。", labels(selected));
    else {
      const count = Number(qty?.[1] || 1);
      const total = selected.reduce(
        (acc, p) => acc + Math.round(p.price * 100) * count,
        0,
      );
      let suffix = "，未含运费或优惠。";
      if (/含邮|加上?邮费|运费|邮费|快递费|包邮|邮寄|快递/.test(q)) {
        const terms = s.shipping.replace(/(\d)块钱?/g, "$1元");
        const flat = terms.match(
          /^(?:支持邮寄[，,、。 ]*)?(?:统一)?(?:运费|邮费)\s*(\d+(?:\.\d{1,2})?)\s*元(?:[，,、。 ]+满\s*\d+(?:\.\d{1,2})?\s*元包邮)?[。]?$/,
        );
        const free = terms.match(
          /^(?:支持邮寄[，,、。 ]*)?(?:(?:统一)?(?:运费|邮费)\s*\d+(?:\.\d{1,2})?\s*元[，,、。 ]+)?满\s*(\d+(?:\.\d{1,2})?)\s*元包邮[。]?$/,
        );
        if (free && total >= Math.round(Number(free[1]) * 100))
          suffix = "，已达到登记的包邮门槛。";
        else if (flat)
          suffix =
            "，按一单运费估算，含邮约 " +
            currency(total + Math.round(Number(flat[1]) * 100)) +
            "，以摊主核价为准。";
        else suffix = "，无法确定含邮总额，请向摊主确认。";
      }
      add(
        selected.map((p) => p.name + " × " + count).join("、") +
          "，商品小计 " +
          currency(total) +
          suffix,
        labels(selected),
      );
    }
  } else if (
    (attr && !/保质期|生产日期/.test(q)) ||
    (attr && selected.length)
  ) {
    const sugar = /无糖|不加糖|不另加糖|不含糖|没有糖/.test(q);
    const rows = (selected.length ? selected : all).filter(
      (p) =>
        attr[1].test(p.desc) &&
        (!sugar || /不另加糖|不加糖|无糖|不含糖/.test(p.desc)) &&
        (!/蜂蜜/.test(q) || /蜂蜜/.test(p.desc)),
    );
    if (rows.length)
      add(
        show(rows) +
          (sugar || /含糖|有糖/.test(q)
            ? "\n不另加糖并不等于无糖，具体请核对配料。"
            : ""),
        labels(rows),
      );
    else if (faq < 0)
      add("账本未登记所问规格或成分，请向摊主确认。", "商品资料 · 未登记");
  } else if (
    selected.length &&
    ((price.test(q) && !specificFee) ||
      stock.test(q) ||
      /介绍|详情|怎么买|还有没|还有嘛|有吗|能买|在售吗|怎么样/.test(q) ||
      selected.some((p) => q === clean(p.name)))
  ) {
    add(show(selected), labels(selected));
  } else if (
    !selected.length &&
    !specificFee &&
    /^(?:请问|那)?(?:多少钱|价钱|价格|怎么卖|有货吗|还有吗|库存|有现货吗|哪款有货|现货有哪些|价格多少)(?:呢|呀|吗)?$/.test(
      q,
    )
  )
    add(show(all), labels(all));
  if (
    !facts.length &&
    selected.length === 1 &&
    /^(?:有|还有|卖|有没有|有无).+(?:么|吗|没|嘛)$/.test(q) &&
    !service.shipping.test(q) &&
    !service.custom.test(q) &&
    !service.returns.test(q) &&
    !intents.some(([, r]) => r.test(q))
  )
    add(show(selected), labels(selected));
  if (
    !selected.length &&
    qty &&
    price.test(q) &&
    !specificFee &&
    !stockCount &&
    !facts.length
  )
    add(
      "想算哪一款？请告诉我商品名，例如“" +
        (all[0]?.name || "商品") +
        "两件多少钱”。",
      "商品清单",
    );
  if (stockCount) add("账本未登记剩余件数，请到摊核实。", "库存数量 · 未登记");
  for (const key of ["custom", "shipping", "returns"] as const) {
    if (!service[key].test(q)) continue;
    const p = selected.length === 1 ? selected[0] : null;
    const value = s[key];
    add(
      (p ? p.name + (p.sold ? "（已售罄）" : "") + " · " : "") +
        "全店" +
        policies[key] +
        "规则：" +
        value,
      (p ? labels([p]) + " · " : "") + policies[key] + "规则",
    );
  }
  if (
    /邮到|送到|寄到|发往|配送到|寄往|能寄.{1,6}吗/.test(q) &&
    !/不邮寄|仅限自提/.test(s.shipping)
  )
    add("具体地点能否送达，请向摊主确认。", "配送范围 · 待确认");
  if (
    /刻字.*(?:收费|多少钱|免费)|定制费|刻字费/.test(q) &&
    !/(?:元|免费)/.test(s.custom)
  )
    add("定制费用未登记，请向摊主确认。", "定制费用 · 未登记");
  for (const [k, pattern] of intents) {
    if (
      !pattern.test(q) ||
      (faq >= 0 &&
        synonyms.some(
          (re) => re.test(s.faq[faq].q) && re.test(q) && re.test(topics[k][0]),
        ))
    )
      continue;
    const value = s.extra?.[k] || (basicTopics.includes(k) ? topics[k][1] : "");
    if (value)
      add(
        topics[k][0] + "：" + value,
        s.extra?.[k] ? topics[k][0] : "市集购买提示",
      );
    else if (k === "intro")
      add(
        s.name + " · " + s.products.map((p) => p.name).join("、"),
        "店铺信息",
      );
    else if (faq < 0)
      add(
        "账本未登记" + topics[k][0] + "，请向摊主确认。",
        topics[k][0] + " · 未登记",
      );
  }
  if (
    !facts.length &&
    /^(你好|在吗|您好|嗨|哈喽|hello|hi|能问什么|你能做什么)$/.test(q)
  )
    add(
      "你好，这里是" +
        s.name +
        "。可以问商品、比价、预算、营业时间、邮寄和售后。",
      "店铺信息",
    );
  if (!facts.length && /^(谢谢|谢谢你|感谢|好的)$/.test(q))
    add("不客气，欢迎到 " + s.stall + " 看看。", "摊位信息");
  return facts.length
    ? out(
        facts.join("\n"),
        [...new Set(sources.flatMap((x) => x.split(" · ")))].join(" · "),
        selected.length === 1 ? selected[0].i : index,
      )
    : unknown();
}
