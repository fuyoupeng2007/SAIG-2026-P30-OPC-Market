import { useState, useRef, useEffect } from "react";
import { Mic, Square, X } from "lucide-react";
export function Dictation({
  append,
  onRecording,
}: {
  append: (s: string) => void;
  onRecording: (v: boolean) => void;
}) {
  const [state, set] = useState(""),
    [msg, report] = useState(""),
    [level, volume] = useState(0),
    [secs, count] = useState(0);
  const active = useRef<AbortController | null>(null),
    finish = useRef(() => {}),
    latest = useRef(append);
  latest.current = append;
  function cancel() {
    active.current?.abort();
    active.current = null;
    set("");
    report("已取消本次口播。");
  }
  useEffect(() => {
    onRecording(!!state);
    return () => onRecording(false);
  }, [state, onRecording]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden && active.current) cancel();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && active.current) cancel();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("keydown", key);
    return () => {
      active.current?.abort();
      active.current = null;
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("keydown", key);
    };
  }, []);
  async function listen() {
    if (active.current) return;
    const ctl = new AbortController();
    active.current = ctl;
    const { signal } = ctl;
    let ctx: AudioContext | undefined, stream: MediaStream | undefined;
    function release() {
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.state !== "closed") void ctx.close();
    }
    signal.addEventListener("abort", release, { once: true });
    report("");
    set("授权中");
    count(0);
    volume(0);
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error(
          "请在本机 Chrome 打开 localhost:3004/s/30，允许使用麦克风。",
        );
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          noiseSuppression: true,
          echoCancellation: true,
          autoGainControl: true,
        },
      });
      if (signal.aborted) return;
      ctx = new AudioContext({ sampleRate: 16000 });
      await ctx.resume();
      await ctx.audioWorklet.addModule("/cafe-mic.js");
      if (signal.aborted) return;
      const node = new AudioWorkletNode(ctx, "cafe-input");
      const source = ctx.createMediaStreamSource(stream);
      const audio = await new Promise<Int16Array<ArrayBuffer>>(
        (resolve, reject) => {
          const pcm = new Int16Array(30 * 16000);
          let pos = 0,
            heard = 0,
            last = 0;
          const timer = setTimeout(done, 30500);
          function done() {
            clearTimeout(timer);
            node.port.onmessage = null;
            if (heard < 4) reject(Error("没有听清，请靠近麦克风再说一次。"));
            else resolve(pcm.slice(0, pos));
          }
          finish.current = done;
          signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              node.port.onmessage = null;
              reject(Error("取消"));
            },
            { once: true },
          );
          node.port.onmessage = (e) => {
            const block: Int16Array = e.data;
            const rms =
              Math.sqrt(block.reduce((a, x) => a + x * x, 0) / block.length) /
              32768;
            pcm.set(block, pos);
            pos += block.length;
            if (rms > 0.008) {
              heard++;
              last = pos;
            }
            if (pos % 3200 === 0) {
              count(Math.floor(pos / 16000));
              volume(Math.min(100, Math.round(rms * 1000)));
            }
            if (pos >= pcm.length || (heard >= 4 && pos - last >= 28800))
              done();
          };
          set("录音中");
          source.connect(node);
          node.connect(ctx!.destination);
        },
      );
      release();
      if (signal.aborted) return;
      set("正在听写");
      const reply = await fetch("/api/shop-voice", {
        method: "POST",
        headers: {
          "X-Shop-Voice": "30",
          "content-type": "application/octet-stream",
        },
        body: audio.buffer,
        signal,
      });
      if (!reply.ok)
        throw Error(
          reply.status === 429
            ? "另一段正在识别，请稍后再试。"
            : "本机听写服务不可用，请检查演示服务。",
        );
      const { text } = await reply.json();
      if (!text) throw Error("这段没有识别出文字，请再说一次。");
      if (signal.aborted) return;
      latest.current(text);
      report("已转成文字。请核对店名、摊位和单价，可继续补说。");
    } catch (e) {
      if (signal.aborted) return;
      const error = e as Error;
      report(
        error.name === "NotAllowedError"
          ? "请在浏览器地址栏允许麦克风，或用本机 Chrome 打开。"
          : error.name === "NotFoundError"
            ? "没有检测到麦克风，请检查输入设备。"
            : error.name === "NotReadableError"
              ? "麦克风暂不可用，请检查其他程序是否占用。"
              : error.message,
      );
    } finally {
      release();
      if (active.current === ctl) {
        active.current = null;
        set("");
      }
    }
  }
  return (
    <div className="dict30">
      <div className="row wrap">
        {state === "录音中" ? (
          <>
            <button className="stop30" onClick={() => finish.current()}>
              <Square size={14} />
              说完了
            </button>
            <meter min={0} max={100} value={level} aria-label="音量" />
            <span>{secs} / 30 秒</span>
          </>
        ) : (
          <button
            type="button"
            className="mic30"
            onClick={listen}
            disabled={!!state}
          >
            <Mic size={17} />
            {state || "本地语音输入"}
          </button>
        )}
        {state && (
          <button aria-label="取消录音" onClick={cancel}>
            <X size={16} />
            取消
          </button>
        )}
      </div>
      <small role="status">
        {state === "录音中" ? "正在听，停顿约 2 秒自动结束" : state || msg}
      </small>
    </div>
  );
}
