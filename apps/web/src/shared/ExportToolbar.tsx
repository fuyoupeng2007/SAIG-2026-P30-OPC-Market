import { useState, useEffect, useRef } from "react";
import { Download, Copy, Printer, Share2 } from "lucide-react";
import type { Shop } from "../../../api/src/modules/m30/model.ts";
import { audit } from "../../../api/src/core/compliance.ts";
import { poster, card, slogans, features } from "../modules/m30/poster";
type Invite = { until: number; ip: string; url: string };
export function webAddress(raw: string) {
  try {
    const u = new URL(raw.trim());
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      !u.hostname.includes(".") ||
      u.hostname.startsWith("[") ||
      /(^|\.)(localhost|local|internal|lan)$/.test(u.hostname) ||
      /^(?:127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(
        u.hostname,
      ) ||
      u.href.length > 512
    )
      return "";
    return u.href;
  } catch {
    return "";
  }
}
export function ExportToolbar({
  shop: s,
  portable = false,
}: {
  shop: Shop;
  portable?: boolean;
}) {
  const base = "/api/shops/" + s.slug,
    [mode, pick] = useState(
      portable ? (location.protocol === "https:" ? 2 : 1) : 0,
    ),
    [invite, setInvite] = useState<Invite | null>(null),
    [networks, list] = useState<{ ip: string; name: string }[]>([]),
    [ip, select] = useState(""),
    [addr, write] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false),
    [ready, done] = useState(false),
    [style, paint] = useState(
      Math.max(
        0,
        ["jiangfeng", "hongzhuan", "laojie", "hanbu", "muyu"].indexOf(s.slug),
      ) % 3,
    ),
    [first, choose] = useState(-1),
    [line, edit] = useState(
      (s.sample && slogans[s.slug]) || "来黎黄陂路逛逛，我在摊位等你。",
    );
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (portable) return;
    let live = true;
    fetch(base + "/invite")
      .then((r) => r.json())
      .then((n) => {
        if (!live) return;
        list(n.networks);
        select(n.invite?.ip || n.networks[0]?.ip || "");
        setInvite(n.invite);
        if (n.invite) pick(1);
      })
      .catch(() => say("同网分享服务未连接，可下载名片或店铺网页。"));
    return () => {
      live = false;
    };
  }, [base, portable]);
  useEffect(() => {
    if (!invite) return;
    const t = setTimeout(
      () => {
        setInvite(null);
        say("同网分享已到期，请重新开启。");
      },
      Math.max(0, invite.until - Date.now()),
    );
    return () => clearTimeout(t);
  }, [invite]);
  async function toggle(stop: boolean) {
    wait(true);
    say("");
    try {
      const r = await fetch(base + "/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Market-Share": "30" },
        body: JSON.stringify({ ip, stop }),
      });
      if (!r.ok) throw Error();
      setInvite((await r.json()).invite);
      say(
        stop
          ? "同网入口已关闭。"
          : "已开放本店只读网页。请用同网手机扫码确认。",
      );
    } catch {
      say("操作未成功，请检查所选网络与演示服务。");
    } finally {
      wait(false);
    }
  }
  const url = portable
    ? location.href
    : mode === 0
      ? ""
      : mode === 1
        ? invite?.url || ""
        : webAddress(addr);
  const target = mode === 0 ? card(s, first) : url;
  const valid = line.trim() && !audit(line).hits.length;
  const limit = invite
    ? new Date(invite.until).toLocaleString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "";
  const hint =
    mode === 0
      ? "扫码查看地址、时间和商品 · 文字名片"
      : mode === 1
        ? limit
          ? "有效至 " + limit + " · 请连接同一网络"
          : "需要与摊主连接同一网络"
        : "看商品与价格，随时问店铺助手";
  const key = JSON.stringify([s, first, style, line, mode, target, hint]);
  useEffect(() => {
    let live = true;
    done(false);
    if (!target || !valid) return;
    poster(s, first, line, mode, target, style, hint)
      .then((c) => {
        if (live && ref.current) {
          ref.current.getContext("2d")!.drawImage(c, 0, 0);
          done(true);
        }
      })
      .catch(() => {
        if (live) say("海报生成失败，请缩短网址后重试。");
      });
    return () => {
      live = false;
    };
  }, [key]);
  const promo = [
    s.name + (s.sample ? " · 虚拟样店" : ""),
    line,
    "武汉 · 黎黄陂路 " + s.stall + "　" + s.hours,
    features(s, first)
      .map((p) => p.name + " ¥" + p.price)
      .join("  /  ") || "今日商品已售罄",
    mode === 1 ? hint : "",
    url,
  ]
    .filter(Boolean)
    .join("\n");
  const [fallback, show] = useState("");
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      say("已复制。");
      show("");
    } catch {
      show(value);
      say("当前浏览器未允许复制，请选中下面的文字复制。");
    }
  }
  async function save(send = false) {
    if (!ready || !ref.current) return;
    const png = await new Promise<Blob | null>((resolve) =>
      ref.current!.toBlob(resolve, "image/png"),
    );
    if (!png) return;
    const file = new File([png], s.name + "-市集海报.png", {
      type: "image/png",
    });
    if (send && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ title: s.name, text: promo, files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(png);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    say(
      send
        ? "浏览器不支持直接分享，已下载图片，可发到微信。"
        : "海报已下载，可搭配推广文案转发。",
    );
  }
  return (
    <section className="exports share30">
      {!portable && (
        <nav className="tabs30">
          {["摊位名片", "同网扫码", "网上开店"].map((v, i) => (
            <button
              key={v}
              aria-pressed={mode === i}
              onClick={() => {
                pick(i);
                say("");
                show("");
              }}
            >
              {v}
            </button>
          ))}
        </nav>
      )}
      <div className="options30">
        {!portable && mode === 0 && (
          <p>
            直接发图或打印。二维码内是文字名片，无需联网。要扫码进店，请选「同网扫码」或「网上开店」。
          </p>
        )}
        {!portable && mode === 1 && (
          <>
            <p>
              {invite
                ? "同一网络扫码可打开本店并提问。电脑须保持运行，有效至 " +
                  limit +
                  "。"
                : "只开放这家店的只读页 2 小时。手机和电脑需连接同一 Wi-Fi，且网络允许设备互访。"}
            </p>
            <div className="row">
              {!invite && networks.length > 0 && (
                <select
                  aria-label="选择网络"
                  value={ip}
                  onChange={(e) => select(e.target.value)}
                >
                  {networks.map((n) => (
                    <option key={n.ip} value={n.ip}>
                      {n.name} · {n.ip}
                    </option>
                  ))}
                </select>
              )}
              {ip ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => toggle(!!invite)}
                >
                  {invite ? "关闭同网分享" : "开启同网分享"}
                </button>
              ) : (
                <p>未检测到可用网络，请先连接 Wi-Fi。</p>
              )}
            </div>
          </>
        )}
        {!portable && mode === 2 && (
          <>
            <p>
              独立网页仅支持离线查资料。要和店主 AI 聊天，请用本机或同网链接。①
              下载网页。② 把 index.html 上传到你的网站目录。③
              在手机上确认可打开，再粘贴完整网址生成海报。改价后请重新上传。
            </p>
            <a
              href={base + "/website"}
              download="index.html"
              className="primary"
            >
              <Download size={16} />
              下载店铺网页
            </a>
            <input
              type="url"
              value={addr}
              placeholder="https://你的域名/店铺目录/"
              aria-label="已上线店铺网址"
              onChange={(e) => {
                write(e.target.value);
                show("");
                say("");
              }}
            />
            <p>
              {addr
                ? url
                  ? "二维码按所填地址生成，请核对链接后再发图。"
                  : "请填可公开访问的 HTTPS 店铺网址。"
                : "尚未发布到公网。网页下载后也可直接用浏览器打开。"}
            </p>
          </>
        )}
        {url && (
          <div className="url30">
            <a href={url} target="_blank" rel="noreferrer">
              {url}
            </a>
            <button onClick={() => copy(url)}>复制链接</button>
          </div>
        )}
        {!portable && (
          <>
            <label>
              海报短句
              <input
                maxLength={26}
                value={line}
                onChange={(e) => {
                  edit(e.target.value);
                  show("");
                }}
              />
            </label>
            {!valid && (
              <p role="alert">请填写平实的短句，避免夸大或留私人联系方式。</p>
            )}
            <div className="row">
              <select
                aria-label="海报配色"
                value={style}
                onChange={(e) => paint(+e.target.value)}
              >
                {["松石绿", "红砖色", "靛青蓝"].map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
              </select>
              <select
                aria-label="海报主推商品"
                value={first}
                onChange={(e) => choose(+e.target.value)}
              >
                <option value={-1}>主推 · 按在售顺序</option>
                {s.products.map(
                  (p, i) =>
                    !p.sold && (
                      <option value={i} key={i}>
                        {p.name}
                      </option>
                    ),
                )}
              </select>
            </div>
          </>
        )}
        {note && <p role="status">{note}</p>}
        {fallback && (
          <textarea
            readOnly
            aria-label="可复制内容"
            value={fallback}
            onFocus={(e) => e.target.select()}
          />
        )}
        <div className="row wrap">
          {target && (
            <>
              <button
                disabled={!ready}
                className="primary"
                onClick={() => save()}
              >
                <Download size={15} />
                PNG 海报
              </button>
              <button disabled={!ready} onClick={() => save(true)}>
                <Share2 size={15} />
                分享图片
              </button>
              <button disabled={!ready} onClick={() => copy(promo)}>
                <Copy size={15} />
                复制文案
              </button>
              <button disabled={!ready} onClick={() => window.print()}>
                <Printer size={15} />
                打印 / PDF
              </button>
            </>
          )}
          {!portable && (
            <a href={base + "/html"} download>
              离线 HTML
            </a>
          )}
        </div>
        {!portable && invite && mode !== 1 && (
          <button onClick={() => pick(1)}>同网分享已开启 · 管理</button>
        )}
      </div>
      <canvas
        aria-label="店铺推广海报"
        hidden={!ready}
        ref={ref}
        width="1080"
        height="1500"
      />
      {!target && (
        <div className="empty30">
          选好分享地址后，
          <br />
          这里会显示带进店二维码的海报。
        </div>
      )}
    </section>
  );
}
