import { test } from "node:test";
import assert from "node:assert/strict";
import {
  converse,
  offers,
  parseChat,
} from "../apps/api/src/modules/m30/conversation.ts";
import { samples } from "../apps/api/src/modules/m30/samples.ts";
import { starter } from "../apps/api/src/modules/m30/model.ts";
import { parse } from "../apps/api/src/modules/m30/parser.ts";
const store = {
  ...samples[0],
  ...starter(
    parse(
      "店名花房，A区八号，周末上午十点到下午六点，玫瑰花二十元，向日葵二十五元",
    ).ledger,
  ),
};
const ask = (q: string) =>
  converse(store, { question: q, history: [] }, new AbortController().signal);
test("30 · 店主 AI 的对话仅保留本次提供的近期消息", () => {
  assert.equal(parseChat({ question: "   " }), undefined);
  assert.equal(parseChat({ question: "x".repeat(501) }), undefined);
  assert.equal(
    parseChat({
      question: "你好",
      history: Array(13).fill({ text: "好", question: "你是谁" }),
    })?.history.length,
    6,
  );
  assert.deepEqual(
    parseChat({ question: "你好", history: [null, 1, "abc"] })?.history,
    [],
  );
});
test("30 · AI 推荐只能选在售并符合预算、顾客偏好的组合", () => {
  const h = { question: "我不喜欢玫瑰，预算一百五", text: "", index: 1 };
  const a = offers(store, { question: "那就按刚才的选", history: [h] });
  assert.equal(a.budget, 150);
  const b = offers(store, { question: "那预算改成六十元呢？", history: [h] });
  assert.equal(b.budget, 60);
  assert.deepEqual(b.ids, [1]);
  assert.ok(b.list.length);
  for (const x of b.list) {
    assert.ok(x.cost <= 6000);
    assert.ok(x.row.every((i) => i === 1));
  }
  const sold = structuredClone(store);
  sold.products[1].sold = true;
  assert.equal(
    offers(sold, { question: "想要礼物", history: [h] }).list.length,
    0,
  );
});
test("30 · 聊天按账本逐项核价", async () => {
  assert.match((await ask("两朵玫瑰加一朵向日葵多少钱？")).text, /¥65/);
  assert.match((await ask("我预算只有10元，有什么推荐")).text, /超过/);
  assert.match((await ask("包装费也算进去呢")).text, /没有登记/);
  assert.match((await ask("可以打个八折吗")).text, /没有登记/);
});
test("30 · 身份、功效和私人联系方式", async () => {
  assert.match((await ask("老板你是真人还是AI？")).text, /AI 分身/);
  assert.match((await ask("能治疗失眠吗")).text, /无法确认/);
  assert.match((await ask("给我老板的微信号")).text, /不提供/);
});
