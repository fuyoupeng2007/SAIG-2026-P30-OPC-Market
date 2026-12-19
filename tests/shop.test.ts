import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync, unlinkSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { makeQR } from "../apps/web/src/shared/qr.ts";
import { audit } from "../apps/api/src/core/compliance.ts";
import { parse } from "../apps/api/src/modules/m30/parser.ts";
import { answer } from "../apps/api/src/modules/m30/agent.ts";
import { samples, demos } from "../apps/api/src/modules/m30/samples.ts";
import { fields } from "../apps/api/src/modules/m30/model.ts";
import { snapshot } from "../apps/api/src/modules/m30/snapshot.ts";
import { createApi } from "../apps/api/src/server.ts";

test("拦截极限词、效果承诺和虚假评价，保留客观描述", () => {
  for (const v of [
    "全网最低价",
    "销量第一",
    "最 好",
    "顶级",
    "百分之百",
    "100％有效",
    "绝对不过敏",
    "保证助眠",
    "改善睡眠",
    "消炎",
    "治疗失眠",
    "好评返现",
    "刷好评",
    "No.1",
  ])
    assert.ok(audit(v).hits.length, v);
  for (const v of [
    "第一排摊位",
    "手工制作",
    "适合日常点香",
    "手工敲纹",
    "参考燃烧约 18 小时",
  ])
    assert.equal(audit(v).hits.length, 0, v);
  const risky = parse(demos[3].lines.join("\n"));
  assert.equal(risky.hits.length, 2);
  const clean = parse(risky.rewrite);
  assert.equal(clean.hits.length, 0);
  assert.deepEqual(clean.ledger, parse(demos[2].lines.join("\n")).ledger);
});
test("三步、自由输入、缺项提示", () => {
  for (const d of demos.slice(0, 3))
    for (const separator of ["\n", "。"]) {
      const p = parse(d.lines.join(separator));
      assert.deepEqual(p.missing, []);
      assert.equal(p.ledger.products.length, 3);
      assert.equal(p.ledger.faq.length, 1);
    }
  const s = parse(
    "我是阿禾，在黎黄陂路A08摆摊，店名叫红砖银饰，周六下午2点到晚上8点。卖银戒68元，耳环88元。支持定制，可邮寄，7天可退换。",
  );
  assert.deepEqual(s.missing, []);
  assert.equal(s.ledger.stall, "A-08");
  assert.deepEqual(
    s.ledger.products.map((p) => p.name),
    ["银戒", "耳环"],
  );
  const spoken = parse(
    "我叫阿禾，黎黄陂路A-08，开了一家银饰铺，周六周日下午两点到晚上八点。银戒六十八元，耳环八十八元。支持定制和邮寄，售出不退换。",
  );
  assert.deepEqual(spoken.missing, []);
  assert.equal(spoken.ledger.products[0].price, 68);
  assert.ok(parse("我卖银戒68元（S925 银）").missing.includes("店名"));
});
const questions: [number, string, RegExp, RegExp, number?][] = [
  [0, "锤纹银戒多少钱", /银戒 ¥68/, /商品卡 #1/],
  [0, "90 元以内推荐", /^锤纹银戒 ¥68[^\n]+\n江月耳环 ¥88[^\n]+$/, /商品卡 #2/],
  [0, "比较银戒和吊坠", /¥68.*\n砖影吊坠 ¥128/, /商品卡 #3/],
  [0, "这个能邮寄吗", /锤纹银戒.*运费 8 元/, /商品卡 #1.*邮寄/, 0],
  [1, "可以快递吗", /仅限自提，不邮寄/, /邮寄规则/],
  [2, "在哪里出摊", /A-15.*10:00–18:00/, /摊位信息/],
  [0, "能刻字吗", /提前 3 天/, /定制规则/],
  [4, "缝线问题售后", /15 天内可修补/, /售后规则/],
  [1, "可以自带杯吗？", /400 ml/, /常见问题/],
  [3, "雪松蜡烛燃烧时间", /18 小时/, /商品卡 #1/],
  [3, "真的能助眠吗", /无法确认或承诺/, /答复边界/],
  [2, "支持开发票吗", /未登记/, /未登记/],
];
for (const [i, q, expected, source, context] of questions)
  test("客服 · " + q, () => {
    const result = answer(samples[i], q, context);
    assert.match(result.text, expected);
    assert.match(result.source, /^依据：/);
    assert.match(result.source, source);
  });
test("五份离线快照与种子一致，均有四个标记且无外链", () => {
  assert.equal(samples.length, 5);
  for (const s of samples) {
    assert.deepEqual(
      fields(s).flatMap((f) => audit(f).hits),
      [],
    );
    const html = readFileSync(
      "deliverables/30-opc-shop/samples/" + s.slug + ".html",
      "utf8",
    );
    assert.equal(html, snapshot(s));
    assert.equal(html.match(/AI 生成示意/g)?.length, 4);
    assert.doesNotMatch(html, /<script|src=|href=/i);
  }
});
test("二维码解码回读本机与局域网链接", async () => {
  for (const host of ["localhost", "192.168.1.25"]) {
    const url = "http://" + host + ":3004/s/30/shop/hongzhuan";
    const png = PNG.sync.read(
      Buffer.from((await makeQR(url)).split(",")[1], "base64"),
    );
    assert.equal(
      jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data,
      url,
    );
  }
});
test("API 冒烟 · 发布门禁、落盘、改价售罄、问答、导出与删除", async (t) => {
  const file = "data/test-" + randomUUID() + ".json";
  const server = createApi(file).listen(18034, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.close();
    if (existsSync(file)) unlinkSync(file);
  });
  const call = async (
    path: string,
    method = "GET",
    body?: unknown,
    status = 200,
  ) => {
    const r = await fetch("http://127.0.0.1:18034/api/" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, status, path);
    return r.status === 204
      ? null
      : path.endsWith("/html")
        ? r.text()
        : r.json();
  };
  assert.ok((await call("health")).ok);
  assert.equal((await call("network-info")).port, 3004);
  assert.equal((await call("shops")).length, 5);
  await call("shops", "POST", { text: "空" }, 422);
  await call("shops", "POST", { text: demos[3].lines.join("\n") }, 422);
  for (const separator of ["。", "\n"]) {
    const started = Date.now(),
      text = demos[0].lines.join(separator);
    const draft = await call("parse", "POST", { text });
    assert.deepEqual(draft.missing, []);
    const s = await call("shops", "POST", { text, started }, 201);
    const route = "shops/" + s.slug;
    assert.ok(s.seconds < 60);
    assert.ok((await call(route)).name === s.name);
    t.diagnostic(
      "三句分隔 " +
        JSON.stringify(separator) +
        " 解析到发布 " +
        (Date.now() - started) +
        " ms，账本记录 " +
        s.seconds +
        " 秒",
    );
    assert.equal(JSON.parse(readFileSync(file, "utf8"))[0].slug, s.slug);
    const ask = (question: string, index?: number) =>
      call(route + "/ask", "POST", { question, index });
    const first = await ask("银戒多少钱");
    assert.match(
      (await ask("这个能邮寄吗", first.index)).text,
      /锤纹银戒.*运费/,
    );
    await call(route, "PATCH", { faq: [{ q: "能试吗", a: "全网最好" }] }, 422);
    await call(
      route,
      "PATCH",
      { products: [{ ...s.products[0], desc: "包治百病" }] },
      422,
    );
    s.products[0].price = 77;
    s.products[0].sold = true;
    await call(route, "PATCH", {
      products: s.products,
      faq: [{ q: "有礼盒吗", a: "有纸盒" }],
    });
    assert.match((await ask("锤纹银戒多少钱")).text, /¥77.*售罄/);
    assert.doesNotMatch((await ask("推荐")).text, /银戒/);
    assert.equal((await ask("有礼盒吗？")).text, "有纸盒");
    assert.match(await call(route + "/html"), /¥77 已售罄/);
    await call(route, "DELETE", undefined, 204);
    await call(route, "GET", undefined, 404);
  }
});
