/**
 * إعدادات نشاط البوت وحالته (Presence) — أنواع ودوال نقية بدون أي اعتماد على
 * قاعدة البيانات أو Discord.js، آمنة للاستيراد في مكوّنات العميل بالداشبورد.
 */

export const BOT_PRESENCE_ID = "bot";

export const BOT_ACTIVITY_TYPES = [
  "playing",
  "streaming",
  "listening",
  "watching",
  "competing",
  "custom"
] as const;
export type BotActivityType = (typeof BOT_ACTIVITY_TYPES)[number];

export const BOT_STATUSES = ["online", "idle", "dnd", "invisible"] as const;
export type BotStatus = (typeof BOT_STATUSES)[number];

export const BOT_ACTIVITY_TEXT_MAX = 128;
export const BOT_STREAM_URL_MAX = 512;

export interface IBotPresence {
  id: string;
  /** إظهار النشاط (الـ activity) من عدمه — الحالة (status) تبقى مطبّقة دائماً */
  enabled: boolean;
  activityType: BotActivityType;
  activityText: string;
  streamUrl: string | null;
  status: BotStatus;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** مدخلات النموذج في لوحة التحكم */
export interface IBotPresenceInput {
  enabled: boolean;
  activityType: BotActivityType;
  activityText: string;
  streamUrl: string;
  status: BotStatus;
}

export const DEFAULT_BOT_PRESENCE: IBotPresence = {
  id: BOT_PRESENCE_ID,
  enabled: true,
  activityType: "watching",
  activityText: "beta version | /help",
  streamUrl: null,
  status: "online",
  updatedAt: null,
  updatedBy: null
};

export const DEFAULT_BOT_PRESENCE_INPUT: IBotPresenceInput = {
  enabled: true,
  activityType: "watching",
  activityText: "beta version | /help",
  streamUrl: "",
  status: "online"
};

export function isBotActivityType(value: unknown): value is BotActivityType {
  return typeof value === "string" && (BOT_ACTIVITY_TYPES as readonly string[]).includes(value);
}

export function isBotStatus(value: unknown): value is BotStatus {
  return typeof value === "string" && (BOT_STATUSES as readonly string[]).includes(value);
}

/** يتحقق أن الرابط رابط HTTP(S) صالح (يُستخدم لرابط البث) */
export function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (!text || text.length > BOT_STREAM_URL_MAX) return false;
  try {
    const parsed = new URL(text);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeActivityText(value: unknown, fallback: string): string {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return fallback;
  return text.slice(0, BOT_ACTIVITY_TEXT_MAX);
}

export function createDefaultBotPresence(): IBotPresence {
  return { ...DEFAULT_BOT_PRESENCE };
}

/**
 * يحوّل مستند إعدادات مخزّن (أو غائباً) إلى إعدادات حضور كاملة وآمنة —
 * متوافق مع المستندات القديمة/الناقصة ويرجع للسلوك الافتراضي عند أي حقل غير صالح.
 */
export function resolveBotPresence(doc?: Partial<IBotPresence> | null): IBotPresence {
  const raw = (doc ?? {}) as Partial<IBotPresence>;
  const activityType = isBotActivityType(raw.activityType)
    ? raw.activityType
    : DEFAULT_BOT_PRESENCE.activityType;
  const status = isBotStatus(raw.status) ? raw.status : DEFAULT_BOT_PRESENCE.status;
  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : true;
  const activityText = normalizeActivityText(
    raw.activityText,
    DEFAULT_BOT_PRESENCE.activityText
  );
  const streamUrl =
    activityType === "streaming" && isValidHttpUrl(raw.streamUrl)
      ? String(raw.streamUrl).trim()
      : null;

  return {
    id: BOT_PRESENCE_ID,
    enabled,
    activityType,
    activityText,
    streamUrl,
    status,
    updatedAt: typeof raw.updatedAt === "string" && raw.updatedAt ? raw.updatedAt : null,
    updatedBy: typeof raw.updatedBy === "string" && raw.updatedBy ? raw.updatedBy : null
  };
}

export type BotPresenceValidationResult =
  | { ok: true; value: IBotPresenceInput }
  | { ok: false; error: string };

/** تحقق من مدخلات نموذج الداشبورد وإرجاع نسخة منظّفة جاهزة للحفظ */
export function validateBotPresenceInput(raw: unknown): BotPresenceValidationResult {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "بيانات غير صالحة." };
  }
  const input = raw as Record<string, unknown>;
  if (typeof input.enabled !== "boolean") {
    return { ok: false, error: "قيمة تفعيل النشاط غير صالحة." };
  }
  const enabled = input.enabled;

  if (!isBotActivityType(input.activityType)) {
    return { ok: false, error: "نوع النشاط غير صالح." };
  }
  if (!isBotStatus(input.status)) {
    return { ok: false, error: "حالة البوت غير صالحة." };
  }

  const text = String(input.activityText ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (enabled && !text) {
    return { ok: false, error: "اكتب نص النشاط أولاً." };
  }
  if (text.length > BOT_ACTIVITY_TEXT_MAX) {
    return {
      ok: false,
      error: `نص النشاط يجب ألا يتجاوز ${BOT_ACTIVITY_TEXT_MAX} حرفاً.`
    };
  }

  const rawStreamUrl = String(input.streamUrl ?? "").trim();
  let streamUrl = "";
  if (input.activityType === "streaming" && enabled) {
    if (!isValidHttpUrl(rawStreamUrl)) {
      return {
        ok: false,
        error: "رابط البث مطلوب ويجب أن يبدأ بـ http:// أو https:// (مثل رابط Twitch أو YouTube)."
      };
    }
    streamUrl = rawStreamUrl;
  }

  return {
    ok: true,
    value: {
      enabled,
      activityType: input.activityType,
      activityText: text || DEFAULT_BOT_PRESENCE.activityText,
      streamUrl,
      status: input.status
    }
  };
}
