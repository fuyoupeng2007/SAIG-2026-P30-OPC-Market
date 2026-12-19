import type { Ledger } from "../../../api/src/modules/m30/model.ts";
import { useState, useRef, useEffect } from "react";
import { Dictation } from "../modules/m30/Dictation";
import { ArrowUp, Check, RotateCcw, Square } from "lucide-react";
export type Turn = {
  question: string;
  text: string;
  source: string;
  engine?: string;
  index?: number;
  url?: string;
};
type Reply = Omit<Turn, "question">;
async function talk(
  url: string,
  question: string,
  history: Turn[],
  signal: AbortSignal,
  step: (s: string) => void,
  draft?: Ledger,
): Promise<Reply> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shop-Chat": "30" },
    body: JSON.stringify({
      question,
      draft,
      history: history
        .slice(-6)
        .map(({ question, text, index }) => ({ question, text, index })),
    }),
    signal,
  });
  if (!res.ok && draft) {
    const detail = await res.json().catch(() => null);
    throw Error(detail?.error || "试聊服务暂不可用，请稍后再试。");
  }
  if (!res.ok || !res.body)
    throw Error("会话暂时不可用，请检查店铺连接或重新扫码。");
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = (pending + value).split("\n");
    pending = lines.pop() || "";
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.error) throw Error(event.error);
      if (event.step) step(event.step);
      if (event.reply) return event.reply;
    }
  }
  throw Error("没有收到完整答复。");
}
export function ChatStream({
  owner,
  shopName,
  initial,
  channel,
  offline,
  memory,
  voice,
  draft,
}: {
  owner: string;
  shopName: string;
  initial: string;
  channel: string;
  offline: (q: string, index?: number) => Reply;
  memory: { current: Turn[] };
  voice: boolean;
  draft?: Ledger;
}) {
  const [history, set] = useState<Turn[]>(memory.current),
    [query, type] = useState(""),
    [pending, waiting] = useState(""),
    [msg, status] = useState(""),
    [mic, record] = useState(false),
    [error, fail] = useState("");
  const input = useRef<HTMLInputElement>(null),
    end = useRef<HTMLDivElement>(null),
    active = useRef<AbortController | null>(null);
  useEffect(() => {
    const id = setTimeout(() => {
      if (initial) void send(initial);
      else input.current?.focus();
    }, 0);
    return () => {
      clearTimeout(id);
      active.current?.abort();
      active.current = null;
    };
  }, []);
  useEffect(
    () => void end.current?.scrollIntoView({ block: "nearest" }),
    [history, pending, msg, error],
  );
  async function send(raw: string) {
    const q = raw.trim();
    if (!q || active.current || mic) return;
    const task = new AbortController();
    active.current = task;
    type("");
    fail("");
    waiting(q);
    status("正在查看本店资料…");
    const timer = setTimeout(() => task.abort(), 50000);
    try {
      const result = channel
        ? await talk(channel, q, history, task.signal, status, draft)
        : offline(q, history.at(-1)?.index);
      if (!task.signal.aborted) {
        const next = [...history, { ...result, question: q }].slice(-40);
        memory.current = next;
        set(next);
      }
    } catch (err) {
      if (active.current === task) {
        type(q);
        fail(
          task.signal.aborted
            ? "已停止，可以修改后重发。"
            : err instanceof Error
              ? err.message
              : "请稍后重试。",
        );
      }
    } finally {
      clearTimeout(timer);
      if (active.current === task) {
        active.current = null;
        waiting("");
        status("");
        input.current?.focus();
      }
    }
  }
  return (
    <section className="dialogue30">
      <div className="row between who30">
        <span>
          {draft
            ? "草稿试聊 · 本机 AI 分身"
            : channel
              ? "本机 AI 分身 · 非真人"
              : "离线查资料 · 未连接 AI"}
        </span>
        <button
          disabled={!!pending || !history.length}
          onClick={() => {
            memory.current = [];
            set([]);
            fail("");
            input.current?.focus();
          }}
        >
          <RotateCcw size={13} />
          重新聊
        </button>
      </div>
      <section className="thread" aria-live="polite" aria-label="与店铺的对话">
        <p>
          {channel
            ? "你好，我是" +
              shopName +
              "的" +
              owner +
              "（AI）。你今天想逛点什么？预算、送给谁、有什么顾虑，都可以直接跟我说。"
            : "这份独立网页可以查询商品和店铺规则。想和店主 AI 聊天，请打开本机店铺或有效的同网分享链接。"}
        </p>
        {history.map((h, i) => (
          <div key={i}>
            <div className="visitor">{h.question}</div>
            <p data-engine={h.engine || "offline"}>
              {h.text}
              <small>
                {h.url ? (
                  <a
                    className="ref30"
                    rel="noopener noreferrer"
                    target="_blank"
                    href={h.url}
                  >
                    {h.source} ↗
                  </a>
                ) : (
                  h.source
                )}
              </small>
            </p>
          </div>
        ))}
        {pending && (
          <>
            <div className="visitor">{pending}</div>
            <div role="status" className="thinking30">
              {msg}
            </div>
          </>
        )}
        {error && <div role="alert">{error}</div>}
        <div ref={end} />
      </section>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void send(query);
        }}
      >
        <input
          ref={input}
          aria-label="问摊主"
          autoComplete="off"
          maxLength={500}
          value={query}
          onChange={(e) => type(e.target.value)}
          placeholder={
            channel ? "直接跟" + owner + "聊聊…" : "问商品或店铺规则…"
          }
        />
        {pending ? (
          <button
            type="button"
            className="primary"
            aria-label="停止回答"
            onClick={() => active.current?.abort()}
          >
            <Square size={17} />
          </button>
        ) : (
          <button
            type="submit"
            className="primary"
            aria-label="发送"
            disabled={!query.trim() || mic}
          >
            <ArrowUp size={19} />
          </button>
        )}
      </form>
      <div className="row between hint30">
        {voice && !pending && (
          <Dictation
            onRecording={record}
            append={(v) => {
              type((q) => (q + v).slice(0, 500));
              input.current?.focus();
            }}
          />
        )}
        <span>仅供选购 · 不代下单</span>
      </div>
    </section>
  );
}
type Field = { title: string; hint: string };
export function GuidedInput({
  fields,
  lines,
  onEdit,
  onRecording,
}: {
  fields: Field[];
  lines: string[];
  onEdit: (lines: string[]) => void;
  onRecording: (v: boolean) => void;
}) {
  const [step, go] = useState(0);
  function change(value: string) {
    const out = lines.slice();
    out[step] = value;
    onEdit(out);
  }
  return (
    <>
      {fields.length > 1 && (
        <div className="steps row">
          {fields.map((f, i) => (
            <button
              key={i}
              className={step === i ? "on" : ""}
              onClick={() => go(i)}
            >
              <b>{lines[i]?.trim() ? <Check size={14} /> : i + 1}</b>
              {f.title}
            </button>
          ))}
        </div>
      )}
      <div className="editor">
        <textarea
          aria-label={fields[step].title}
          rows={fields.length > 1 ? 4 : 5}
          value={lines[step]}
          placeholder={fields[step].hint}
          onChange={(e) => change(e.target.value)}
          maxLength={3000}
        />
        <div className="row between">
          <Dictation
            onRecording={onRecording}
            key={step}
            append={(v) =>
              change([lines[step].trim(), v].filter(Boolean).join("，"))
            }
          />
          {step < fields.length - 1 ? (
            <button className="next" onClick={() => go(step + 1)}>
              下一句 →
            </button>
          ) : (
            <span>{lines[step].length} 字</span>
          )}
        </div>
      </div>
    </>
  );
}
