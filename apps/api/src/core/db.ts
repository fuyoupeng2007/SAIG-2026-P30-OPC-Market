import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { samples } from "../modules/m30/samples.ts";
import type { Shop } from "../modules/m30/model.ts";
import { audit } from "./compliance.ts";

export const DEFAULT_DB_PATH = process.env.SPU_DB_PATH || "data/spu_agents.db";

export type AiDiagnosis = {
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
  createdAt: string;
  updatedAt: string;
};

export type TimeCapsule = {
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
  createdAt: string;
  updatedAt: string;
  logCount?: number;
};

export type CapsuleAuditLog = {
  id: number;
  capsuleId: string;
  action: string;
  detail: string;
  createdAt: string;
};

export type CafeShift = {
  id: string;
  staffCode: string;
  dayLabel: string;
  slotLabel: string;
  roleType: string;
  status: "scheduled" | "checked_in" | "paused" | "completed" | "vacant";
  minutesWorked: number;
  accessibilityNote: string;
  sample: boolean;
  createdAt: string;
  updatedAt: string;
};

const SEED_DIAGNOSES: Omit<AiDiagnosis, "createdAt" | "updatedAt">[] = [
  {
    id: "diag-qingyu",
    companyName: "青屿精工",
    industry: "精密零件采购",
    teamSize: 48,
    painPoint: "同号改单与补发件难区分，人工核对行号耗时。",
    budgetYuan: 20000,
    offlineOnly: true,
    recommendedPlan: "先补“单号+版次+行号”结构化台账，再用离线脚本做变更对比。",
    readinessScore: 76,
    status: "approved",
    sample: true,
  },
  {
    id: "diag-yunqi",
    companyName: "云栖杂货",
    industry: "社区零售与网店",
    teamSize: 12,
    painPoint: "客服群聊混淆过期海报与现行退换货规则。",
    budgetYuan: 8000,
    offlineOnly: false,
    recommendedPlan: "建立单品有效规则卡，标注批准人与失效日期后接入内部问答。",
    readinessScore: 68,
    status: "diagnosed",
    sample: true,
  },
  {
    id: "diag-hechuan",
    companyName: "禾川会展",
    industry: "会议与布展执行",
    teamSize: 26,
    painPoint: "现场排期变更覆盖原计划，缺乏场方确认回执。",
    budgetYuan: 15000,
    offlineOnly: false,
    recommendedPlan: "拆分原计划/变更申请/场方回执三栏，明确唯一确认负责人。",
    readinessScore: 64,
    status: "reviewing",
    sample: true,
  },
  {
    id: "diag-songguo",
    companyName: "松果鞋履",
    industry: "鞋履电商履约",
    teamSize: 35,
    painPoint: "一单拆多包导致运营误判仓库重复发货。",
    budgetYuan: 12000,
    offlineOnly: true,
    recommendedPlan: "建立订单-子单-包裹关联表，先聚合核对再输出异常工单。",
    readinessScore: 81,
    status: "approved",
    sample: true,
  },
];

const SEED_CAPSULES: Omit<TimeCapsule, "createdAt" | "updatedAt" | "logCount">[] =
  [
    {
      id: "cap-2036-spring",
      title: "写给 2036 年初春的自己",
      recipientAlias: "十年后的阿默",
      summary: "愿你在忙碌之外仍保留写信和散步的习惯，记得今年春天刚学会的耐心。",
      openDate: "2036-03-20",
      coverTheme: "beacon",
      sealState: "sealed",
      deliveryChannel: "nfc",
      wordCount: 428,
      hasNfc: true,
      sample: true,
    },
    {
      id: "cap-lhp-lighthouse",
      title: "黎黄陂路灯塔下的约定",
      recipientAlias: "老街同行者",
      summary: "把今年周末市集拍下的光线和手写明信片封存，十年后一起回到江边拆信。",
      openDate: "2036-05-01",
      coverTheme: "rain",
      sealState: "sealed",
      deliveryChannel: "offline-html",
      wordCount: 312,
      hasNfc: false,
      sample: true,
    },
    {
      id: "cap-draft-desk",
      title: "毕业季书桌备忘录",
      recipientAlias: "未来的工作室主理人",
      summary: "草稿：记录第一份作品上线前夜的紧张与期待，启封前仍可补充照片摘要。",
      openDate: "2036-06-30",
      coverTheme: "desk",
      sealState: "draft",
      deliveryChannel: "local",
      wordCount: 156,
      hasNfc: false,
      sample: true,
    },
    {
      id: "cap-opened-train",
      title: "绿皮车窗外的第一场雪",
      recipientAlias: "去年冬天的自己",
      summary: "已完成演示启封：提醒自己当时立下的阅读清单和早睡计划进展如何。",
      openDate: "2026-12-01",
      coverTheme: "train",
      sealState: "opened",
      deliveryChannel: "local",
      wordCount: 289,
      hasNfc: true,
      sample: true,
    },
  ];

const SEED_SHIFTS: Omit<CafeShift, "createdAt" | "updatedAt">[] = [
  {
    id: "shift-mon-1",
    staffCode: "伙伴 01",
    dayLabel: "周一",
    slotLabel: "09:00–11:00",
    roleType: "远程出品",
    status: "completed",
    minutesWorked: 120,
    accessibilityNote: "大字模式 · 键盘快捷打卡",
    sample: true,
  },
  {
    id: "shift-tue-2",
    staffCode: "伙伴 03",
    dayLabel: "周二",
    slotLabel: "11:00–13:00",
    roleType: "杯型核对",
    status: "checked_in",
    minutesWorked: 45,
    accessibilityNote: "读屏提示音已开启 · 不记顾客姓名",
    sample: true,
  },
  {
    id: "shift-wed-3",
    staffCode: "伙伴 07",
    dayLabel: "周三",
    slotLabel: "13:00–15:00",
    roleType: "远程出品",
    status: "paused",
    minutesWorked: 30,
    accessibilityNote: "暂停等待现场同事核查画面",
    sample: true,
  },
  {
    id: "shift-thu-4",
    staffCode: "伙伴 11",
    dayLabel: "周四",
    slotLabel: "15:00–17:00",
    roleType: "订单引导",
    status: "scheduled",
    minutesWorked: 0,
    accessibilityNote: "语音口述确认排班",
    sample: true,
  },
  {
    id: "shift-fri-5",
    staffCode: "待认领",
    dayLabel: "周五",
    slotLabel: "15:00–17:00",
    roleType: "远程出品",
    status: "vacant",
    minutesWorked: 0,
    accessibilityNote: "空余工位 · 开放伙伴补位",
    sample: true,
  },
  {
    id: "shift-sat-6",
    staffCode: "伙伴 16",
    dayLabel: "周六",
    slotLabel: "09:00–11:00",
    roleType: "取杯编号播报",
    status: "scheduled",
    minutesWorked: 0,
    accessibilityNote: "高对比深色界面适配",
    sample: true,
  },
];

const nowIso = () => new Date().toISOString();
const safeText = (value: unknown, maxLen: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLen) : "";
const validId = (value: unknown) =>
  typeof value === "string" && /^[\w-]{1,64}$/.test(value);

function hasComplianceRisk(texts: string[]): string[] {
  return [...new Set(texts.flatMap((t) => audit(t).hits.map((h) => h.word)))];
}

function rowToShop(row: Record<string, unknown>): Shop {
  const extraRaw = row.extra_json ? JSON.parse(String(row.extra_json)) : undefined;
  return {
    slug: String(row.slug),
    name: String(row.name),
    owner: String(row.owner),
    stall: String(row.stall),
    hours: String(row.hours),
    custom: String(row.custom),
    shipping: String(row.shipping),
    returns: String(row.returns),
    products: JSON.parse(String(row.products_json)),
    faq: JSON.parse(String(row.faq_json)),
    ...(extraRaw ? { extra: extraRaw } : {}),
    sample: Boolean(row.sample),
    seconds: Number(row.seconds) || 0,
  };
}

function rowToDiagnosis(row: Record<string, unknown>): AiDiagnosis {
  return {
    id: String(row.id),
    companyName: String(row.company_name),
    industry: String(row.industry),
    teamSize: Number(row.team_size),
    painPoint: String(row.pain_point),
    budgetYuan: Number(row.budget_yuan),
    offlineOnly: Boolean(row.offline_only),
    recommendedPlan: String(row.recommended_plan),
    readinessScore: Number(row.readiness_score),
    status: String(row.status) as AiDiagnosis["status"],
    sample: Boolean(row.sample),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function rowToCapsule(row: Record<string, unknown>): TimeCapsule {
  return {
    id: String(row.id),
    title: String(row.title),
    recipientAlias: String(row.recipient_alias),
    summary: String(row.summary),
    openDate: String(row.open_date),
    coverTheme: String(row.cover_theme),
    sealState: String(row.seal_state) as TimeCapsule["sealState"],
    deliveryChannel: String(
      row.delivery_channel,
    ) as TimeCapsule["deliveryChannel"],
    wordCount: Number(row.word_count),
    hasNfc: Boolean(row.has_nfc),
    sample: Boolean(row.sample),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    ...(row.log_count !== undefined ? { logCount: Number(row.log_count) } : {}),
  };
}

function rowToShift(row: Record<string, unknown>): CafeShift {
  return {
    id: String(row.id),
    staffCode: String(row.staff_code),
    dayLabel: String(row.day_label),
    slotLabel: String(row.slot_label),
    roleType: String(row.role_type),
    status: String(row.status) as CafeShift["status"],
    minutesWorked: Number(row.minutes_worked),
    accessibilityNote: String(row.accessibility_note),
    sample: Boolean(row.sample),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export class SpuDatabase {
  readonly db: DatabaseSync;
  readonly path: string;

  constructor(dbPath = DEFAULT_DB_PATH, initialShops: Shop[] = samples) {
    this.path = dbPath;
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);
    this.initSchema();
    this.seed(initialShops);
  }

  private initSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS opc_shops (
        slug TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        owner TEXT NOT NULL,
        stall TEXT NOT NULL,
        hours TEXT NOT NULL,
        custom TEXT NOT NULL,
        shipping TEXT NOT NULL,
        returns TEXT NOT NULL,
        products_json TEXT NOT NULL,
        faq_json TEXT NOT NULL,
        extra_json TEXT,
        sample INTEGER NOT NULL DEFAULT 0,
        seconds INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ai_diagnoses (
        id TEXT PRIMARY KEY,
        company_name TEXT NOT NULL,
        industry TEXT NOT NULL,
        team_size INTEGER NOT NULL DEFAULT 10,
        pain_point TEXT NOT NULL,
        budget_yuan INTEGER NOT NULL DEFAULT 0,
        offline_only INTEGER NOT NULL DEFAULT 0,
        recommended_plan TEXT NOT NULL,
        readiness_score INTEGER NOT NULL DEFAULT 60,
        status TEXT NOT NULL DEFAULT 'diagnosed' CHECK (status IN ('diagnosed','reviewing','approved')),
        sample INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS time_capsules (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        recipient_alias TEXT NOT NULL,
        summary TEXT NOT NULL,
        open_date TEXT NOT NULL,
        cover_theme TEXT NOT NULL DEFAULT 'beacon',
        seal_state TEXT NOT NULL DEFAULT 'sealed' CHECK (seal_state IN ('draft','sealed','opened')),
        delivery_channel TEXT NOT NULL DEFAULT 'local' CHECK (delivery_channel IN ('local','nfc','offline-html')),
        word_count INTEGER NOT NULL DEFAULT 0,
        has_nfc INTEGER NOT NULL DEFAULT 0,
        sample INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS capsule_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        capsule_id TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (capsule_id) REFERENCES time_capsules(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS cafe_shifts (
        id TEXT PRIMARY KEY,
        staff_code TEXT NOT NULL,
        day_label TEXT NOT NULL,
        slot_label TEXT NOT NULL,
        role_type TEXT NOT NULL DEFAULT '远程出品',
        status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','checked_in','paused','completed','vacant')),
        minutes_worked INTEGER NOT NULL DEFAULT 0,
        accessibility_note TEXT NOT NULL DEFAULT '',
        sample INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_capsule_logs_cid ON capsule_audit_logs(capsule_id);
      CREATE INDEX IF NOT EXISTS idx_capsules_state ON time_capsules(seal_state);
      CREATE INDEX IF NOT EXISTS idx_shifts_status ON cafe_shifts(status);
    `);
  }

  /** 幂等预置演示数据：仅补齐缺失的示例记录，绝不覆盖用户数据。 */
  seed(seedShops: Shop[] = samples) {
    const ts = nowIso();
    const insertShop = this.db.prepare(`
      INSERT OR IGNORE INTO opc_shops
      (slug, name, owner, stall, hours, custom, shipping, returns, products_json, faq_json, extra_json, sample, seconds, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of seedShops) {
      insertShop.run(
        s.slug,
        s.name,
        s.owner,
        s.stall,
        s.hours,
        s.custom,
        s.shipping,
        s.returns,
        JSON.stringify(s.products),
        JSON.stringify(s.faq),
        s.extra ? JSON.stringify(s.extra) : null,
        s.sample ? 1 : 0,
        s.seconds || 0,
        ts,
        ts,
      );
    }

    const insertDiag = this.db.prepare(`
      INSERT OR IGNORE INTO ai_diagnoses
      (id, company_name, industry, team_size, pain_point, budget_yuan, offline_only, recommended_plan, readiness_score, status, sample, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const d of SEED_DIAGNOSES) {
      insertDiag.run(
        d.id,
        d.companyName,
        d.industry,
        d.teamSize,
        d.painPoint,
        d.budgetYuan,
        d.offlineOnly ? 1 : 0,
        d.recommendedPlan,
        d.readinessScore,
        d.status,
        d.sample ? 1 : 0,
        ts,
        ts,
      );
    }

    const insertCap = this.db.prepare(`
      INSERT OR IGNORE INTO time_capsules
      (id, title, recipient_alias, summary, open_date, cover_theme, seal_state, delivery_channel, word_count, has_nfc, sample, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertLog = this.db.prepare(`
      INSERT INTO capsule_audit_logs (capsule_id, action, detail, created_at)
      VALUES (?, ?, ?, ?)
    `);
    const countLog = this.db.prepare(
      `SELECT COUNT(*) AS cnt FROM capsule_audit_logs WHERE capsule_id = ?`,
    );
    for (const c of SEED_CAPSULES) {
      const info = insertCap.run(
        c.id,
        c.title,
        c.recipientAlias,
        c.summary,
        c.openDate,
        c.coverTheme,
        c.sealState,
        c.deliveryChannel,
        c.wordCount,
        c.hasNfc ? 1 : 0,
        c.sample ? 1 : 0,
        ts,
        ts,
      );
      if (info.changes > 0) {
        insertLog.run(
          c.id,
          c.sealState === "opened"
            ? "demo_opened"
            : c.sealState === "draft"
              ? "draft_created"
              : "sealed",
          `预置演示胶囊（${c.deliveryChannel}），不含明文口令与证件隐私。`,
          ts,
        );
      } else {
        const existingLogs = countLog.get(c.id) as { cnt: number };
        if (!existingLogs.cnt) {
          insertLog.run(c.id, "seed_verified", "补全审计记录。", ts);
        }
      }
    }

    const insertShift = this.db.prepare(`
      INSERT OR IGNORE INTO cafe_shifts
      (id, staff_code, day_label, slot_label, role_type, status, minutes_worked, accessibility_note, sample, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const sh of SEED_SHIFTS) {
      insertShift.run(
        sh.id,
        sh.staffCode,
        sh.dayLabel,
        sh.slotLabel,
        sh.roleType,
        sh.status,
        sh.minutesWorked,
        sh.accessibilityNote,
        sh.sample ? 1 : 0,
        ts,
        ts,
      );
    }
    return this.overview();
  }

  overview() {
    const journalMode = String(
      (this.db.prepare("PRAGMA journal_mode").get() as Record<string, unknown>)
        .journal_mode || "wal",
    ).toUpperCase();
    const foreignKeys =
      Number(
        (this.db.prepare("PRAGMA foreign_keys").get() as Record<string, unknown>)
          .foreign_keys || 0,
      ) === 1;
    const stats = (table: string) => {
      const row = this.db
        .prepare(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN sample = 1 THEN 1 ELSE 0 END) AS samples, MAX(updated_at) AS lastUpdated FROM ${table}`,
        )
        .get() as Record<string, unknown>;
      return {
        total: Number(row.total) || 0,
        samples: Number(row.samples) || 0,
        lastUpdated: row.lastUpdated ? String(row.lastUpdated) : null,
      };
    };
    const logCount = Number(
      (
        this.db
          .prepare("SELECT COUNT(*) AS total FROM capsule_audit_logs")
          .get() as Record<string, unknown>
      ).total || 0,
    );
    return {
      engine: "node:sqlite (DatabaseSync)",
      database: this.path === ":memory:" ? ":memory:" : "data/spu_agents.db",
      journalMode,
      foreignKeys,
      privacyNote: "#32 住客咨询不落盘证件隐私；#33 仅存脱敏摘要与启封元数据，无明文口令。",
      tables: {
        time_capsules: { label: "#33 Mark印时间胶囊", priority: "P1", ...stats("time_capsules"), auditLogs: logCount },
        opc_shops: { label: "#30 OPC 市集小店", priority: "P1", ...stats("opc_shops") },
        ai_diagnoses: { label: "#31 企业 AI 诊断", priority: "P1", ...stats("ai_diagnoses") },
        cafe_shifts: { label: "#34 助残咖啡厅排班", priority: "P2", ...stats("cafe_shifts") },
      },
    };
  }

  // ---- #30 opc_shops ----
  listShops(): Shop[] {
    const rows = this.db
      .prepare("SELECT * FROM opc_shops ORDER BY sample ASC, updated_at DESC")
      .all() as Record<string, unknown>[];
    return rows.map(rowToShop);
  }

  getShop(slug: string): Shop | undefined {
    const row = this.db
      .prepare("SELECT * FROM opc_shops WHERE slug = ?")
      .get(slug) as Record<string, unknown> | undefined;
    return row ? rowToShop(row) : undefined;
  }

  upsertShop(shop: Shop): Shop {
    const ts = nowIso();
    this.db
      .prepare(
        `
      INSERT INTO opc_shops
      (slug, name, owner, stall, hours, custom, shipping, returns, products_json, faq_json, extra_json, sample, seconds, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET
        name=excluded.name,
        owner=excluded.owner,
        stall=excluded.stall,
        hours=excluded.hours,
        custom=excluded.custom,
        shipping=excluded.shipping,
        returns=excluded.returns,
        products_json=excluded.products_json,
        faq_json=excluded.faq_json,
        extra_json=excluded.extra_json,
        sample=excluded.sample,
        seconds=excluded.seconds,
        updated_at=excluded.updated_at
    `,
      )
      .run(
        shop.slug,
        shop.name,
        shop.owner,
        shop.stall,
        shop.hours,
        shop.custom,
        shop.shipping,
        shop.returns,
        JSON.stringify(shop.products),
        JSON.stringify(shop.faq),
        shop.extra ? JSON.stringify(shop.extra) : null,
        shop.sample ? 1 : 0,
        shop.seconds || 0,
        ts,
        ts,
      );
    return this.getShop(shop.slug)!;
  }

  deleteShop(slug: string): boolean {
    const info = this.db
      .prepare("DELETE FROM opc_shops WHERE slug = ?")
      .run(slug);
    return info.changes > 0;
  }

  // ---- #31 ai_diagnoses ----
  listDiagnoses(): AiDiagnosis[] {
    const rows = this.db
      .prepare("SELECT * FROM ai_diagnoses ORDER BY sample ASC, updated_at DESC")
      .all() as Record<string, unknown>[];
    return rows.map(rowToDiagnosis);
  }

  getDiagnosis(id: string): AiDiagnosis | undefined {
    const row = this.db
      .prepare("SELECT * FROM ai_diagnoses WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? rowToDiagnosis(row) : undefined;
  }

  createDiagnosis(input: Record<string, unknown>): {
    data?: AiDiagnosis;
    error?: string;
    hits?: string[];
  } {
    const companyName = safeText(input.companyName, 80);
    const industry = safeText(input.industry, 60);
    const painPoint = safeText(input.painPoint, 240);
    const recommendedPlan =
      safeText(input.recommendedPlan, 300) ||
      "先梳理单点高频流程与人工复核点，再做离线小样验收。";
    if (!companyName || !industry || !painPoint) {
      return { error: "企业名称、行业与核心痛点为必填项" };
    }
    const hits = hasComplianceRisk([companyName, industry, painPoint, recommendedPlan]);
    if (hits.length) return { error: "请移除夸大或违规承诺词", hits };
    const teamSize = Math.max(1, Math.min(100000, Math.round(Number(input.teamSize) || 10)));
    const budgetYuan = Math.max(0, Math.min(100000000, Math.round(Number(input.budgetYuan) || 0)));
    const readinessScore = Math.max(
      0,
      Math.min(100, Math.round(Number(input.readinessScore ?? 65))),
    );
    const status = (["diagnosed", "reviewing", "approved"].includes(String(input.status))
      ? String(input.status)
      : "diagnosed") as AiDiagnosis["status"];
    const id = "diag-" + randomUUID().slice(0, 8);
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO ai_diagnoses
        (id, company_name, industry, team_size, pain_point, budget_yuan, offline_only, recommended_plan, readiness_score, status, sample, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        id,
        companyName,
        industry,
        teamSize,
        painPoint,
        budgetYuan,
        input.offlineOnly ? 1 : 0,
        recommendedPlan,
        readinessScore,
        status,
        ts,
        ts,
      );
    return { data: this.getDiagnosis(id)! };
  }

  updateDiagnosis(
    id: string,
    input: Record<string, unknown>,
  ): { data?: AiDiagnosis; error?: string; notFound?: boolean; hits?: string[] } {
    if (!validId(id)) return { error: "无效的诊断记录 ID" };
    const old = this.getDiagnosis(id);
    if (!old) return { notFound: true };
    const companyName =
      input.companyName !== undefined ? safeText(input.companyName, 80) : old.companyName;
    const industry =
      input.industry !== undefined ? safeText(input.industry, 60) : old.industry;
    const painPoint =
      input.painPoint !== undefined ? safeText(input.painPoint, 240) : old.painPoint;
    const recommendedPlan =
      input.recommendedPlan !== undefined
        ? safeText(input.recommendedPlan, 300)
        : old.recommendedPlan;
    if (!companyName || !industry || !painPoint) {
      return { error: "企业名称、行业与核心痛点不能为空" };
    }
    const hits = hasComplianceRisk([companyName, industry, painPoint, recommendedPlan]);
    if (hits.length) return { error: "请移除夸大或违规承诺词", hits };
    const teamSize =
      input.teamSize !== undefined
        ? Math.max(1, Math.min(100000, Math.round(Number(input.teamSize) || old.teamSize)))
        : old.teamSize;
    const budgetYuan =
      input.budgetYuan !== undefined
        ? Math.max(0, Math.min(100000000, Math.round(Number(input.budgetYuan) || 0)))
        : old.budgetYuan;
    const readinessScore =
      input.readinessScore !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(input.readinessScore) || 0)))
        : old.readinessScore;
    const status =
      input.status !== undefined &&
      ["diagnosed", "reviewing", "approved"].includes(String(input.status))
        ? (String(input.status) as AiDiagnosis["status"])
        : old.status;
    const offlineOnly =
      input.offlineOnly !== undefined ? Boolean(input.offlineOnly) : old.offlineOnly;
    const ts = nowIso();
    this.db
      .prepare(
        `UPDATE ai_diagnoses SET
          company_name=?, industry=?, team_size=?, pain_point=?, budget_yuan=?,
          offline_only=?, recommended_plan=?, readiness_score=?, status=?, updated_at=?
        WHERE id=?`,
      )
      .run(
        companyName,
        industry,
        teamSize,
        painPoint,
        budgetYuan,
        offlineOnly ? 1 : 0,
        recommendedPlan,
        readinessScore,
        status,
        ts,
        id,
      );
    return { data: this.getDiagnosis(id)! };
  }

  deleteDiagnosis(id: string): boolean {
    if (!validId(id)) return false;
    return this.db.prepare("DELETE FROM ai_diagnoses WHERE id = ?").run(id).changes > 0;
  }

  // ---- #33 time_capsules (第一优先级) ----
  listCapsules(): TimeCapsule[] {
    const rows = this.db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM capsule_audit_logs l WHERE l.capsule_id = c.id) AS log_count
         FROM time_capsules c
         ORDER BY c.sample ASC, c.updated_at DESC`,
      )
      .all() as Record<string, unknown>[];
    return rows.map(rowToCapsule);
  }

  getCapsule(id: string): TimeCapsule | undefined {
    const row = this.db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM capsule_audit_logs l WHERE l.capsule_id = c.id) AS log_count
         FROM time_capsules c WHERE c.id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? rowToCapsule(row) : undefined;
  }

  getCapsuleLogs(id: string): CapsuleAuditLog[] {
    const rows = this.db
      .prepare(
        "SELECT id, capsule_id, action, detail, created_at FROM capsule_audit_logs WHERE capsule_id = ? ORDER BY id DESC LIMIT 50",
      )
      .all(id) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: Number(r.id),
      capsuleId: String(r.capsule_id),
      action: String(r.action),
      detail: String(r.detail),
      createdAt: String(r.created_at),
    }));
  }

  createCapsule(input: Record<string, unknown>): {
    data?: TimeCapsule;
    error?: string;
    hits?: string[];
  } {
    const title = safeText(input.title, 80);
    const recipientAlias = safeText(input.recipientAlias, 40) || "十年后的自己";
    const summary = safeText(input.summary, 300);
    const openDate = safeText(input.openDate, 20) || "2036-12-31";
    if (!title || !summary) return { error: "胶囊标题与摘要寄语为必填项" };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(openDate)) {
      return { error: "启封日期格式应为 YYYY-MM-DD" };
    }
    const hits = hasComplianceRisk([title, recipientAlias, summary]);
    if (hits.length) return { error: "请移除违规承诺或风险词", hits };
    const coverTheme = safeText(input.coverTheme, 24) || "beacon";
    const sealState = (["draft", "sealed", "opened"].includes(String(input.sealState))
      ? String(input.sealState)
      : "sealed") as TimeCapsule["sealState"];
    const deliveryChannel = (["local", "nfc", "offline-html"].includes(
      String(input.deliveryChannel),
    )
      ? String(input.deliveryChannel)
      : "local") as TimeCapsule["deliveryChannel"];
    const wordCount = Math.max(
      summary.length,
      Math.min(50000, Math.round(Number(input.wordCount) || summary.length)),
    );
    const hasNfc = Boolean(input.hasNfc || deliveryChannel === "nfc");
    const id = "cap-" + randomUUID().slice(0, 8);
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO time_capsules
        (id, title, recipient_alias, summary, open_date, cover_theme, seal_state, delivery_channel, word_count, has_nfc, sample, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        id,
        title,
        recipientAlias,
        summary,
        openDate,
        coverTheme,
        sealState,
        deliveryChannel,
        wordCount,
        hasNfc ? 1 : 0,
        ts,
        ts,
      );
    this.db
      .prepare(
        "INSERT INTO capsule_audit_logs (capsule_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(id, "created", `新建胶囊（状态：${sealState}，交付方式：${deliveryChannel}）。`, ts);
    return { data: this.getCapsule(id)! };
  }

  updateCapsule(
    id: string,
    input: Record<string, unknown>,
  ): { data?: TimeCapsule; error?: string; notFound?: boolean; hits?: string[] } {
    if (!validId(id)) return { error: "无效的胶囊 ID" };
    const old = this.getCapsule(id);
    if (!old) return { notFound: true };
    const title = input.title !== undefined ? safeText(input.title, 80) : old.title;
    const recipientAlias =
      input.recipientAlias !== undefined
        ? safeText(input.recipientAlias, 40)
        : old.recipientAlias;
    const summary =
      input.summary !== undefined ? safeText(input.summary, 300) : old.summary;
    const openDate =
      input.openDate !== undefined ? safeText(input.openDate, 20) : old.openDate;
    if (!title || !summary) return { error: "胶囊标题与摘要寄语不能为空" };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(openDate)) {
      return { error: "启封日期格式应为 YYYY-MM-DD" };
    }
    const hits = hasComplianceRisk([title, recipientAlias, summary]);
    if (hits.length) return { error: "请移除违规承诺或风险词", hits };
    const coverTheme =
      input.coverTheme !== undefined ? safeText(input.coverTheme, 24) : old.coverTheme;
    const sealState =
      input.sealState !== undefined &&
      ["draft", "sealed", "opened"].includes(String(input.sealState))
        ? (String(input.sealState) as TimeCapsule["sealState"])
        : old.sealState;
    const deliveryChannel =
      input.deliveryChannel !== undefined &&
      ["local", "nfc", "offline-html"].includes(String(input.deliveryChannel))
        ? (String(input.deliveryChannel) as TimeCapsule["deliveryChannel"])
        : old.deliveryChannel;
    const wordCount =
      input.wordCount !== undefined
        ? Math.max(0, Math.min(50000, Math.round(Number(input.wordCount) || 0)))
        : old.wordCount;
    const hasNfc =
      input.hasNfc !== undefined ? Boolean(input.hasNfc) : old.hasNfc;
    const ts = nowIso();
    this.db
      .prepare(
        `UPDATE time_capsules SET
          title=?, recipient_alias=?, summary=?, open_date=?, cover_theme=?,
          seal_state=?, delivery_channel=?, word_count=?, has_nfc=?, updated_at=?
        WHERE id=?`,
      )
      .run(
        title,
        recipientAlias,
        summary,
        openDate,
        coverTheme,
        sealState,
        deliveryChannel,
        wordCount,
        hasNfc ? 1 : 0,
        ts,
        id,
      );
    const action = old.sealState !== sealState ? `state_${sealState}` : "updated";
    this.db
      .prepare(
        "INSERT INTO capsule_audit_logs (capsule_id, action, detail, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(
        id,
        action,
        old.sealState !== sealState
          ? `状态变更：${old.sealState} → ${sealState}`
          : "更新胶囊元数据。",
        ts,
      );
    return { data: this.getCapsule(id)! };
  }

  deleteCapsule(id: string): boolean {
    if (!validId(id)) return false;
    return this.db.prepare("DELETE FROM time_capsules WHERE id = ?").run(id).changes > 0;
  }

  // ---- #34 cafe_shifts ----
  listShifts(): CafeShift[] {
    const rows = this.db
      .prepare("SELECT * FROM cafe_shifts ORDER BY sample ASC, updated_at DESC")
      .all() as Record<string, unknown>[];
    return rows.map(rowToShift);
  }

  getShift(id: string): CafeShift | undefined {
    const row = this.db
      .prepare("SELECT * FROM cafe_shifts WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? rowToShift(row) : undefined;
  }

  createShift(input: Record<string, unknown>): {
    data?: CafeShift;
    error?: string;
  } {
    const staffCode = safeText(input.staffCode, 30) || "待认领";
    const dayLabel = safeText(input.dayLabel, 12);
    const slotLabel = safeText(input.slotLabel, 24);
    const roleType = safeText(input.roleType, 30) || "远程出品";
    const accessibilityNote = safeText(input.accessibilityNote, 120);
    if (!dayLabel || !slotLabel) {
      return { error: "星期与时段为必填项" };
    }
    const status = ([
      "scheduled",
      "checked_in",
      "paused",
      "completed",
      "vacant",
    ].includes(String(input.status))
      ? String(input.status)
      : "scheduled") as CafeShift["status"];
    const minutesWorked = Math.max(
      0,
      Math.min(720, Math.round(Number(input.minutesWorked) || 0)),
    );
    const id = "shift-" + randomUUID().slice(0, 8);
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO cafe_shifts
        (id, staff_code, day_label, slot_label, role_type, status, minutes_worked, accessibility_note, sample, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        id,
        staffCode,
        dayLabel,
        slotLabel,
        roleType,
        status,
        minutesWorked,
        accessibilityNote,
        ts,
        ts,
      );
    return { data: this.getShift(id)! };
  }

  updateShift(
    id: string,
    input: Record<string, unknown>,
  ): { data?: CafeShift; error?: string; notFound?: boolean } {
    if (!validId(id)) return { error: "无效的排班 ID" };
    const old = this.getShift(id);
    if (!old) return { notFound: true };
    const staffCode =
      input.staffCode !== undefined ? safeText(input.staffCode, 30) : old.staffCode;
    const dayLabel =
      input.dayLabel !== undefined ? safeText(input.dayLabel, 12) : old.dayLabel;
    const slotLabel =
      input.slotLabel !== undefined ? safeText(input.slotLabel, 24) : old.slotLabel;
    const roleType =
      input.roleType !== undefined ? safeText(input.roleType, 30) : old.roleType;
    const accessibilityNote =
      input.accessibilityNote !== undefined
        ? safeText(input.accessibilityNote, 120)
        : old.accessibilityNote;
    if (!staffCode || !dayLabel || !slotLabel) {
      return { error: "伙伴代号、星期与时段不能为空" };
    }
    const status =
      input.status !== undefined &&
      ["scheduled", "checked_in", "paused", "completed", "vacant"].includes(
        String(input.status),
      )
        ? (String(input.status) as CafeShift["status"])
        : old.status;
    const minutesWorked =
      input.minutesWorked !== undefined
        ? Math.max(0, Math.min(720, Math.round(Number(input.minutesWorked) || 0)))
        : old.minutesWorked;
    const ts = nowIso();
    this.db
      .prepare(
        `UPDATE cafe_shifts SET
          staff_code=?, day_label=?, slot_label=?, role_type=?, status=?,
          minutes_worked=?, accessibility_note=?, updated_at=?
        WHERE id=?`,
      )
      .run(
        staffCode,
        dayLabel,
        slotLabel,
        roleType,
        status,
        minutesWorked,
        accessibilityNote,
        ts,
        id,
      );
    return { data: this.getShift(id)! };
  }

  deleteShift(id: string): boolean {
    if (!validId(id)) return false;
    return this.db.prepare("DELETE FROM cafe_shifts WHERE id = ?").run(id).changes > 0;
  }

  close() {
    this.db.close();
  }
}
