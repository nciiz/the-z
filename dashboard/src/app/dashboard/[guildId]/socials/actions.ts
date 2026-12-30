"use server";

import { GuildConfig, ISocialSubscription } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";

/** يحول رابط أو @اسم قناة يوتيوب إلى معرف UC */
async function youtubeId(input: string): Promise<string | null> {
  const direct = input.match(/UC[\w-]{22}/)?.[0];
  if (direct) return direct;
  // يقبل @الاسم أو رابط القناة أو اليوزر وحده
  const name = input.match(/@([\w.-]+)/)?.[1] ?? (/^[\w.-]{3,30}$/.test(input) ? input : null);
  if (!name) return null;
  const handle = `@${name}`;
  const res = await fetch(`https://www.youtube.com/${handle}`, {
    cache: "no-store", headers: { "Accept-Language": "en", Cookie: "CONSENT=YES+1" }, signal: AbortSignal.timeout(10_000)
  }).catch(() => null);
  if (!res?.ok) return null;
  return (await res.text()).match(/"externalId":"(UC[\w-]{22})"/)?.[1] ?? null;
}

export async function saveSocials(guildId: string, rows: ISocialSubscription[]): Promise<{ ok: boolean; message: string; rows?: ISocialSubscription[] }> {
  await requireGuildAdmin(guildId);
  if (rows.length > 10) return { ok: false, message: "الحد الأقصى 10 اشتراكات" };
  const clean: ISocialSubscription[] = [];
  for (const [i, row] of rows.entries()) {
    const fail = (reason: string) => ({ ok: false, message: `الاشتراك ${i + 1}: ${reason}` });
    if (!["kick", "youtube"].includes(row.platform)) return fail("منصة غير صحيحة");
    if (!/^\d{17,20}$/.test(row.channelId)) return fail("اختر الروم");
    const raw = String(row.source).trim();
    const source = row.platform === "kick"
      ? raw.replace(/^https?:\/\/(www\.)?kick\.com\//i, "").replace(/[/?].*$/, "").toLowerCase()
      : await youtubeId(raw);
    if (!source || !/^[\w-]{2,30}$/.test(source)) return fail(row.platform === "kick" ? "اسم قناة Kick غير صحيح" : "تعذر إيجاد القناة، ضع معرف القناة الذي يبدأ بـ UC");
    clean.push({ platform: row.platform, source, channelId: row.channelId, roleId: /^\d{17,20}$/.test(row.roleId) ? row.roleId : "", message: String(row.message ?? "").slice(0, 300),
      enabled: row.enabled !== false, linkButton: row.linkButton !== false,
      title: String(row.title ?? "").slice(0, 80), color: /^#[0-9a-f]{6}$/i.test(row.color ?? "") ? row.color : "" });
  }
  await ensureDb();
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { socials: clean } }, { upsert: true });
  // البوت والداشبورد على نفس الاستضافة، فنجرب هل Kick يسمح بالوصول منها
  const kick = clean.find((r) => r.platform === "kick");
  if (kick) {
    const res = await fetch(`https://kick.com/api/v2/channels/${kick.source}`, { cache: "no-store", headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8_000) }).catch(() => null);
    if (!res?.ok) return { ok: false, rows: clean, message: res?.status === 404 ? `تم الحفظ، لكن قناة Kick باسم ${kick.source} غير موجودة` : `تم الحفظ، لكن Kick رفض الاتصال من الاستضافة (${res?.status ?? "بدون رد"}) فقد لا تصل إشعاراته` };
  }
  return { ok: true, message: "تم الحفظ", rows: clean };
}
