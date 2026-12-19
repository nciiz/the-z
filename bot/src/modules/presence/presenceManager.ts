import { ActivityType, type PresenceData } from "discord.js";
import {
  BOT_PRESENCE_ID,
  BotPresence,
  resolveBotPresence,
  type BotActivityType,
  type IBotPresence
} from "@thez/shared";
import { ExtendedClient } from "../../client";
import { logError, logInfo } from "../../utils/logger";

/** كل كم يُقرأ إعداد الحضور من قاعدة البيانات ويُطبّق عند تغيّره */
export const BOT_PRESENCE_POLL_INTERVAL_MS = 10_000;

const ACTIVITY_TYPE_MAP: Record<Exclude<BotActivityType, "custom">, ActivityType> = {
  playing: ActivityType.Playing,
  streaming: ActivityType.Streaming,
  listening: ActivityType.Listening,
  watching: ActivityType.Watching,
  competing: ActivityType.Competing
};

const ACTIVITY_LABELS: Record<BotActivityType, string> = {
  playing: "Playing",
  streaming: "Streaming",
  listening: "Listening",
  watching: "Watching",
  competing: "Competing",
  custom: "Custom Status"
};

/** يبني كائن الحضور الذي يفهمه discord.js من إعدادات البوت المحفوظة */
export function buildBotPresenceData(
  config?: Partial<IBotPresence> | null
): PresenceData {
  const resolved = resolveBotPresence(config);
  const data: PresenceData = { status: resolved.status };

  if (!resolved.enabled) {
    data.activities = [];
    return data;
  }

  if (resolved.activityType === "custom") {
    data.activities = [
      {
        name: "Custom Status",
        state: resolved.activityText,
        type: ActivityType.Custom
      }
    ];
    return data;
  }

  // بث بدون رابط صالح (مستند قديم/تالف) يرجع إلى Watching حتى لا يُرفض الحضور
  if (resolved.activityType === "streaming" && !resolved.streamUrl) {
    data.activities = [
      { name: resolved.activityText, type: ActivityType.Watching }
    ];
    return data;
  }

  const type = ACTIVITY_TYPE_MAP[resolved.activityType];
  data.activities = [
    resolved.activityType === "streaming"
      ? { name: resolved.activityText, type, url: resolved.streamUrl! }
      : { name: resolved.activityText, type }
  ];
  return data;
}

let lastAppliedSignature: string | null = null;
let lastAppliedUserId: string | null = null;

/**
 * يطبّق الحضور على عميل البوت. يتخطى الطلب إن لم يتغير شيء منذ آخر تطبيق
 * (إلا عند force — يُستخدم عند الـ ready لإعادة التطبيق بعد الاتصال).
 */
export async function applyBotPresence(
  client: ExtendedClient,
  config?: Partial<IBotPresence> | null,
  options: { force?: boolean } = {}
): Promise<boolean> {
  const user = client.user;
  if (!user) return false;

  const data = buildBotPresenceData(config);
  const signature = JSON.stringify(data);
  const userId = user.id ?? user.tag ?? "bot";
  if (!options.force && signature === lastAppliedSignature && userId === lastAppliedUserId) {
    return false;
  }

  user.setPresence(data);
  lastAppliedSignature = signature;
  lastAppliedUserId = userId;

  const resolved = resolveBotPresence(config);
  logInfo(
    "presence",
    resolved.enabled
      ? `تم تحديث حالة البوت: ${resolved.status} | ${ACTIVITY_LABELS[resolved.activityType]} ${resolved.activityText}`
      : `تم تحديث حالة البوت: ${resolved.status} | بدون نشاط`
  );
  return true;
}

/** يقرأ الإعداد المحفوظ من قاعدة البيانات ويطبّقه على البوت */
export async function syncBotPresence(
  client: ExtendedClient,
  options: { force?: boolean; fallbackOnError?: boolean } = {}
): Promise<boolean> {
  try {
    const doc = await BotPresence.findOne({ id: BOT_PRESENCE_ID }).lean();
    return await applyBotPresence(client, doc as Partial<IBotPresence> | null, options);
  } catch (err) {
    logError("presence/load", err);
    if (options.fallbackOnError) {
      // عند تعذّر القراءة وقت الإقلاع نطبّق الافتراضي حتى لا يختفي النشاط
      return applyBotPresence(client, resolveBotPresence(null), options);
    }
    return false;
  }
}

/** مهمة المجدول الدورية: مزامنة حالة البوت مع ما حُفظ من الداشبورد */
export async function pollBotPresence(client: ExtendedClient): Promise<void> {
  await syncBotPresence(client);
}

/** للاختبار فقط: تصفير حالة الكاش الداخلي */
export function resetPresenceCacheForTests(): void {
  lastAppliedSignature = null;
  lastAppliedUserId = null;
}
