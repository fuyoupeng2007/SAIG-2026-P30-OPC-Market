import { useCallback, useEffect, useState } from "react";
import {
  Database,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Check,
  X,
  History,
  Sparkles,
  AlertCircle,
} from "lucide-react";

type TabKey = "time_capsules" | "opc_shops" | "ai_diagnoses" | "cafe_shifts";

type Overview = {
  engine: string;
  database: string;
  journalMode: string;
  foreignKeys: boolean;
  privacyNote: string;
  tables: Record<
    TabKey,
    {
      label: string;
      priority: string;
      total: number;
      samples: number;
      lastUpdated: string | null;
      auditLogs?: number;
    }
  >;
};

type Capsule = {
  id: string;
  title: string;
  recipientAlias: string;
  summary: string;
  openDate: string;
  coverTheme: string;
  sealState: "draft" | "sealed" | "opened";
  deliveryChannel: "local" | "nfc" | "offline-html";
  wordCount: number;
  hasNfc: boolean;
  sample: boolean;
  logCount?: number;
};

type CapsuleLog = {
  id: number;
  action: string;
  detail: string;
  createdAt: string;
};

type ShopRow = {
  slug: string;
  name: string;
  owner: string;
  stall: string;
  hours: string;
  custom: string;
  shipping: string;
  returns: string;
  products: { name: string; price: number; desc: string; sold: boolean }[];
  faq: { q: string; a: string }[];
  sample: boolean;
};

type Diagnosis = {
  id: string;
  companyName: string;
  industry: string;
  teamSize: number;
  painPoint: string;
  budgetYuan: number;
  offlineOnly: boolean;
  recommendedPlan: string;
  readinessScore: number;
  status: "diagnosed" | "reviewing" | "approved";
  sample: boolean;
};

type Shift = {
  id: string;
  staffCode: string;
  dayLabel: string;
  slotLabel: string;
  roleType: string;
  status: "scheduled" | "checked_in" | "paused" | "completed" | "vacant";
  minutesWorked: number;
  accessibilityNote: string;
  sample: boolean;
};

const TAB_META: { key: TabKey; label: string; badge: string }[] = [
  { key: "time_capsules", label: "#33 时间胶囊", badge: "P1" },
  { key: "opc_shops", label: "#30 OPC 小店", badge: "P1" },
  { key: "ai_diagnoses", label: "#31 AI 诊断", badge: "P1" },
  { key: "cafe_shifts", label: "#34 咖啡厅排班", badge: "P2" },
];

const SEAL_LABEL: Record<Capsule["sealState"], string> = {
  draft: "草稿",
  sealed: "已封存",
  opened: "已启封",
};

const DIAG_LABEL: Record<Diagnosis["status"], string> = {
  diagnosed: "初诊完成",
  reviewing: "复核中",
  approved: "已确认",
};

const SHIFT_LABEL: Record<Shift["status"], string> = {
  scheduled: "待上岗",
  checked_in: "计时中",
  paused: "已暂停",
  completed: "已完成",
  vacant: "空位",
};

export function DbWorkbench() {
  const [tab, setTab] = useState<TabKey>("time_capsules");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [logsFor, setLogsFor] = useState<{ title: string; logs: CapsuleLog[] } | null>(null);

  // 编辑态
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // #33 表单
  const [capForm, setCapForm] = useState({
    title: "",
    recipientAlias: "十年后的自己",
    summary: "",
    openDate: "2036-12-31",
    coverTheme: "beacon",
    sealState: "sealed" as Capsule["sealState"],
    deliveryChannel: "local" as Capsule["deliveryChannel"],
  });

  // #30 表单
  const [shopForm, setShopForm] = useState({
    name: "",
    owner: "",
    stall: "D-06",
    hours: "周末 13:00–19:00",
    productName: "手绘帆布袋",
    productPrice: "48",
    productDesc: "厚棉布 · 市集限量",
  });

  // #31 表单
  const [diagForm, setDiagForm] = useState({
    companyName: "",
    industry: "",
    teamSize: "20",
    painPoint: "",
    budgetYuan: "15000",
    offlineOnly: false,
    recommendedPlan: "先梳理单点高频流程与人工复核节点，再做离线小样验收。",
    readinessScore: "72",
    status: "diagnosed" as Diagnosis["status"],
  });

  // #34 表单
  const [shiftForm, setShiftForm] = useState({
    staffCode: "伙伴 19",
    dayLabel: "周日",
    slotLabel: "11:00–13:00",
    roleType: "远程出品",
    status: "scheduled" as Shift["status"],
    minutesWorked: "0",
    accessibilityNote: "大字模式 · 语音提示",
  });

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, c, s, d, sh] = await Promise.all([
        fetch("/api/db/overview").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`overview ${r.status}`)))),
        fetch("/api/db/time-capsules").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`capsules ${r.status}`)))),
        fetch("/api/db/opc-shops").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`shops ${r.status}`)))),
        fetch("/api/db/ai-diagnoses").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`diagnoses ${r.status}`)))),
        fetch("/api/db/cafe-shifts").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`shifts ${r.status}`)))),
      ]);
      setOverview(ov);
      setCapsules(c);
      setShops(s);
      setDiagnoses(d);
      setShifts(sh);
    } catch (e) {
      setError(`读取 SQLite 数据失败：${e instanceof Error ? e.message : "请确认后端服务已启动"}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const handler = () => loadAll();
    window.addEventListener("spu-db-updated", handler);
    return () => window.removeEventListener("spu-db-updated", handler);
  }, [loadAll]);

  const resetForm = () => {
    setEditingId(null);
    setFormOpen(false);
  };

  async function seedNow() {
    setError("");
    try {
      const res = await fetch("/api/db/seed", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await loadAll();
      flash("已幂等补全 4 张表的演示数据。");
    } catch (e) {
      setError(`载入失败：${e instanceof Error ? e.message : "未知错误"}`);
    }
  }

  async function apiMutate(url: string, method: string, body?: unknown) {
    setError("");
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const msg = data.error || `请求失败 (${res.status})`;
      setError(data.hits?.length ? `${msg}：${data.hits.join("、")}` : msg);
      return null;
    }
    return res.status === 204 ? true : res.json();
  }

  // ---- #33 CRUD ----
  async function submitCapsule(e: React.FormEvent) {
    e.preventDefault();
    const ok = editingId
      ? await apiMutate(`/api/db/time-capsules/${editingId}`, "PUT", capForm)
      : await apiMutate("/api/db/time-capsules", "POST", capForm);
    if (!ok) return;
    flash(editingId ? "已更新 #33 时间胶囊记录。" : "已新增 #33 时间胶囊到 SQLite。");
    resetForm();
    loadAll();
  }

  function startEditCapsule(c: Capsule) {
    setEditingId(c.id);
    setCapForm({
      title: c.title,
      recipientAlias: c.recipientAlias,
      summary: c.summary,
      openDate: c.openDate,
      coverTheme: c.coverTheme,
      sealState: c.sealState,
      deliveryChannel: c.deliveryChannel,
    });
    setFormOpen(true);
  }

  async function viewLogs(c: Capsule) {
    const res = await fetch(`/api/db/time-capsules/${c.id}/logs`);
    if (res.ok) {
      setLogsFor({ title: c.title, logs: await res.json() });
    }
  }

  // ---- #30 CRUD ----
  async function submitShop(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(shopForm.productPrice);
    const payload = {
      name: shopForm.name,
      owner: shopForm.owner,
      stall: shopForm.stall,
      hours: shopForm.hours,
      custom: "支持到摊沟通定制，确认后制作",
      shipping: "支持到摊自提与邮寄",
      returns: "质量问题 7 天内可换",
      products: [
        {
          name: shopForm.productName || "精选小物",
          price: Number.isFinite(price) && price > 0 ? price : 39,
          desc: shopForm.productDesc || "手工限量",
          sold: false,
        },
      ],
      faq: [{ q: "可以现场看实物吗", a: "可以，欢迎出摊时间到摊挑选。" }],
    };
    const ok = editingId
      ? await apiMutate(`/api/db/opc-shops/${editingId}`, "PUT", payload)
      : await apiMutate("/api/db/opc-shops", "POST", payload);
    if (!ok) return;
    flash(editingId ? "已更新 #30 店铺记录。" : "已新增 #30 店铺到 SQLite。");
    resetForm();
    loadAll();
  }

  function startEditShop(s: ShopRow) {
    setEditingId(s.slug);
    const first = s.products[0];
    setShopForm({
      name: s.name,
      owner: s.owner,
      stall: s.stall,
      hours: s.hours,
      productName: first?.name || "精选小物",
      productPrice: String(first?.price || 39),
      productDesc: first?.desc || "",
    });
    setFormOpen(true);
  }

  // ---- #31 CRUD ----
  async function submitDiag(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ...diagForm,
      teamSize: Number(diagForm.teamSize) || 10,
      budgetYuan: Number(diagForm.budgetYuan) || 0,
      readinessScore: Number(diagForm.readinessScore) || 65,
    };
    const ok = editingId
      ? await apiMutate(`/api/db/ai-diagnoses/${editingId}`, "PUT", payload)
      : await apiMutate("/api/db/ai-diagnoses", "POST", payload);
    if (!ok) return;
    flash(editingId ? "已更新 #31 诊断记录。" : "已新增 #31 诊断到 SQLite。");
    resetForm();
    loadAll();
  }

  function startEditDiag(d: Diagnosis) {
    setEditingId(d.id);
    setDiagForm({
      companyName: d.companyName,
      industry: d.industry,
      teamSize: String(d.teamSize),
      painPoint: d.painPoint,
      budgetYuan: String(d.budgetYuan),
      offlineOnly: d.offlineOnly,
      recommendedPlan: d.recommendedPlan,
      readinessScore: String(d.readinessScore),
      status: d.status,
    });
    setFormOpen(true);
  }

  // ---- #34 CRUD ----
  async function submitShift(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      ...shiftForm,
      minutesWorked: Number(shiftForm.minutesWorked) || 0,
    };
    const ok = editingId
      ? await apiMutate(`/api/db/cafe-shifts/${editingId}`, "PUT", payload)
      : await apiMutate("/api/db/cafe-shifts", "POST", payload);
    if (!ok) return;
    flash(editingId ? "已更新 #34 排班记录。" : "已新增 #34 排班到 SQLite。");
    resetForm();
    loadAll();
  }

  function startEditShift(sh: Shift) {
    setEditingId(sh.id);
    setShiftForm({
      staffCode: sh.staffCode,
      dayLabel: sh.dayLabel,
      slotLabel: sh.slotLabel,
      roleType: sh.roleType,
      status: sh.status,
      minutesWorked: String(sh.minutesWorked),
      accessibilityNote: sh.accessibilityNote,
    });
    setFormOpen(true);
  }

  const openCreateForm = () => {
    setEditingId(null);
    setError("");
    setCapForm({
      title: "",
      recipientAlias: "十年后的自己",
      summary: "",
      openDate: "2036-12-31",
      coverTheme: "beacon",
      sealState: "sealed",
      deliveryChannel: "local",
    });
    setShopForm({
      name: "",
      owner: "",
      stall: "D-06",
      hours: "周末 13:00–19:00",
      productName: "手绘帆布袋",
      productPrice: "48",
      productDesc: "厚棉布 · 市集限量",
    });
    setDiagForm({
      companyName: "",
      industry: "",
      teamSize: "20",
      painPoint: "",
      budgetYuan: "15000",
      offlineOnly: false,
      recommendedPlan: "先梳理单点高频流程与人工复核节点，再做离线小样验收。",
      readinessScore: "72",
      status: "diagnosed",
    });
    setShiftForm({
      staffCode: "伙伴 19",
      dayLabel: "周日",
      slotLabel: "11:00–13:00",
      roleType: "远程出品",
      status: "scheduled",
      minutesWorked: "0",
      accessibilityNote: "大字模式 · 语音提示",
    });
    setFormOpen(true);
  };

  return (
    <section id="db-workbench" className="spu-db-section" aria-label="SQLite 持久化数据工作台">
      <div className="spu-db-head">
        <div>
          <span className="spu-db-kicker">
            <Database size={14} /> REAL PERSISTENCE · SQLITE
          </span>
          <h2>持久化数据工作台</h2>
          <p className="spu-db-desc">
            {overview ? (
              <>
                引擎 <code>{overview.engine}</code> · 文件{" "}
                <code>{overview.database}</code> · 模式{" "}
                <b>{overview.journalMode}</b> · 外键{" "}
                <b>{overview.foreignKeys ? "ON" : "OFF"}</b>
              </>
            ) : (
              "正在连接本地 SQLite 数据库…"
            )}
          </p>
        </div>
        <div className="spu-db-head-actions">
          <button type="button" className="spu-sec-btn" onClick={loadAll} disabled={loading}>
            <RefreshCw size={14} className={loading ? "spu-spin" : ""} /> 刷新
          </button>
          <button type="button" className="spu-sec-btn" onClick={seedNow}>
            <Sparkles size={14} /> 补全演示数据
          </button>
          <button type="button" className="spu-primary-btn" onClick={openCreateForm}>
            <Plus size={15} /> 新增记录
          </button>
        </div>
      </div>

      {overview && (
        <div className="spu-db-metrics">
          {TAB_META.map((m) => {
            const stat = overview.tables[m.key];
            return (
              <button
                key={m.key}
                type="button"
                className={`spu-db-metric${tab === m.key ? " is-active" : ""}`}
                onClick={() => {
                  setTab(m.key);
                  resetForm();
                }}
              >
                <div className="spu-db-metric-top">
                  <span>{m.label}</span>
                  <em className={m.badge === "P1" ? "is-p1" : ""}>{m.badge}</em>
                </div>
                <strong>{stat?.total ?? 0}</strong>
                <small>
                  表 <code>{m.key}</code>
                  {stat?.auditLogs !== undefined ? ` · 审计 ${stat.auditLogs}` : ` · 示例 ${stat?.samples ?? 0}`}
                </small>
              </button>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="spu-db-toast" role="status">
          <Check size={15} /> {toast}
        </div>
      )}
      {error && (
        <div className="spu-db-error" role="alert">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <div className="spu-db-tabs" role="tablist" aria-label="数据表切换">
        {TAB_META.map((m) => (
          <button
            key={m.key}
            role="tab"
            type="button"
            aria-selected={tab === m.key}
            className={`spu-db-tab${tab === m.key ? " is-active" : ""}`}
            onClick={() => {
              setTab(m.key);
              resetForm();
            }}
          >
            {m.label}
            {m.badge === "P1" && <span className="spu-p1-mark">P1</span>}
          </button>
        ))}
      </div>

      {/* 新增/编辑表单 */}
      {formOpen && (
        <form
          className="spu-db-form"
          onSubmit={
            tab === "time_capsules"
              ? submitCapsule
              : tab === "opc_shops"
                ? submitShop
                : tab === "ai_diagnoses"
                  ? submitDiag
                  : submitShift
          }
        >
          <div className="spu-db-form-head">
            <h3>
              {editingId ? "编辑记录" : "新增演示记录"} ·{" "}
              {TAB_META.find((t) => t.key === tab)?.label}
            </h3>
            <button type="button" className="spu-icon-btn" onClick={resetForm} aria-label="取消表单">
              <X size={16} />
            </button>
          </div>

          {tab === "time_capsules" && (
            <div className="spu-form-grid">
              <label>
                胶囊标题 *
                <input
                  required
                  value={capForm.title}
                  onChange={(e) => setCapForm({ ...capForm, title: e.target.value })}
                  placeholder="如：写给 2036 年秋天的自己"
                />
              </label>
              <label>
                收信代号
                <input
                  value={capForm.recipientAlias}
                  onChange={(e) => setCapForm({ ...capForm, recipientAlias: e.target.value })}
                />
              </label>
              <label>
                启封日期 *
                <input
                  type="date"
                  required
                  value={capForm.openDate}
                  onChange={(e) => setCapForm({ ...capForm, openDate: e.target.value })}
                />
              </label>
              <label>
                封存状态
                <select
                  value={capForm.sealState}
                  onChange={(e) =>
                    setCapForm({ ...capForm, sealState: e.target.value as Capsule["sealState"] })
                  }
                >
                  <option value="draft">草稿</option>
                  <option value="sealed">已封存</option>
                  <option value="opened">已启封</option>
                </select>
              </label>
              <label>
                交付方式
                <select
                  value={capForm.deliveryChannel}
                  onChange={(e) =>
                    setCapForm({
                      ...capForm,
                      deliveryChannel: e.target.value as Capsule["deliveryChannel"],
                    })
                  }
                >
                  <option value="local">本机信箱</option>
                  <option value="nfc">NFC 明信片</option>
                  <option value="offline-html">离线 HTML</option>
                </select>
              </label>
              <label className="is-full">
                脱敏寄语摘要 *（不存明文口令或证件号）
                <textarea
                  required
                  rows={2}
                  value={capForm.summary}
                  onChange={(e) => setCapForm({ ...capForm, summary: e.target.value })}
                  placeholder="写下一句留给未来的公开摘要…"
                />
              </label>
            </div>
          )}

          {tab === "opc_shops" && (
            <div className="spu-form-grid">
              <label>
                店名 *
                <input
                  required
                  value={shopForm.name}
                  onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                  placeholder="如：江堤陶艺小铺"
                />
              </label>
              <label>
                主理人昵称 *
                <input
                  required
                  value={shopForm.owner}
                  onChange={(e) => setShopForm({ ...shopForm, owner: e.target.value })}
                  placeholder="如：知夏"
                />
              </label>
              <label>
                摊位号 *（如 D-06）
                <input
                  required
                  value={shopForm.stall}
                  onChange={(e) => setShopForm({ ...shopForm, stall: e.target.value })}
                />
              </label>
              <label>
                出摊时间 *
                <input
                  required
                  value={shopForm.hours}
                  onChange={(e) => setShopForm({ ...shopForm, hours: e.target.value })}
                />
              </label>
              <label>
                主打商品 *
                <input
                  required
                  value={shopForm.productName}
                  onChange={(e) => setShopForm({ ...shopForm, productName: e.target.value })}
                />
              </label>
              <label>
                单价（元） *
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={shopForm.productPrice}
                  onChange={(e) => setShopForm({ ...shopForm, productPrice: e.target.value })}
                />
              </label>
              <label className="is-full">
                商品简述
                <input
                  value={shopForm.productDesc}
                  onChange={(e) => setShopForm({ ...shopForm, productDesc: e.target.value })}
                />
              </label>
            </div>
          )}

          {tab === "ai_diagnoses" && (
            <div className="spu-form-grid">
              <label>
                企业名称 *
                <input
                  required
                  value={diagForm.companyName}
                  onChange={(e) => setDiagForm({ ...diagForm, companyName: e.target.value })}
                  placeholder="如：江声烘焙（虚构示例）"
                />
              </label>
              <label>
                所属行业 *
                <input
                  required
                  value={diagForm.industry}
                  onChange={(e) => setDiagForm({ ...diagForm, industry: e.target.value })}
                  placeholder="如：社区烘焙零售"
                />
              </label>
              <label>
                团队规模（人）
                <input
                  type="number"
                  min="1"
                  value={diagForm.teamSize}
                  onChange={(e) => setDiagForm({ ...diagForm, teamSize: e.target.value })}
                />
              </label>
              <label>
                预算（元）
                <input
                  type="number"
                  min="0"
                  value={diagForm.budgetYuan}
                  onChange={(e) => setDiagForm({ ...diagForm, budgetYuan: e.target.value })}
                />
              </label>
              <label>
                就绪度（0–100）
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={diagForm.readinessScore}
                  onChange={(e) => setDiagForm({ ...diagForm, readinessScore: e.target.value })}
                />
              </label>
              <label>
                诊断状态
                <select
                  value={diagForm.status}
                  onChange={(e) =>
                    setDiagForm({ ...diagForm, status: e.target.value as Diagnosis["status"] })
                  }
                >
                  <option value="diagnosed">初诊完成</option>
                  <option value="reviewing">复核中</option>
                  <option value="approved">已确认</option>
                </select>
              </label>
              <label className="is-full">
                核心痛点 *
                <textarea
                  required
                  rows={2}
                  value={diagForm.painPoint}
                  onChange={(e) => setDiagForm({ ...diagForm, painPoint: e.target.value })}
                />
              </label>
              <label className="is-full">
                推荐落地思路
                <input
                  value={diagForm.recommendedPlan}
                  onChange={(e) => setDiagForm({ ...diagForm, recommendedPlan: e.target.value })}
                />
              </label>
              <label className="spu-checkbox">
                <input
                  type="checkbox"
                  checked={diagForm.offlineOnly}
                  onChange={(e) => setDiagForm({ ...diagForm, offlineOnly: e.target.checked })}
                />
                仅限离线部署
              </label>
            </div>
          )}

          {tab === "cafe_shifts" && (
            <div className="spu-form-grid">
              <label>
                伙伴代号 *
                <input
                  required
                  value={shiftForm.staffCode}
                  onChange={(e) => setShiftForm({ ...shiftForm, staffCode: e.target.value })}
                />
              </label>
              <label>
                星期 *
                <input
                  required
                  value={shiftForm.dayLabel}
                  onChange={(e) => setShiftForm({ ...shiftForm, dayLabel: e.target.value })}
                />
              </label>
              <label>
                时段 *
                <input
                  required
                  value={shiftForm.slotLabel}
                  onChange={(e) => setShiftForm({ ...shiftForm, slotLabel: e.target.value })}
                />
              </label>
              <label>
                岗位类型
                <input
                  value={shiftForm.roleType}
                  onChange={(e) => setShiftForm({ ...shiftForm, roleType: e.target.value })}
                />
              </label>
              <label>
                班次状态
                <select
                  value={shiftForm.status}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, status: e.target.value as Shift["status"] })
                  }
                >
                  <option value="scheduled">待上岗</option>
                  <option value="checked_in">计时中</option>
                  <option value="paused">已暂停</option>
                  <option value="completed">已完成</option>
                  <option value="vacant">空位</option>
                </select>
              </label>
              <label>
                已工作分钟
                <input
                  type="number"
                  min="0"
                  max="720"
                  value={shiftForm.minutesWorked}
                  onChange={(e) => setShiftForm({ ...shiftForm, minutesWorked: e.target.value })}
                />
              </label>
              <label className="is-full">
                无障碍备注
                <input
                  value={shiftForm.accessibilityNote}
                  onChange={(e) => setShiftForm({ ...shiftForm, accessibilityNote: e.target.value })}
                />
              </label>
            </div>
          )}

          <div className="spu-db-form-actions">
            <button type="button" className="spu-sec-btn" onClick={resetForm}>
              取消
            </button>
            <button type="submit" className="spu-primary-btn">
              <Check size={15} /> {editingId ? "保存修改" : "写入 SQLite"}
            </button>
          </div>
        </form>
      )}

      {/* 列表展示：桌面表格 + 移动端自适应卡片 */}
      <div className="spu-db-list">
        {tab === "time_capsules" &&
          capsules.map((c) => (
            <article key={c.id} className="spu-db-row">
              <div className="spu-db-row-main">
                <div className="spu-db-row-title">
                  <strong>{c.title}</strong>
                  <span className={`spu-status is-${c.sealState}`}>
                    {SEAL_LABEL[c.sealState]}
                  </span>
                  {c.sample && <span className="spu-tag-sample">示例</span>}
                </div>
                <p>{c.summary}</p>
                <small>
                  致：{c.recipientAlias} · 启封 {c.openDate} · {c.deliveryChannel} · 约 {c.wordCount} 字 · 审计 {c.logCount ?? 0} 条
                </small>
              </div>
              <div className="spu-db-row-actions">
                <button type="button" className="spu-mini-btn" onClick={() => viewLogs(c)}>
                  <History size={13} /> 日志
                </button>
                <button type="button" className="spu-mini-btn" onClick={() => startEditCapsule(c)}>
                  <Pencil size={13} /> 编辑
                </button>
                <button
                  type="button"
                  className="spu-mini-btn is-danger"
                  onClick={async () => {
                    if (await apiMutate(`/api/db/time-capsules/${c.id}`, "DELETE")) {
                      flash("已删除胶囊及关联审计日志。");
                      loadAll();
                    }
                  }}
                >
                  <Trash2 size={13} /> 删除
                </button>
              </div>
            </article>
          ))}

        {tab === "opc_shops" &&
          shops.map((s) => (
            <article key={s.slug} className="spu-db-row">
              <div className="spu-db-row-main">
                <div className="spu-db-row-title">
                  <strong>{s.name}</strong>
                  <span className="spu-status is-sealed">{s.stall}</span>
                  {s.sample && <span className="spu-tag-sample">示例</span>}
                </div>
                <p>
                  主理人：{s.owner} · {s.hours} · 在售 {s.products.length} 件（首款 {s.products[0]?.name} ¥{s.products[0]?.price}）
                </p>
                <small>
                  slug: <code>{s.slug}</code> · <a href={`/s/30/shop/${s.slug}`}>打开店铺页 ↗</a>
                </small>
              </div>
              <div className="spu-db-row-actions">
                <button type="button" className="spu-mini-btn" onClick={() => startEditShop(s)}>
                  <Pencil size={13} /> 编辑
                </button>
                <button
                  type="button"
                  className="spu-mini-btn is-danger"
                  disabled={s.sample}
                  title={s.sample ? "保留预置示例店铺" : "删除店铺"}
                  onClick={async () => {
                    if (await apiMutate(`/api/db/opc-shops/${s.slug}`, "DELETE")) {
                      flash("已删除店铺记录。");
                      loadAll();
                    }
                  }}
                >
                  <Trash2 size={13} /> {s.sample ? "保留" : "删除"}
                </button>
              </div>
            </article>
          ))}

        {tab === "ai_diagnoses" &&
          diagnoses.map((d) => (
            <article key={d.id} className="spu-db-row">
              <div className="spu-db-row-main">
                <div className="spu-db-row-title">
                  <strong>{d.companyName}</strong>
                  <span className={`spu-status is-${d.status}`}>
                    {DIAG_LABEL[d.status]}
                  </span>
                  {d.offlineOnly && <span className="spu-tag-sample">离线优先</span>}
                  {d.sample && <span className="spu-tag-sample">示例</span>}
                </div>
                <p>{d.painPoint}</p>
                <small>
                  {d.industry} · {d.teamSize} 人 · 预算 ¥{d.budgetYuan.toLocaleString()} · 就绪度 {d.readinessScore}/100
                </small>
              </div>
              <div className="spu-db-row-actions">
                <button type="button" className="spu-mini-btn" onClick={() => startEditDiag(d)}>
                  <Pencil size={13} /> 编辑
                </button>
                <button
                  type="button"
                  className="spu-mini-btn is-danger"
                  onClick={async () => {
                    if (await apiMutate(`/api/db/ai-diagnoses/${d.id}`, "DELETE")) {
                      flash("已删除诊断记录。");
                      loadAll();
                    }
                  }}
                >
                  <Trash2 size={13} /> 删除
                </button>
              </div>
            </article>
          ))}

        {tab === "cafe_shifts" &&
          shifts.map((sh) => (
            <article key={sh.id} className="spu-db-row">
              <div className="spu-db-row-main">
                <div className="spu-db-row-title">
                  <strong>
                    {sh.dayLabel} {sh.slotLabel} · {sh.staffCode}
                  </strong>
                  <span className={`spu-status is-${sh.status}`}>
                    {SHIFT_LABEL[sh.status]}
                  </span>
                  {sh.sample && <span className="spu-tag-sample">示例</span>}
                </div>
                <p>
                  岗位：{sh.roleType} · 已工作 {sh.minutesWorked} 分钟
                </p>
                <small>无障碍支持：{sh.accessibilityNote || "标准读屏/键盘支持"}</small>
              </div>
              <div className="spu-db-row-actions">
                <button type="button" className="spu-mini-btn" onClick={() => startEditShift(sh)}>
                  <Pencil size={13} /> 编辑
                </button>
                <button
                  type="button"
                  className="spu-mini-btn is-danger"
                  onClick={async () => {
                    if (await apiMutate(`/api/db/cafe-shifts/${sh.id}`, "DELETE")) {
                      flash("已删除排班记录。");
                      loadAll();
                    }
                  }}
                >
                  <Trash2 size={13} /> 删除
                </button>
              </div>
            </article>
          ))}
      </div>

      {logsFor && (
        <div
          className="spu-guide-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLogsFor(null);
          }}
        >
          <div className="spu-guide-panel spu-log-panel">
            <div className="spu-guide-head">
              <div>
                <span className="spu-guide-kicker">外键审计日志 · capsule_audit_logs</span>
                <h2>{logsFor.title}</h2>
              </div>
              <button type="button" className="spu-icon-btn" onClick={() => setLogsFor(null)}>
                <X size={18} />
              </button>
            </div>
            <ul className="spu-log-list">
              {logsFor.logs.map((l) => (
                <li key={l.id}>
                  <code>{l.action}</code>
                  <span>{l.detail}</span>
                  <small>{new Date(l.createdAt).toLocaleString("zh-CN")}</small>
                </li>
              ))}
              {!logsFor.logs.length && <li>暂无审计记录</li>}
            </ul>
          </div>
        </div>
      )}

      {overview && (
        <p className="spu-db-privacy">{overview.privacyNote}</p>
      )}
    </section>
  );
}
