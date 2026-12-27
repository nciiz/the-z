import {
  FREE_GAMES_POLL_INTERVAL_MS,
  FreeGameOffer,
  GuildConfig,
  FreeGamePost,
  buildFreeGameMessage,
  fetchFreeGameOffers,
  resolveFreeGamesConfig,
  IFreeGamesConfig
} from "@thez/shared";
import { expireFreeGamePosts } from "./expiry";
import { ExtendedClient } from "../../client";
import { getGuildConfig, invalidateGuildConfigCache } from "../../utils/guildConfig";
import { logError, logInfo } from "../../utils/logger";
import { recordDbWrite } from "../../utils/metrics";

const SEEN_RETENTION_MS = 48 * 60 * 60_000;
const MAX_SEEN_ENTRIES = 500;

let polling = false;

function capSeenEntries(
  entries: { key: string; at: string }[]
): { key: string; at: string }[] {
  if (entries.length <= MAX_SEEN_ENTRIES) return entries;
  return [...entries]
    .sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))
    .slice(0, MAX_SEEN_ENTRIES);
}

async function resolveTextChannel(guild: any, channelId: string): Promise<any | null> {
  let channel = guild.channels?.cache?.get?.(channelId) ?? null;
  if (!channel && typeof guild.channels?.fetch === "function") {
    channel = await guild.channels.fetch(channelId).catch(() => null);
  }
  if (!channel) return null;
  if (typeof channel.isTextBased === "function" && !channel.isTextBased()) return null;
  if (typeof channel.send !== "function") return null;
  return channel;
}

async function processGuild(
  client: ExtendedClient,
  guildId: string,
  config: IFreeGamesConfig,
  embedColor: string | undefined,
  offers: FreeGameOffer[],
  nowMs: number
): Promise<void> {
  const minWorth = Number.isFinite(config.minWorthUsd) ? Math.max(0, config.minWorthUsd) : 0;
  const filtered = offers.filter((offer) => (offer.originalPriceUsd ?? 0) >= minWorth);
  const nowIso = new Date(nowMs).toISOString();
  const firstRun = !config.initialized;

  const seen = new Map<string, string>();
  for (const entry of config.seenOffers) seen.set(entry.key, entry.at);

  const activeKeys = new Set(filtered.map((offer) => offer.key));
  for (const offer of filtered) {
    if (seen.has(offer.key)) seen.set(offer.key, nowIso);
  }

  let lastPostedAt = config.lastPostedAt;

  if (firstRun) {
    // أول تشغيل: نسجّل العروض النشطة الحالية كخط أساس دون إغراق القناة
    for (const offer of filtered) seen.set(offer.key, nowIso);
  } else {
    const newOffers = filtered.filter((offer) => !seen.has(offer.key));
    if (newOffers.length > 0) {
      const guild = client.guilds.cache.get(guildId);
      if (!guild) return;
      const channel = await resolveTextChannel(guild, config.channelId!);
      if (!channel) {
        logError(
          `freeGames/channel/${guildId}`,
          new Error(`القناة ${config.channelId} غير متاحة لإرسال إشعارات الألعاب المجانية`)
        );
        return;
      }
      // الأقدم أولاً حتى تصل الإشعارات بترتيب رصدها
      const ordered = [...newOffers].sort(
        (a, b) =>
          (Date.parse(a.publishedAt ?? a.startsAt ?? "") || 0) -
          (Date.parse(b.publishedAt ?? b.startsAt ?? "") || 0)
      );
      for (const offer of ordered) {
        try {
          const payload = buildFreeGameMessage(offer, {
            colorHex: embedColor,
            mentionRoleId: config.mentionRoleId
          });
          const sent = await channel.send(payload as any);
          // فشل التتبع لا يجب أن يعيد نشر العرض
          await FreeGamePost.create({
            guildId, channelId: channel.id, messageId: sent.id, key: offer.key,
            imageUrl: offer.imageUrl, endsAt: offer.endsAt, missed: 0
          }).catch((err: unknown) => logError("freeGames/track", err));
          seen.set(offer.key, nowIso);
          lastPostedAt = nowIso;
          logInfo("freeGames/post", `تم نشر عرض ${offer.title} (${offer.store}) في ${guildId}`);
        } catch (err) {
          logError(`freeGames/send/${guildId}`, err);
        }
      }
    }
  }

  const pruned = Array.from(seen.entries())
    .filter(([key, at]) => {
      if (activeKeys.has(key)) return true;
      const ts = Date.parse(at);
      return !Number.isNaN(ts) && nowMs - ts < SEEN_RETENTION_MS;
    })
    .map(([key, at]) => ({ key, at }));

  const nextConfig: IFreeGamesConfig = {
    ...config,
    initialized: true,
    lastCheckAt: nowIso,
    lastPostedAt,
    seenOffers: capSeenEntries(pruned)
  };

  recordDbWrite();
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { freeGames: nextConfig } });
  invalidateGuildConfigCache(client, guildId);
}

/**
 * فحص دوري مركزي: يجلب عروض الألعاب المجانية الحقيقية مرة واحدة لكل دورة،
 * ثم يقارنها بعروض كل سيرفر (المحفوظة في GuildConfig) ويرسل الجديد فقط.
 */
export async function pollFreeGames(client: ExtendedClient): Promise<void> {
  if (polling) return;
  polling = true;
  try {
    const { offers, errors } = await fetchFreeGameOffers({ timeoutMs: 15_000 });
    for (const error of errors) logError("freeGames/fetch", new Error(error));
    // تعليم العروض المنتهية قبل نشر الجديد
    await expireFreeGamePosts(client, offers, errors.length === 0 && offers.length > 0)
      .catch((err) => logError("freeGames/expire", err));
    if (errors.length > 0 && offers.length === 0) return;

    const nowMs = Date.now();
    for (const guild of client.guilds.cache.values()) {
      try {
        const guildConfig = await getGuildConfig(client, guild.id);
        const freeGames = resolveFreeGamesConfig(guildConfig);
        if (!freeGames.enabled || !freeGames.channelId) continue;
        await processGuild(
          client,
          guild.id,
          freeGames,
          guildConfig.embedColor,
          offers,
          nowMs
        );
      } catch (err) {
        logError(`freeGames/guild/${guild.id}`, err);
      }
    }
  } finally {
    polling = false;
  }
}

export { FREE_GAMES_POLL_INTERVAL_MS };
