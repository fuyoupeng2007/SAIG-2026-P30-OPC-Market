import { references } from "../../../../api/src/modules/m30/knowledge";
import { answer } from "../../../../api/src/modules/m30/agent";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  MapPin,
  Clock3,
  MessageCircle,
  ScanLine,
  X,
  Store,
} from "lucide-react";
import { ChatStream, type Turn } from "../../shared/ChatStream";
import { Art, CardRenderer } from "../../shared/CardRenderer";
import { ExportToolbar } from "../../shared/ExportToolbar";
import {
  illustration,
  street,
  uri,
} from "../../../../api/src/modules/m30/art.ts";
import {
  keys,
  policies,
  topics,
  topicKeys,
  basicTopics,
  type Ledger,
  forTrial,
  type Shop,
} from "../../../../api/src/modules/m30/model.ts";
export const cover = uri(street);
export const path = (slug: string) => "/s/30/shop/" + slug;
export async function api(route = "", method = "GET", body?: unknown) {
  const res = await fetch("/api/shops" + route, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 204) return;
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "请求失败");
  return data;
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);
  return (
    <div className="veil" onClick={close}>
      <section
        role="dialog"
        aria-modal
        aria-label={title}
        className="modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row between">
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
type View = Ledger & Partial<Shop>;
export function OwnerChat({
  s,
  initial,
  memory,
  portable = false,
}: {
  s: View;
  initial: string;
  memory: { current: Turn[] };
  portable?: boolean;
}) {
  const invited =
    portable && document.getElementById("root")?.dataset.invited === "1";
  const trial = !s.slug ? forTrial(s) : undefined;
  const channel = invited
    ? location.pathname
    : portable
      ? ""
      : "/api/shops/" + (s.slug || "draft") + "/chat";
  return (
    <ChatStream
      initial={initial}
      shopName={trial?.name || s.name}
      owner={trial?.owner || s.owner}
      memory={memory}
      channel={channel}
      draft={trial}
      voice={!portable}
      offline={(q, i) => answer(s, q, i)}
    />
  );
}
export function Storefront({
  s,
  preview,
  portable = false,
}: {
  s: Ledger & Partial<Shop>;
  preview?: { ask: (q: string) => void; share: () => void; recording: boolean };
  portable?: boolean;
}) {
  const [tab, open] = useState(() =>
      !portable && !preview && location.search === "?share=1"
        ? "share"
        : !preview && location.search === "?ask=1"
          ? "ask"
          : "",
    ),
    [question, draft] = useState("");
  const memory = useRef<Turn[]>([]);
  const [message, compose] = useState("");
  const invited =
    portable && document.getElementById("root")?.dataset.invited === "1";
  const channel = !portable || invited;
  const info = references(s);
  function consult(q: string) {
    compose("");
    if (preview) {
      preview.ask(q);
      return;
    }
    draft(q);
    open("ask");
  }
  return (
    <div className="shop">
      <Art cls="street" src={cover} alt="黎黄陂路街市插画" />
      <div className="shopbody">
        <div className="row between">
          <span className="eyebrow">武汉 · 黎黄陂路</span>
          <strong className="stamp">{s.stall || "待定"}</strong>
        </div>
        <h1>{s.name || "小店筹备中"}</h1>
        {s.extra?.intro && <p>{s.extra.intro}</p>}
        <div className="facts">
          <span>
            <MapPin size={14} />
            {s.owner || "主理人"}
            {s.sample ? " · 虚拟样店" : ""}
          </span>
          <span>
            <Clock3 size={14} />
            {s.hours || "时间待填"}
          </span>
        </div>
        {s.extra?.landmark && <p>找摊提示 · {s.extra.landmark}</p>}
        <section className="agent30 chatStart30">
          <b>
            <MessageCircle size={18} />
            {channel ? "和" + (s.owner || "摊主") + "聊聊" : "向店铺提问"}
            <small>{channel ? "店主 AI 分身" : "离线资料"}</small>
          </b>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              consult(message.trim());
            }}
          >
            <input
              maxLength={500}
              aria-label="直接和摊主聊天"
              value={message}
              placeholder={
                channel
                  ? "说说你想找什么，或送给谁…"
                  : "输入你想查的商品或规则…"
              }
              onChange={(e) => compose(e.target.value)}
            />
            <button className="primary" disabled={preview?.recording}>
              {message.trim() ? "发送" : "开聊"}
            </button>
          </form>
        </section>
        <h2 className="row between">
          今日摊货 <small>{s.products.length} 件</small>
        </h2>
        {s.products.map((p, i) => (
          <CardRenderer
            key={i}
            image={uri(illustration(p.name, i))}
            title={p.name}
            footer={
              <>
                <b className="price">¥{p.price}</b>
                {p.sold ? (
                  <strong>售罄</strong>
                ) : (
                  <button
                    className="mini"
                    disabled={preview?.recording}
                    onClick={() => consult(p.name + "多少钱？")}
                  >
                    问这件 ↗
                  </button>
                )}
              </>
            }
          >
            <p>{p.desc}</p>
          </CardRenderer>
        ))}
        {!s.products.length && <p>说出商品名称和价格，生成第一张商品卡。</p>}
        <h2>到摊须知</h2>
        {keys.map((k) => (
          <p key={k}>
            <b>{policies[k]}　</b>
            {s[k] || "待补充"}
          </p>
        ))}
        <details>
          <summary>购买、付款与取货</summary>
          {basicTopics.map((k) => (
            <p key={k}>
              <b>{topics[k][0]}　</b>
              {s.extra?.[k] || topics[k][1]}
            </p>
          ))}
        </details>
        {topicKeys
          .slice(2)
          .filter((k) => !basicTopics.includes(k) && s.extra?.[k])
          .map((k) => (
            <details key={k}>
              <summary>{topics[k][0]}</summary>
              {s.extra?.[k]}
            </details>
          ))}
        {s.faq.length > 0 && <h2>摊主答疑</h2>}
        {s.faq.map((f, i) => (
          <details key={i}>
            <summary>{f.q}</summary>
            {f.a}
          </details>
        ))}
        {info.length > 0 && (
          <>
            <h2>品类小知识</h2>
            {info.map((x) => (
              <button
                className="knowledge30"
                disabled={preview?.recording}
                key={x.q}
                onClick={() => consult(x.q)}
              >
                {x.q} ↗
              </button>
            ))}
          </>
        )}
        {portable && <p>资料以本页生成时为准，价格与库存请在购买前确认。</p>}
        <div className="colophon">巷里开张　/　OPC MARKET</div>
      </div>
      <div className="dock row">
        {(!portable ||
          location.protocol === "https:" ||
          location.protocol === "http:") && (
          <button
            disabled={preview?.recording}
            onClick={() => (preview ? preview.share() : open("share"))}
          >
            <ScanLine size={18} />
            {s.slug ? "扫码分享" : "发布并分享"}
          </button>
        )}
        <button
          disabled={preview?.recording}
          className="primary"
          onClick={() => consult("")}
        >
          <MessageCircle size={18} />
          问摊主
        </button>
      </div>
      {tab && (
        <Modal
          title={
            tab === "ask"
              ? channel
                ? "和" + s.owner + "聊聊"
                : "店铺资料"
              : "分享小店"
          }
          close={() => open("")}
        >
          {tab === "ask" ? (
            <OwnerChat
              s={s}
              initial={question}
              memory={memory}
              portable={portable}
            />
          ) : (
            <ExportToolbar shop={s as Shop} portable={portable} />
          )}
        </Modal>
      )}
    </div>
  );
}
export function ShopPage({ slug }: { slug: string }) {
  const [s, set] = useState<Shop>(),
    [error, fail] = useState("");
  useEffect(() => {
    async function refresh() {
      try {
        set(await api("/" + slug));
        fail("");
      } catch {
        fail("店铺暂不可用，请刷新重试。");
      }
    }
    refresh();
    const id = setInterval(refresh, 4000);
    return () => clearInterval(id);
  }, [slug]);
  return (
    <main className="standalone">
      {error || (!s ? "正在开门…" : <Storefront s={s} />)}
    </main>
  );
}
export function Brand() {
  return (
    <a className="brand row" href="/s/30">
      <i>
        <Store size={22} />
      </i>
      巷里开张
    </a>
  );
}
