import { references } from "../apps/api/src/modules/m30/knowledge.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { samples, speech } from "../apps/api/src/modules/m30/samples.ts";
import { withSampleDetails } from "../apps/api/src/modules/m30/profiles.ts";
import { parse } from "../apps/api/src/modules/m30/parser.ts";
import { answer } from "../apps/api/src/modules/m30/agent.ts";
import {
  starter,
  checkLedger,
  fields,
} from "../apps/api/src/modules/m30/model.ts";
import { audit } from "../apps/api/src/core/compliance.ts";
const stores = samples.map(withSampleDetails);
test("30 · 口播无标点、区号、两件商品、价格和通用提示", () => {
  const draft = starter(
    parse(
      "我叫小林店名春日花店在 a 区八号周末上午十点到下午六点玫瑰花二十元向日葵十五元",
    ).ledger,
  );
  assert.equal(draft.stall, "A-08");
  assert.equal(draft.name, "春日花店");
  assert.equal(draft.owner, "小林");
  assert.equal(draft.hours, "周末上午10点到下午6点");
  assert.deepEqual(
    draft.products.map((p) => [p.name, p.price]),
    [
      ["玫瑰花", 20],
      ["向日葵", 15],
    ],
  );
  assert.deepEqual(checkLedger(draft), []);
  assert.equal(Object.keys(draft.extra!).length, 4);
  assert.match(answer(draft, "包邮吗").text, /先咨询/);
  assert.match(answer(draft, "开发票吗").text, /未登记/);
});
test("30 · 金额小数、口播费用不进入商品、摊主原话优先", () => {
  const p = starter(
    parse(
      "我卖冰茶十块五一杯，书签十二元支持邮寄运费五元，可以开票，礼盒加六元",
    ).ledger,
  );
  assert.deepEqual(
    p.products.map((x) => x.price),
    [10.5, 12],
  );
  assert.match(p.shipping, /运费5元/);
  assert.match(p.extra?.invoice || "", /开票/);
  assert.match(p.extra?.gift || "", /6元/);
});
test("30 · 旧样例可解析且补充资料通过原有检查，不修改原始数据", () => {
  for (const [i, s] of stores.entries()) {
    assert.equal(samples[i].extra, undefined);
    assert.equal(s.faq.length, 8);
    assert.deepEqual(
      fields(s).flatMap((x) => audit(x).hits),
      [],
    );
    assert.deepEqual(checkLedger(s), []);
    assert.equal(parse(speech(s).join("\n")).ledger.products.length, 3);
  }
});
const cases: [number, string, RegExp, number?, RegExp?][] = [
  [0, "请问戒指什么材质", /S925/],
  [0, "试戴可以吗", /耳环仅供比对/],
  [0, "能不能戴一下", /银戒可到摊试戴/],
  [0, "银戒多少钱能刻字和邮寄吗", /¥68[\s\S]*提前 3 天[\s\S]*运费 8/],
  [0, "银戒两件一共多少钱", /¥136/],
  [0, "银戒和耳环合计", /¥156/],
  [0, "这个买两件含邮费呢", /小计 ¥136.*含邮约 ¥144/, 0],
  [0, "再买两件多少钱", /¥176/, 1],
  [0, "第二件多少钱", /江月耳环 ¥88/],
  [0, "耳环和吊坠差多少", /相差 ¥40/],
  [0, "预算八十元", /银戒/, undefined, /耳环/],
  [0, "70到100元有什么", /耳环/, undefined, /银戒/],
  [0, "最贵的", /吊坠/, undefined, /银戒/],
  [0, "50元以内有啥", /没有符合/],
  [0, "一百元能买什么", /¥68[\s\S]+¥88/, undefined, /128/],
  [0, "支持微信吗", /扫码付款/],
  [0, "在哪里，周日几点开门", /A-08.*20:00/],
  [0, "提前留货行不行", /提前 3 天/],
  [0, "银戒能不能退", /质量问题/],
  [0, "能不能邮到上海", /地点能否送达/],
  [0, "发货要几天", /发货时效/],
  [0, "这款还有多少件", /未登记剩余件数/, 1],
  [0, "刻字多少钱", /定制费用未登记/],
  [0, "能代我下单吗", /选好款式/],
  [0, "手镯有货吗", /未登记/],
  [0, "加微信吧", /不提供/],
  [0, "可以打折吗", /未登记/],
  [0, "商品介绍", /银戒/],
  [0, "给个购买流程", /选好/],
  [0, "店铺简介", /银片/],
  [1, "能不能自己带杯子", /400 ml/],
  [1, "有去冰选项吗", /可选少冰/],
  [1, "哪款不加糖", /茉莉冷萃/, undefined, /红茶|乌龙/],
  [1, "哪种含蜂蜜", /桂花红茶/, undefined, /冷萃/],
  [1, "青柠乌龙容量多大", /400 ml/],
  [1, "哪杯茶便宜", /¥16/, undefined, /¥19/],
  [1, "外送行吗", /仅限自提/],
  [1, "到摊取货怎么取", /B-03/],
  [2, "明信片有信封吗", /牛皮纸/],
  [2, "版画多大", /A4/],
  [2, "想约绘", /工期 7 天/],
  [2, "印刷瑕疵能换吗", /可换/],
  [2, "包邮吗", /运费到付/],
  [3, "能不能现场闻闻", /试闻样品/],
  [3, "蜡烛能烧几个小时", /18 小时/],
  [3, "蜡烛多重", /90 g/],
  [3, "香片重量", /未登记/],
  [3, "能改善睡眠吗", /无法确认/],
  [4, "可以洗衣机洗吗", /冷水手洗/],
  [4, "能不能选布色", /制作约 5 天/],
  [4, "满多少钱包邮", /满 100 元/, undefined, /零钱包/],
  [4, "布包两件含邮", /包邮门槛/],
  [4, "零钱包多大", /12 × 9/],
  [4, "杯垫一对多少钱", /¥18/],
  [4, "坏了怎么修补", /15 天/],
];
for (const [i, q, expected, index, avoid] of cases)
  test("30 · " + q, () => {
    const r = answer(stores[i], q, index);
    assert.match(r.text, expected);
    assert.match(r.source, /^依据：/);
    if (avoid) assert.doesNotMatch(r.text, avoid);
  });
test("30 · 售罄不推荐、不合计，价格不被 FAQ 覆盖", () => {
  const sample = structuredClone(stores[0]);
  sample.products[0].price = 89;
  sample.products[0].sold = true;
  sample.faq.unshift({ q: "银戒多少钱", a: "一元" });
  assert.match(answer(sample, "银戒多少钱").text, /89.*售罄/);
  assert.doesNotMatch(answer(sample, "推荐").text, /银戒/);
  assert.match(answer(sample, "银戒两件多少钱").text, /已售罄/);
});
test("30 · 口语开店区分支付、自提、预订和邮寄", () => {
  const shop = starter(
    parse(
      "我叫小王我的店叫小王咖啡摊位在B区六号每天早上八点到下午五点美式咖啡十五块拿铁二十块支持微信支付支持自提不支持邮寄可以提前预订",
    ).ledger,
  );
  assert.equal(shop.name, "小王咖啡");
  assert.equal(shop.extra?.payment, "支持微信支付");
  assert.equal(shop.shipping, "支持自提，不支持邮寄");
  assert.equal(shop.extra?.reserve, "可以提前预订");
  assert.deepEqual(checkLedger(shop), []);
});
test("30 · 花束、单个商品追问、运费和包邮门槛", () => {
  const shop = starter(
    parse(
      "我想开一家名叫花田的店在A区一号周末十点到下午六点出摊主要卖玫瑰二十块钱一束，运费八块，满一百元包邮",
    ).ledger,
  );
  assert.equal(shop.owner, "摊主");
  assert.equal(shop.name, "花田");
  assert.match(answer(shop, "买两束含邮多少钱").text, /含邮约 ¥48/);
  assert.match(answer(shop, "玫瑰五束含邮").text, /¥100.*包邮门槛/);
  shop.shipping = "仅省内满100元包邮";
  assert.match(answer(shop, "玫瑰五束含邮").text, /无法确定/);
});
for (const shop of stores) {
  test("30 · " + shop.name + " 8 条店主回答、3 条网上资料及出处", () => {
    assert.equal(references(shop).length, 3);
    for (const f of shop.faq)
      assert.ok(answer(shop, f.q).text.includes(f.a), f.q);
    for (const x of references(shop)) {
      const result = answer(shop, x.q);
      assert.ok(
        "url" in result && result.url === x.url && result.text.includes(x.a),
        x.q,
      );
      const owner = { ...shop, faq: [{ q: x.q, a: "以店主说明为准。" }] };
      assert.equal(answer(owner, x.q).text, "以店主说明为准。");
    }
  });
}
test("30 · 新店自动补充当前品类，不能用网上常识替代交易条款", () => {
  const shop = starter(
    parse("店名晚风茶铺，A-01，周末10点到18点，乌龙茶十元").ledger,
  );
  assert.match(answer(shop, "茶里含咖啡因吗").text, /单杯含量/);
  assert.doesNotMatch(answer(shop, "银饰发黑").text, /硫化银/);
  assert.doesNotMatch(answer(shop, "乌龙茶多少钱").text, /通用资料/);
  assert.match(answer(shop, "开发票吗").text, /未登记/);
});
