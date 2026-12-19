"use server";

import { revalidatePath } from "next/cache";
import {
  GuildConfig,
  buildFreeGameMessage,
  fetchFreeGameOffers,
  resolveFreeGamesConfig
} from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { logAction, logError } from "@/lib/logger";
import { sendChannelMessage } from "@/lib/discord";

export interface FreeGamesConfigInput {
  enabled: boolean;
  channelId: string;
  mentionRoleId: string;
  minWorthUsd: number;
}

const clampWorth = (value: number) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(10000, Math.max(0, Math.round(num * 100) / 100));
};

export async function saveFreeGamesConfig(guildId: string, data: FreeGamesConfigInput) {
  try {
    const session = await requireGuildAdmin(guildId);
    await ensureDb();

    const existing = await GuildConfig.findOne({ guildId }).lean();
    const prev = resolveFreeGamesConfig(existing as any);
    const enabled = Boolean(data.enabled);
    const channelId = data.channelId ? String(data.channelId) : null;
    const mentionRoleId = data.mentionRoleId ? String(data.mentionRoleId) : null;
    const minWorthUsd = clampWorth(data.minWorthUsd);

    const freeGames = {
      ...prev,
      enabled,
      channelId,
      mentionRoleId,
      minWorthUsd,
      // عند التفعيل لأول مرة نبني خط أساس للعروض الحالية دون إرسال قديم
      initialized: enabled && !prev.enabled ? false : prev.initialized
    };

    await GuildConfig.findOneAndUpdate(
      { guildId },
      { $set: { freeGames } },
      { upsert: true }
    );

    logAction({
      label: "free-games/save",
      guildId,
      userId: (session.user as any).id,
      userName: session.user?.name ?? undefined,
      action: "حفظ إعدادات الألعاب المجانية",
      details: { enabled, channelId, mentionRoleId, minWorthUsd }
    });

    revalidatePath(`/dashboard/${guildId}/free-games`);
  } catch (error) {
    logError("free-games/save", error);
    throw error;
  }
}

export async function sendCurrentFreeGames(
  guildId: string
): Promise<{ sent: number; active: number }> {
  try {
    const session = await requireGuildAdmin(guildId);
    await ensureDb();

    const existing = await GuildConfig.findOne({ guildId }).lean();
    const prev = resolveFreeGamesConfig(existing as any);
    if (!prev.channelId) {
      throw new Error("حدد قناة الإرسال واحفظ الإعدادات أولاً.");
    }

    const { offers, errors } = await fetchFreeGameOffers({ timeoutMs: 15_000 });
    const active = offers.filter(
      (offer) => (offer.originalPriceUsd ?? 0) >= prev.minWorthUsd
    );
    if (active.length === 0) {
      throw new Error(
        errors.length > 0
          ? `تعذر جلب العروض من المصادر: ${errors[0]}`
          : "لا توجد عروض ألعاب مجانية نشطة حالياً."
      );
    }

    const newest = [...active]
      .sort(
        (a, b) =>
          (Date.parse(b.publishedAt ?? b.startsAt ?? "") || 0) -
            (Date.parse(a.publishedAt ?? a.startsAt ?? "") || 0) ||
          (b.originalPriceUsd ?? 0) - (a.originalPriceUsd ?? 0)
      )
      .slice(0, 5);

    let sent = 0;
    for (const offer of newest) {
      const payload = buildFreeGameMessage(offer, {
        colorHex: existing?.embedColor,
        mentionRoleId: null
      });
      const result = await sendChannelMessage(prev.channelId, payload);
      if (!result.ok) {
        throw new Error(
          `تعذر إرسال الرسالة (HTTP ${result.status}) — تأكد أن البوت يملك صلاحية إرسال الرسائل في القناة.`
        );
      }
      sent++;
    }

    const nowIso = new Date().toISOString();
    const seen = new Map<string, string>();
    for (const entry of prev.seenOffers) seen.set(entry.key, entry.at);
    for (const offer of active) seen.set(offer.key, nowIso);

    const nextConfig = {
      ...prev,
      initialized: true,
      lastCheckAt: nowIso,
      lastPostedAt: nowIso,
      seenOffers: Array.from(seen.entries())
        .map(([key, at]) => ({ key, at }))
        .sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))
        .slice(0, 500)
    };

    await GuildConfig.findOneAndUpdate({ guildId }, { $set: { freeGames: nextConfig } });

    logAction({
      label: "free-games/send-now",
      guildId,
      userId: (session.user as any).id,
      userName: session.user?.name ?? undefined,
      action: "إرسال أحدث عروض الألعاب المجانية النشطة",
      details: { sent, active: active.length, channelId: prev.channelId }
    });

    revalidatePath(`/dashboard/${guildId}/free-games`);
    return { sent, active: active.length };
  } catch (error) {
    logError("free-games/send-now", error);
    throw error;
  }
}
