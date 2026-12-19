import { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  Timer,
  RotateCcw,
  Store,
  BookOpen,
  LayoutGrid,
  PenLine,
  Eye,
  ArrowRight,
  ScanLine,
  MessageCircle,
  Flower2,
  Gem,
  CupSoda,
  Flame,
  ClipboardList,
  AudioLines,
  ListOrdered,
  LockKeyhole,
} from "lucide-react";
import { parse } from "../../../../api/src/modules/m30/parser.ts";
import { samples, demos } from "../../../../api/src/modules/m30/samples.ts";
import {
  type Shop,
  type Ledger,
  checkLedger,
  forTrial,
  starter,
  missing,
  keys,
  defaults,
  basicTopics,
  topics,
} from "../../../../api/src/modules/m30/model.ts";
import { ExportToolbar } from "../../shared/ExportToolbar";
import { EditShop } from "./EditShop";
import "./quick.css";
import { MarketCart } from "./MarketCart";
import "./studio.css";
import { illustration, uri } from "../../../../api/src/modules/m30/art.ts";
import { Art } from "../../shared/CardRenderer";
import { GuidedInput, type Turn } from "../../shared/ChatStream";
import { ComplianceBar } from "../../shared/ComplianceBar";
import { api, path, Brand, Modal, Storefront, OwnerChat } from "./Shop";
const demoIcons = [Gem, CupSoda, Flame];
const trialExamples = demos.slice(0, -1);
const riskExample = demos[demos.length - 1];
const steps = [
  {
    title: "介绍小店",
    hint: "店名红砖手作银饰铺，我是阿禾，在黎黄陂路 A-08，周末 14:00–20:00 出摊。",
  },
  {
    title: "摆上商品",
    hint: "我卖锤纹银戒 68 元（S925 银），江月耳环 88 元，砖影吊坠 128 元。",
  },
  {
    title: "说说规则",
    hint: "可刻字，支持邮寄，运费 8 元，质量问题 7 天内可换；问：能试戴吗？答：银戒可试戴。",
  },
];
const fast = [
  {
    title: "自由口播",
    hint: "比如：我是小林，春日花店在 A-08，周末 10 点到 18 点出摊。玫瑰花 20 元，向日葵 15 元，可提前预订。",
  },
];
function format(t: number) {
  return [Math.floor(t / 60), t % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function Studio() {
  const conversations = useRef(new Map<string, { current: Turn[] }>());
  function memoryFor(slug: string) {
    let memory = conversations.current.get(slug);
    if (!memory) {
      memory = { current: [] };
      conversations.current.set(slug, memory);
    }
    return memory;
  }
  const [chat, chatOpen] = useState<{
      shop: Ledger & Partial<Shop>;
      initial: string;
      memory: { current: Turn[] };
    }>(),
    [selected, selectShop] = useState(""),
    [afterPublish, setAfterPublish] = useState(false),
    [notice, notify] = useState(""),
    [shops, list] = useState<Shop[]>(samples),
    [lines, set] = useState([""]),
    [mode, switchTo] = useState(1),
    [start, time] = useState(0),
    [elapsed, tick] = useState(0),
    [current, show] = useState<Shop>(),
    [manage, edit] = useState<Shop>(),
    [sharing, share] = useState<Shop>(),
    [review, reviewOpen] = useState(false),
    [listening, setListening] = useState(false),
    [msg, note] = useState(""),
    [revision, reset] = useState(0);
  const text = lines.join("\n"),
    result = parse(text),
    draft = starter(result.ledger),
    need = missing(draft);
  useEffect(() => {
    api()
      .then(list)
      .catch(() => note("无法连接账本服务"));
  }, []);
  useEffect(() => {
    if (!start || current) return;
    const id = setInterval(
      () => tick(Math.floor((Date.now() - start) / 1000)),
      300,
    );
    return () => clearInterval(id);
  }, [start, current]);
  useEffect(() => {
    if (listening && !start) time(Date.now());
  }, [listening, start]);
  function update(next: string[]) {
    conversations.current.delete("draft");
    set(next);
    if (!start || current) {
      time(Date.now());
      tick(0);
    }
    show(undefined);
    note("");
  }
  function load(next: string[]) {
    update(mode ? [next.join("\n")] : next);
    reset(revision + 1);
  }
  function clear() {
    load(["", "", ""]);
    time(0);
    tick(0);
  }
  function toggle(i: number) {
    if (mode === i) return;
    if (i) set([text.trim()]);
    else {
      const [a = "", b = "", ...c] = text.split(/[。\n]+/);
      set([a, b, c.join("；")]);
    }
    switchTo(i);
  }
  const sample = !current && !text.trim();
  function openReview() {
    setAfterPublish(false);
    if (!start) time(Date.now());
    reviewOpen(true);
  }
  const preview: Ledger & Partial<Shop> =
    current ||
    (sample
      ? shops.find((s) => s.slug === selected) || shops[0] || samples[0]
      : draft);
  function openChat(shop: Ledger & Partial<Shop>, initial = "") {
    if (!shop.slug) {
      if (result.hits.length) {
        notify("请先处理开店资料里的风险词，再与摊主试聊。");
        return;
      }
      const issues = checkLedger(forTrial(shop), true);
      if (issues.length) {
        notify("先补充" + issues[0] + "，就可以试聊了。");
        return;
      }
    }
    chatOpen({ shop, initial, memory: memoryFor(shop.slug || "draft") });
  }
  function sharePreview() {
    if (preview.slug) {
      share(preview as Shop);
      return;
    }
    if (result.hits.length) {
      notify("请先处理开店资料里的风险词，再发布分享。");
      return;
    }
    openReview();
    setAfterPublish(true);
  }
  return (
    <>
      <header className="mast mast30">
        <div className="frame row between">
          <Brand />
          <nav className="row">
            <a href="#gallery">
              <BookOpen size={16} />
              店铺画廊
            </a>
            <a href="/">
              <LayoutGrid size={16} />
              窗口 4
            </a>
          </nav>
        </div>
      </header>
      <main className="frame studio30">
        <section className="work">
          <div className="intro">
            <MarketCart />
            <div className="eyebrow row">
              <span className="rule" /> 武汉 · 黎黄陂路　/　OPC 市集
            </div>
            <h1>
              说一句，<em>小店开张。</em>
            </h1>
            <p>说出店名、摊位、时间和价格，试聊满意再发布。</p>
            <div className="panel">
              <div className="row between controls">
                <div className="row mode">
                  {[1, 0].map((i) => (
                    <button
                      key={i}
                      className={mode === i ? "active" : ""}
                      onClick={() => toggle(i)}
                    >
                      {i ? <AudioLines size={16} /> : <ListOrdered size={16} />}
                      {i ? "一句话极速开店" : "三步引导"}
                    </button>
                  ))}
                </div>
                <span className="row clock">
                  <Timer size={16} />
                  {format(current?.seconds ?? elapsed)}
                </span>
              </div>
              <GuidedInput
                key={mode + "-" + revision}
                lines={lines}
                fields={mode ? fast : steps}
                onEdit={update}
                onRecording={setListening}
              />
              <p className="privacy30">
                <LockKeyhole size={13} /> 本机听写，每段最长 30
                秒，可补说，不存录音
              </p>
              <div className="row wrap demo">
                <span>试填样例</span>
                <button
                  onClick={() =>
                    load([
                      "我叫小林，店名春日花店，在 A 区八号，周末上午十点到下午六点",
                      "玫瑰花二十元，向日葵十五元",
                      "",
                    ])
                  }
                >
                  <Flower2 size={15} />
                  花店
                </button>
                {trialExamples.map((demo, i) => {
                  const Icon = demoIcons[i] ?? Store;
                  return (
                    <button
                      key={demo.label}
                      title={["银饰铺", "冷萃茶摊", "香薰店"][i]}
                      onClick={() => load(demo.lines)}
                    >
                      <Icon size={15} />
                      {demo.label}
                    </button>
                  );
                })}
              </div>
              <div className="checks30">
                <ComplianceBar
                  text={text}
                  rewrite={(v) => {
                    const [a = "", b = "", ...c] = v.split("\n");
                    update(mode ? [v] : [a, b, c.join("；")]);
                  }}
                />
                <button
                  title="试填含夸大词的样例"
                  onClick={() => load(riskExample.lines)}
                >
                  夸大词拦截
                </button>
              </div>
              {!current && (
                <div className="summary30">
                  <div className="row between">
                    <b>
                      <ClipboardList size={16} />
                      {sample
                        ? "7 项开店规则，可修改"
                        : draft.name || "小店待命名"}
                    </b>
                    <button
                      onClick={openReview}
                      disabled={listening || !!result.hits.length}
                    >
                      {sample ? "直接填资料" : "编辑与试问"} ↗
                    </button>
                  </div>
                  {sample ? (
                    <p>购买、支付、预订、取货、定制、邮寄和售后。</p>
                  ) : (
                    <>
                      <p>
                        {draft.stall || "摊位待填"}　{draft.hours || "时间待填"}
                        　·　{draft.owner}
                      </p>
                      <div className="row wrap">
                        {draft.products.map((p, i) => (
                          <span key={i}>
                            {p.name} ¥{p.price}
                          </span>
                        ))}
                      </div>
                      {need.length ? (
                        <small>待补充 · {need.join(" / ")}</small>
                      ) : (
                        <small>
                          已整理 {draft.products.length} 件商品 ·{" "}
                          {keys.filter((k) => draft[k] === defaults[k]).length +
                            basicTopics.filter(
                              (k) => draft.extra?.[k] === topics[k][1],
                            ).length}{" "}
                          项通用提示，可逐项修改
                        </small>
                      )}
                    </>
                  )}
                </div>
              )}
              {msg && <p role="alert">{msg}</p>}
              <div className="actions row">
                <button
                  onClick={clear}
                  aria-label={current ? "再开一家" : "重填"}
                >
                  <RotateCcw size={15} />
                  {current ? "再开一家" : <span>重填</span>}
                </button>
                <button
                  className="askQuick30"
                  disabled={listening}
                  onClick={() => openChat(preview)}
                >
                  <MessageCircle size={16} />
                  {sample ? "体验店主 AI" : current ? "和店主聊" : "试聊 AI"}
                </button>
                {current ? (
                  <>
                    <button onClick={() => edit(current)}>管理</button>
                    <button onClick={() => share(current)}>
                      <ScanLine size={15} />
                      推广海报
                    </button>
                    <a
                      className="primary"
                      href={path(current.slug)}
                      target="_blank"
                    >
                      已上线 · 逛店与分享 <ArrowUpRight size={18} />
                    </a>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={listening || !!result.hits.length}
                    onClick={openReview}
                  >
                    <Store size={18} />
                    {result.hits.length
                      ? "请先处理风险词"
                      : sample
                        ? "填写开店资料"
                        : need.length
                          ? "补全资料并开店"
                          : "核对并开店"}
                    <ArrowRight size={17} />
                  </button>
                )}
              </div>
            </div>
          </div>
          <aside className="preview">
            <div className="row between previewhead">
              <span className="row">
                <Eye size={16} />
                手机预览
              </span>
              <span className="live">
                {sample
                  ? preview.sample
                    ? "样例展示"
                    : "已开店铺"
                  : current
                    ? "已上线"
                    : "草稿试聊"}
              </span>
            </div>
            {sample && (
              <select
                className="pickShop30"
                aria-label="选择预览店铺"
                value={preview.slug}
                onChange={(e) => selectShop(e.target.value)}
              >
                {shops.map((s, i) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} · {s.stall}
                    {s.sample
                      ? "（样例）"
                      : shops.filter((x) => x.name === s.name).length > 1
                        ? "（店铺 " + (i + 1) + "）"
                        : ""}
                  </option>
                ))}
              </select>
            )}
            <div className="phone">
              <Storefront
                key={preview.slug || "draft" + revision}
                s={preview}
                preview={{
                  ask: (q) => openChat(preview, q),
                  share: sharePreview,
                  recording: listening,
                }}
              />
            </div>
            <div className="ticket">LIHUANGPI ROAD　✳　WUHAN</div>
          </aside>
        </section>
        <section id="gallery">
          <div className="between row">
            <h2>店铺画廊</h2>
            <span>5 家虚拟样例 · {shops.length - 5} 家新店</span>
          </div>
          <div className="gallery">
            {shops.map((s) => (
              <section key={s.slug}>
                <a href={path(s.slug)} target="_blank">
                  <Art
                    src={uri(
                      illustration(
                        s.products[0].name,
                        Math.max(
                          0,
                          samples.findIndex((x) => x.slug === s.slug),
                        ),
                      ),
                    )}
                    alt={s.name}
                  />
                  <h3>{s.name} ↗</h3>
                </a>
                <button
                  className="chatButton30"
                  disabled={listening}
                  onClick={() => openChat(s)}
                >
                  <MessageCircle size={15} />和{s.owner}聊聊
                </button>
                <button className="shareButton30" onClick={() => share(s)}>
                  <ScanLine size={15} />
                  扫码分享 · 做海报
                </button>
                <div className="row between">
                  <span>
                    {s.owner} · {s.stall}
                  </span>
                  <button onClick={() => edit(s)}>
                    <PenLine size={13} />
                    管理
                  </button>
                </div>
              </section>
            ))}
          </div>
        </section>
        <footer>巷里开张 · SAIG 窗口 4　/　本地存储，仅填写虚拟摊主资料</footer>
      </main>
      {chat && (
        <Modal
          title={"和" + (chat.shop.owner || "摊主") + "聊聊"}
          close={() => chatOpen(undefined)}
        >
          <OwnerChat
            s={chat.shop}
            memory={chat.memory}
            initial={chat.initial}
          />
        </Modal>
      )}
      {notice && (
        <Modal title="先完善店铺资料" close={() => notify("")}>
          <p role="alert">{notice}</p>
          <button
            className="primary"
            onClick={() => {
              notify("");
              if (!result.hits.length) openReview();
            }}
          >
            {result.hits.length ? "返回修改" : "补充资料"}
          </button>
        </Modal>
      )}
      {sharing && (
        <Modal title="分享小店" close={() => share(undefined)}>
          <ExportToolbar shop={sharing} />
        </Modal>
      )}
      {review && (
        <EditShop
          title={afterPublish ? "确认发布后生成分享海报" : "核对开店资料"}
          close={() => reviewOpen(false)}

          shop={draft}
          raw={text}
          started={start || Date.now()}
          remove={() => {}}
          save={(s) => {
            list([s, ...shops]);
            selectShop(s.slug);
            show(s);
            if (afterPublish) share(s);
            setAfterPublish(false);
            reviewOpen(false);
            note("");
          }}
        />
      )}
      {manage && (
        <EditShop
          title={manage.name}
          close={() => edit(undefined)}
          shop={manage}
          save={(s) => {
            conversations.current.delete(s.slug);
            list(shops.map((x) => (x.slug === s.slug ? s : x)));
            if (current?.slug === s.slug) show(s);
            edit(undefined);
          }}
          remove={() => {
            conversations.current.delete(manage.slug);
            list(shops.filter((x) => x.slug !== manage.slug));
            if (current?.slug === manage.slug) clear();
            edit(undefined);
          }}
        />
      )}
    </>
  );
}
