import { references } from "../../../../api/src/modules/m30/knowledge";
import { useState, useRef } from "react";
import {
  Check,
  Plus,
  Trash2,
  Store,
  MessageCircle,
  ArrowRight,
} from "lucide-react";
import {
  type Ledger,
  type Shop,
  keys,
  policies,
  defaults,
  topics,
  topicKeys,
  basicTopics,
  fields,
  checkLedger,
  forTrial,
} from "../../../../api/src/modules/m30/model";
import { audit } from "../../../../api/src/core/compliance";
import type { Turn } from "../../shared/ChatStream";
import { api, OwnerChat, Modal } from "./Shop";
const tabs = ["基本资料", "商品清单", "购买规则", "客服问答"];
const choices: Partial<Record<keyof typeof topics, string[]>> = {
  payment: ["到摊扫码付款", "到摊可用现金或扫码付款"],
  reserve: ["当日可到摊预订，取货时间另约", "暂不留货，先到先得"],
  pickup: ["凭预订记录到摊核对取货", "现场选购，当场取货"],
  delivery: ["现货确认后次日发出", "发货时间请在下单前确认"],
  discount: ["多件优惠请到摊咨询", "按标价出售，暂不打折"],
  gift: ["提供基础包装", "可代写贺卡，礼盒费用另询"],
  invoice: ["需要票据请在付款前说明"],
  care: ["请按商品随附说明使用和保养"],
  notes: ["手作品纹理略有差异，请到摊挑选", "配料和余量以当日摊位公示为准"],
};
const prompts = [
  "能试戴吗？",
  "可以自带杯吗？",
  "可以试闻吗？",
  "怎么保养？",
  "有礼盒吗？",
  "能提前留货吗？",
  "可以开发票吗？",
  "能改尺寸吗？",
];
export function EditShop({
  title,
  close,
  shop,
  save,
  remove,
  raw = "",
  started,
}: {
  title: string;
  close: () => void;
  shop: Ledger & Partial<Shop>;
  save: (s: Shop) => void;
  remove: () => void;
  raw?: string;
  started?: number;
}) {
  const [s, edit] = useState<Ledger>(() => {
      const {
        name,
        owner,
        stall,
        hours,
        products,
        custom,
        shipping,
        returns,
        faq,
        extra,
      } = structuredClone(shop);
      return {
        name,
        owner,
        stall,
        hours,
        custom,
        shipping,
        returns,
        products: products.length
          ? products
          : [{ name: "", price: 0, sold: false, desc: "" }],
        faq,
        extra: extra || {},
      };
    }),
    [error, fail] = useState(""),
    [confirm, ask] = useState(false),
    [busy, wait] = useState(false),
    [tab, go] = useState(0),
    [q, type] = useState(""),
    [trial, trialOpen] = useState<string>();
  const memory = useRef<Turn[]>([]);
  const change = () => {
    edit({ ...s });
    fail("");
    ask(false);
    memory.current = [];
  };
  const problems = checkLedger(s);
  const hits = fields(s).flatMap((v) => audit(v).hits);
  const isNew = !shop.slug;
  const bad = [
    !s.name.trim() ||
      !s.owner.trim() ||
      !s.hours.trim() ||
      !/^[A-Z]-\d{2,3}$/.test(s.stall),
    s.products.some((p) => !p.name.trim() || p.price <= 0) ||
      new Set(s.products.map((p) => p.name.trim())).size !== s.products.length,
    keys.some((k) => !s[k].trim()),
    s.faq.some((f) => !f.q.trim() || !f.a.trim()),
  ];
  async function submit() {
    if (!isNew && confirm) {
      ask(false);
      return;
    }
    if (problems.length || hits.length || busy) return;
    wait(true);
    try {
      const payload = isNew ? { text: raw, started, draft: s } : s;
      save(
        await api(
          isNew ? "" : "/" + shop.slug,
          isNew ? "POST" : "PATCH",
          payload,
        ),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function drop() {
    if (!confirm) return ask(true);
    try {
      await api("/" + shop.slug, "DELETE");
      remove();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function tryAsk(question: string) {
    const problems = checkLedger(forTrial(s), true);
    if (problems.length || hits.length) {
      fail(hits.length ? "请先处理风险词。" : "试聊前请核对" + problems[0]);
      return;
    }
    trialOpen(question.trim());
    type("");
    document.querySelector(".modal")?.scrollTo(0, 0);
  }
  const switchTo = (i: number) => {
    go(i);
    ask(false);
    document.querySelector(".modal")?.scrollTo(0, 0);
  };
  const addFaq = (question = "") => {
    if (s.faq.length < 40) {
      s.faq.push({ q: question, a: "" });
      change();
    }
  };
  if (trial !== undefined)
    return (
      <Modal
        title={"和" + (s.owner || "摊主") + "试聊"}
        close={() => trialOpen(undefined)}
      >
        <section className="trial30">
          <button className="back30" onClick={() => trialOpen(undefined)}>
            ← 返回编辑
          </button>
          <OwnerChat s={s} initial={trial} memory={memory} />
        </section>
      </Modal>
    );
  return (
    <Modal title={title} close={close}>
      <div className="edit30">
        <nav className="editnav30">
          {tabs.map((label, i) => (
            <button
              key={label}
              aria-pressed={tab === i}
              onClick={() => switchTo(i)}
            >
              {label}
              {bad[i] && <b> ·</b>}
            </button>
          ))}
        </nav>
        <fieldset disabled={busy}>
          {tab === 0 && (
            <>
              <p className="tip30">
                {isNew
                  ? "口播已整理成草稿。请核对店名、摊位、营业时间和单价。"
                  : "保存后，顾客打开原来的二维码就能看到更新。"}
              </p>
              <div className="pair30">
                {(
                  [
                    ["name", "店名", "例：春日花店"],
                    ["owner", "摊主昵称", "可用“摊主”"],
                    ["stall", "摊位号", "例：A-08"],
                    ["hours", "出摊时间", "例：周末 10:00–18:00"],
                  ] as const
                ).map(([k, label, hint]) => (
                  <label key={k}>
                    {label}
                    <input
                      maxLength={100}
                      value={s[k]}
                      placeholder={hint}
                      onBlur={() => {
                        if (k === "stall") {
                          s.stall = s.stall
                            .trim()
                            .toUpperCase()
                            .replace(
                              /^([A-Z])[-区 ]?(\d{1,3})号?$/,
                              (_, z, n) => z + "-" + n.padStart(2, "0"),
                            );
                          change();
                        }
                      }}
                      onChange={(e) => {
                        s[k] =
                          k === "stall"
                            ? e.target.value.toUpperCase()
                            : e.target.value;
                        change();
                      }}
                    />
                  </label>
                ))}
              </div>
              <div className="chips row wrap">
                {[
                  "周末 10:00–18:00",
                  "每天 10:00–20:00",
                  "周六 14:00–20:00",
                ].map((h) => (
                  <button
                    key={h}
                    onClick={() => {
                      s.hours = h;
                      change();
                    }}
                  >
                    {h}
                  </button>
                ))}
              </div>
              {(["intro", "landmark"] as const).map((k) => (
                <label key={k}>
                  {topics[k][0]} <small>选填</small>
                  <input
                    maxLength={200}
                    value={s.extra![k] || ""}
                    placeholder={topics[k][1]}
                    onChange={(e) => {
                      s.extra![k] = e.target.value;
                      change();
                    }}
                  />
                </label>
              ))}
              <div className="check30">
                <div className="row between">
                  <b>请核对商品与单价</b>
                  <button onClick={() => switchTo(1)}>修改商品</button>
                </div>
                {s.products.map((p, i) => (
                  <div className="row between" key={i}>
                    <span>{p.name || "待填商品"}</span>
                    <b>{p.price ? "¥" + p.price : "待填单价"}</b>
                  </div>
                ))}
              </div>
              <details className="rules30">
                <summary>
                  预览店铺规则 ·{" "}
                  {keys.length +
                    topicKeys.slice(2).filter((k) => s.extra?.[k]).length}{" "}
                  项
                </summary>
                {keys.map((k) => (
                  <p key={k}>
                    <b>{policies[k]}　</b>
                    {s[k]}
                  </p>
                ))}
                {topicKeys.slice(2).map(
                  (k) =>
                    s.extra?.[k] && (
                      <p key={k}>
                        <b>{topics[k][0]}　</b>
                        {s.extra[k]}
                      </p>
                    ),
                )}
                <button onClick={() => switchTo(2)}>修改规则</button>
              </details>
            </>
          )}
          {tab === 1 && (
            <>
              <p>
                写清材质、尺寸、容量或配料，客服会引用这些资料。不同规格可拆成不同商品。
              </p>
              {s.products.map((p, i) => (
                <div className="line30" key={i}>
                  <div className="row between">
                    <b>商品 {i + 1}</b>
                    <div className="row">
                      <button
                        className={p.sold ? "sold" : ""}
                        onClick={() => {
                          p.sold = !p.sold;
                          change();
                        }}
                      >
                        {p.sold ? "恢复在售" : "标售罄"}
                      </button>
                      <button
                        aria-label={"移除商品" + (i + 1)}
                        disabled={s.products.length === 1}
                        onClick={() => {
                          s.products.splice(i, 1);
                          change();
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="pair30">
                    <label>
                      商品名称
                      <input
                        value={p.name}
                        maxLength={80}
                        onChange={(e) => {
                          p.name = e.target.value;
                          change();
                        }}
                      />
                    </label>
                    <label>
                      单价（元）
                      <input
                        type="number"
                        min=".01"
                        step=".01"
                        value={p.price || ""}
                        onChange={(e) => {
                          p.price = Number(e.target.value);
                          change();
                        }}
                      />
                    </label>
                  </div>
                  <label>
                    商品详情
                    <input
                      value={p.desc}
                      maxLength={200}
                      placeholder="如：棉布拼接，32 × 36 厘米"
                      onChange={(e) => {
                        p.desc = e.target.value;
                        change();
                      }}
                    />
                  </label>
                </div>
              ))}
              <button
                disabled={s.products.length >= 40}
                onClick={() => {
                  s.products.push({
                    name: "",
                    price: 0,
                    sold: false,
                    desc: "",
                  });
                  change();
                }}
              >
                <Plus size={16} />
                添加商品
              </button>
            </>
          )}
          {tab === 2 && (
            <>
              <p className="tip30">
                通用提示可直接使用。邮费、优惠、定制工期、退换期限等只按你填写的内容回答。
              </p>
              {keys.map((k) => (
                <label key={k}>
                  {policies[k]}规则{" "}
                  <small>
                    {s[k] === defaults[k] ? "通用提示" : "店主填写"}
                  </small>
                  <textarea
                    rows={2}
                    value={s[k]}
                    maxLength={200}
                    onChange={(e) => {
                      s[k] = e.target.value;
                      change();
                    }}
                  />
                  <span className="row wrap">
                    {[
                      defaults[k],
                      ...{
                        custom: ["暂不提供定制", "可定制，费用和工期另议"],
                        shipping: [
                          "仅限到摊自提，不邮寄",
                          "支持邮寄，运费到付",
                        ],
                        returns: ["遇到质量问题请保留购买凭据，到摊核实。"],
                      }[k],
                    ].map((v, i) => (
                      <button
                        key={v}
                        onClick={() => {
                          s[k] = v;
                          change();
                        }}
                      >
                        {i ? v : "恢复通用提示"}
                      </button>
                    ))}
                  </span>
                </label>
              ))}
              <h3>交易与服务</h3>
              <p>
                点选符合实际的说法即可填入，保存前可改写。没有选中的示例不会生效。
              </p>
              {topicKeys.slice(2).map((k) => (
                <div key={k}>
                  <label>
                    {topics[k][0]}{" "}
                    <small>
                      {basicTopics.includes(k)
                        ? "留空使用通用提示"
                        : "选填 · 未填写会请顾客向你确认"}
                    </small>
                    <input
                      value={s.extra![k] || ""}
                      placeholder={topics[k][1]}
                      maxLength={200}
                      onChange={(e) => {
                        s.extra![k] = e.target.value;
                        change();
                      }}
                    />
                  </label>
                  {choices[k] && (
                    <div className="row wrap picks30">
                      {choices[k]?.map((v) => (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={s.extra?.[k] === v}
                          onClick={() => {
                            s.extra![k] = v;
                            change();
                          }}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
          {tab === 3 && (
            <>
              <div className="check30">
                <b className="row">
                  <MessageCircle size={16} />和{s.owner || "摊主"}的 AI 分身试聊
                </b>
                <p>
                  使用当前编辑的商品和规则。可连续追问，试聊不会保存或发布店铺。
                </p>
                <form
                  className="row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    tryAsk(q);
                  }}
                >
                  <input
                    aria-label="试问客服"
                    value={q}
                    placeholder="说说买给谁、预算或你的顾虑…"
                    onChange={(e) => type(e.target.value)}
                  />
                  <button className="primary">
                    {q.trim() ? "试问" : "问摊主"}
                  </button>
                </form>
              </div>
              {references(s).length > 0 && (
                <details className="rules30">
                  <summary>
                    按商品自动补充 · {references(s).length} 条通用知识
                  </summary>
                  <p>点问题可试问。在下面填写同名问答可优先使用你的答复。</p>
                  {references(s).map((x) => (
                    <p key={x.q}>
                      <button onClick={() => tryAsk(x.q)}>{x.q}</button>{" "}
                      <a
                        className="ref30"
                        target="_blank"
                        rel="noreferrer"
                        href={x.url}
                      >
                        {x.title} ↗
                      </a>
                    </p>
                  ))}
                </details>
              )}
              <h3>只属于这家店的问答</h3>
              <p>
                价格和售罄状态统一从商品清单读取。其他问题在这里补充，按实际情况回答。
              </p>
              <div className="chips row wrap">
                {prompts
                  .filter((x) => !s.faq.some((f) => f.q === x))
                  .map((x) => (
                    <button onClick={() => addFaq(x)} key={x}>
                      {x}
                    </button>
                  ))}
              </div>
              {s.faq.map((item, i) => (
                <div key={i} className="line30">
                  <div className="row">
                    <input
                      aria-label={"问题" + (i + 1)}
                      value={item.q}
                      maxLength={200}
                      placeholder="顾客会怎么问？"
                      onChange={(e) => {
                        item.q = e.target.value;
                        change();
                      }}
                    />
                    <button
                      aria-label="移除问答"
                      onClick={() => {
                        s.faq.splice(i, 1);
                        change();
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <input
                    aria-label={"答案" + (i + 1)}
                    value={item.a}
                    maxLength={200}
                    placeholder="填写已确认的回答"
                    onChange={(e) => {
                      item.a = e.target.value;
                      change();
                    }}
                  />
                </div>
              ))}
              <button disabled={s.faq.length >= 40} onClick={() => addFaq()}>
                <Plus size={15} />
                添加自定义问答
              </button>
            </>
          )}
        </fieldset>
        {!isNew && !shop.sample && tab === 0 && (
          <button className="remove30" onClick={drop}>
            {confirm ? "确认删除此店" : "删除店铺"}
          </button>
        )}
        <div className="save30">
          {hits.length > 0 ? (
            <div className="danger">
              请删除风险词 {hits.map((h) => h.word).join("、")}
            </div>
          ) : problems.length > 0 ? (
            <small>待核对 · {problems.join(" / ")}</small>
          ) : null}
          {error && <p role="alert">{error}</p>}
          <div className="row between">
            <button
              onClick={() =>
                switchTo(bad.some(Boolean) ? bad.indexOf(true) : (tab + 1) % 4)
              }
            >
              {bad.some(Boolean)
                ? "补充" + tabs[bad.indexOf(true)]
                : tabs[(tab + 1) % 4]}
              <ArrowRight size={16} />
            </button>
            {tab !== 3 && (
              <button disabled={busy} onClick={() => tryAsk("")}>
                <MessageCircle size={14} />
                试聊
              </button>
            )}
            <button
              className="primary"
              disabled={busy || !!hits.length || !!problems.length}
              onClick={submit}
            >
              {isNew ? <Store size={16} /> : <Check size={16} />}
              {busy ? "保存中…" : isNew ? "确认发布" : "保存账本"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
