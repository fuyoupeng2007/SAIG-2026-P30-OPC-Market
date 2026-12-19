import { useEffect, useState } from "react";
import {
  Sun,
  Moon,
  BookOpen,
  X,
  Database,
  Sparkles,
  CheckCircle2,
  ArrowUpRight,
  ShieldCheck,
  Accessibility,
  RefreshCw,
} from "lucide-react";

export type Theme = "light" | "dark";

export const PROJECT_ITEMS = [
  {
    id: "33",
    title: "Mark印时间胶囊",
    subtitle: "写给十年后的自己 · 离线封存与启封（P1）",
    href: "/s/33",
    priority: "P1",
    dbTable: "time_capsules",
    steps: [
      "打开 #33 写信页，按引导回答或直接撰写寄语，生成十年后明信片封面。",
      "设定口令与启封日期后封存，支持本机信箱、离线 HTML 与 NFC 演示。",
      "回到工作台 SQLite 面板查看 time_capsules 与审计日志（绝不存明文口令）。",
    ],
  },
  {
    id: "30",
    title: "OPC 市集小店",
    subtitle: "黎黄陂路摊主一句话开店与智能导购（P1）",
    href: "/s/30",
    priority: "P1",
    dbTable: "opc_shops",
    steps: [
      "点击示例摊主或语音/文字输入三句话，体验夸大词合规实时拦截。",
      "发布后进入独立店铺页，试聊店主 AI、导出二维码与离线单页。",
      "在工作台 opc_shops 表格中核查 SQLite 持久化记录并进行增删改查。",
    ],
  },
  {
    id: "31",
    title: "企业 AI 转型诊断",
    subtitle: "8 步访谈生成三套落地详案与报价核对（P1）",
    href: "/s/31",
    priority: "P1",
    dbTable: "ai_diagnoses",
    steps: [
      "选择虚构企业范例（如青屿精工）或输入企业规模、痛点与预算。",
      "查看三套结构化方案、首周步骤与报价清单，支持纯文本导出。",
      "在工作台 ai_diagnoses 中新增、修订诊断状态与就绪度评分。",
    ],
  },
  {
    id: "32",
    title: "巴公房子住客助手",
    subtitle: "中英文双语导览与前台协同（无隐私落盘）",
    href: "/s/32",
    priority: "P2",
    dbTable: null,
    steps: [
      "切换中/英文语言，体验街区路线规划、建筑故事讲解与住宿问答。",
      "访问 /s/32/desk 查看模拟前台协同队列。",
      "红线提醒：严禁输入真实证件号、姓名或私密联系方式，后台不落盘证件隐私。",
    ],
  },
  {
    id: "34",
    title: "助残机器人咖啡厅",
    subtitle: "残疾人同胞远程上岗排班 · 读屏/大字/语音支持",
    href: "/s/34",
    priority: "P2",
    dbTable: "cafe_shifts",
    steps: [
      "在页面顶部开启「大字模式」或体验读屏播报与键盘快捷操作。",
      "试听口述排班、模拟打卡/暂停/封账与空位补班（不使用真实员工信息）。",
      "在工作台 cafe_shifts 表格中查看、新增与更新残疾人同胞排班记录。",
    ],
  },
] as const;

export function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem("spu_theme");
    if (saved === "dark" || saved === "light") return saved;
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
    // 忽略受限存储环境
  }
  return "light";
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#111618" : "#FAF6F0");
  }
  try {
    localStorage.setItem("spu_theme", theme);
  } catch {
    // 忽略受限存储环境
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
    return readStoredTheme();
  });

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggle = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  return { theme, setTheme, toggle };
}

export function DemoGuideModal({
  open,
  onClose,
  activeId,
  onSeeded,
}: {
  open: boolean;
  onClose: () => void;
  activeId: string;
  onSeeded?: (message: string) => void;
}) {
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function seedDemoData() {
    setSeeding(true);
    setSeedMsg("");
    try {
      const res = await fetch("/api/db/seed", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const total = Object.values(data.overview?.tables || {}).reduce(
        (acc: number, t: any) => acc + (Number(t?.total) || 0),
        0,
      );
      const msg = `已幂等补全 SQLite 演示数据，当前 4 张主表共 ${total} 条记录。`;
      setSeedMsg(msg);
      window.dispatchEvent(new CustomEvent("spu-db-updated"));
      onSeeded?.(msg);
    } catch (e) {
      setSeedMsg(
        `连接本地 API 失败（${e instanceof Error ? e.message : "请确认后端 8004 端口已启动"}）`,
      );
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div
      className="spu-guide-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spu-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="spu-guide-panel">
        <div className="spu-guide-head">
          <div>
            <span className="spu-guide-kicker">SAIG / T06 WINDOW 04</span>
            <h2 id="spu-guide-title">演示指南与快速开始</h2>
          </div>
          <button
            type="button"
            className="spu-icon-btn"
            onClick={onClose}
            aria-label="关闭演示指南"
          >
            <X size={18} />
          </button>
        </div>

        <p className="spu-guide-lead">
          本工作台聚合 T06 赛题 <b>#30–#34</b> 五个社区与商业智能体（其中{" "}
          <b>#30、#31、#33</b> 为第一优先级）。所有业务持久化均通过 Node
          内置 <code>node:sqlite</code> 写入本地 <code>data/spu_agents.db</code>
          （WAL 模式 + 外键约束），零付费 API 调用。
        </p>

        <div className="spu-guide-seedbox">
          <div className="spu-guide-seedinfo">
            <Database size={18} />
            <div>
              <b>一键载入 / 补全演示数据</b>
              <small>幂等补齐缺失的示例记录，不会覆盖您手动新增的数据。</small>
            </div>
          </div>
          <button
            type="button"
            className="spu-primary-btn"
            onClick={seedDemoData}
            disabled={seeding}
          >
            <RefreshCw size={15} className={seeding ? "spu-spin" : ""} />
            {seeding ? "正在载入…" : "载入演示数据"}
          </button>
          {seedMsg && (
            <p className="spu-guide-feedback" role="status">
              <CheckCircle2 size={15} /> {seedMsg}
            </p>
          )}
        </div>

        <div className="spu-guide-list">
          {PROJECT_ITEMS.map((item) => {
            const isCurrent = activeId === item.id;
            return (
              <section
                key={item.id}
                className={`spu-guide-card${isCurrent ? " is-current" : ""}${item.priority === "P1" ? " is-p1" : ""}`}
              >
                <div className="spu-guide-card-head">
                  <div className="spu-guide-card-title">
                    <span className="spu-badge-num">#{item.id}</span>
                    <b>{item.title}</b>
                    {item.priority === "P1" && (
                      <span className="spu-badge-p1">
                        <Sparkles size={12} /> 第一优先级
                      </span>
                    )}
                    {isCurrent && (
                      <span className="spu-badge-cur">当前页面</span>
                    )}
                  </div>
                  <a href={item.href} className="spu-guide-link">
                    进入体验 <ArrowUpRight size={14} />
                  </a>
                </div>
                <p className="spu-guide-sub">
                  {item.subtitle}
                  {item.dbTable ? (
                    <>
                      {" "}
                      · 数据表：<code>{item.dbTable}</code>
                    </>
                  ) : (
                    " · 隐私红线：不落盘证件信息"
                  )}
                </p>
                <ol>
                  {item.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>

        <div className="spu-guide-notes">
          <span>
            <ShieldCheck size={15} /> #30 不夸大 · #31 不承诺收益数字 · #32 不收证件隐私 · #33 本人确认后才保存。
          </span>
          <span>
            <Accessibility size={15} /> #34 不使用真实员工信息，统一称“残疾人同胞”，支持读屏、大字、语音操作。
          </span>
        </div>
      </div>
    </div>
  );
}

export function GlobalChrome({ route }: { route: string }) {
  const { theme, toggle } = useTheme();
  const [guideOpen, setGuideOpen] = useState(false);

  const matched = route.match(/^\/s\/(30|31|32|33|34)(?:\/|$)/);
  const activeId = matched ? matched[1] : "hub";

  return (
    <>
      <nav
        className="spu-chrome"
        aria-label="全局导航与显示设置"
      >
        <div className="spu-chrome-inner">
          <a href="/" className="spu-chrome-home">
            <span className="spu-chrome-dot" aria-hidden="true" />
            <strong>SPU-Agents</strong>
            <span className="spu-chrome-hide-sm">Window 04</span>
          </a>

          <div className="spu-chrome-links" role="group" aria-label="赛题快捷切换">
            {PROJECT_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className={`spu-chrome-pill${activeId === item.id ? " is-active" : ""}${item.priority === "P1" ? " is-p1" : ""}`}
                title={`${item.title} — ${item.subtitle}`}
              >
                #{item.id}
                {item.priority === "P1" && <em className="spu-p1-mark">P1</em>}
              </a>
            ))}
            <a
              href="/#db-workbench"
              className="spu-chrome-pill spu-chrome-db-pill"
              title="查看 SQLite 数据库与演示增删改查"
            >
              <Database size={13} />
              <span className="spu-chrome-hide-xs">数据台</span>
            </a>
          </div>

          <div className="spu-chrome-actions">
            <button
              type="button"
              className="spu-chrome-btn"
              onClick={() => setGuideOpen(true)}
              aria-label="打开演示指南与快速开始"
            >
              <BookOpen size={15} />
              <span className="spu-chrome-hide-xs">演示指南</span>
            </button>
            <button
              type="button"
              className="spu-chrome-btn spu-theme-toggle"
              onClick={toggle}
              aria-pressed={theme === "dark"}
              aria-label={theme === "dark" ? "切换为浅色模式" : "切换为深色模式"}
              title={theme === "dark" ? "切换为浅色模式" : "切换为深色模式"}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              <span className="spu-chrome-hide-xs">
                {theme === "dark" ? "浅色" : "深色"}
              </span>
            </button>
          </div>
        </div>
      </nav>

      <DemoGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        activeId={activeId}
      />
    </>
  );
}
