"use server";

import { revalidatePath } from "next/cache";
import {
  BOT_PRESENCE_ID,
  BotPresence,
  validateBotPresenceInput,
  type IBotPresenceInput
} from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { logAction, logError } from "@/lib/logger";

/**
 * حفظ نشاط البوت/حالته من الداشبورد — إعداد عالمي واحد لحساب البوت كله.
 * البوت يقرأ المستند دورياً (كل ~10 ثوانٍ) ويطبّق الحضور على Discord.
 */
export async function saveBotPresence(
  guildId: string,
  input: IBotPresenceInput
): Promise<{ updatedAt: string }> {
  try {
    const session = await requireGuildAdmin(guildId);
    await ensureDb();

    const result = validateBotPresenceInput(input);
    if (!result.ok) throw new Error(result.error);
    const value = result.value;
    const nowIso = new Date().toISOString();
    const userId = String((session.user as any)?.id ?? "") || null;

    await BotPresence.findOneAndUpdate(
      { id: BOT_PRESENCE_ID },
      {
        $set: {
          id: BOT_PRESENCE_ID,
          enabled: value.enabled,
          activityType: value.activityType,
          activityText: value.activityText,
          streamUrl: value.streamUrl || null,
          status: value.status,
          updatedAt: nowIso,
          updatedBy: userId
        }
      },
      { upsert: true }
    );

    logAction({
      label: "bot-presence/save",
      guildId,
      userId: userId ?? "unknown",
      userName: session.user?.name ?? undefined,
      action: "تعديل نشاط البوت وحالته",
      details: {
        enabled: value.enabled,
        status: value.status,
        activityType: value.activityType,
        activityText: value.activityText,
        streamUrl: value.streamUrl || null
      }
    });

    revalidatePath(`/dashboard/${guildId}/bot-presence`);
    return { updatedAt: nowIso };
  } catch (error) {
    logError("bot-presence/save", error);
    throw error;
  }
}
