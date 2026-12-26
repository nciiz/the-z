import { EmbedBuilder, Message } from "discord.js";
import { IGuildConfig, StreakUser } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { getGuildConfig } from "../../utils/guildConfig";
import { logError } from "../../utils/logger";

const HOUR = 3_600_000;
const busy = new Set<string>();

const card = (title: string, color: number, lines: string[]) =>
  new EmbedBuilder().setColor(color).setTitle(title).setDescription(lines.join("\n"));

/** اليوم حسب توقيت السيرفر (YYYY-MM-DD) */
const dayKey = (now: number, offset: number) => new Date(now + offset * HOUR).toISOString().slice(0, 10);

/** يحتسب الصورة أو الستيكر في روم الستريك مرة واحدة باليوم */
export async function handleStreakMessage(message: Message, config: IGuildConfig): Promise<void> {
  const settings = config.streak;
  if (!settings?.enabled || message.channelId !== settings.channelId || !message.guild) return;
  const valid = message.stickers.size > 0 || message.attachments.some((a) => !!a.contentType?.startsWith("image/"));
  if (!valid) return;

  const guildId = message.guild.id;
  const userId = message.author.id;
  const key = `${guildId}:${userId}`;
  if (busy.has(key)) return;
  busy.add(key);
  try {
    const now = Date.now();
    const today = dayKey(now, settings.utcOffset);
    const record = await StreakUser.findOne({ guildId, userId });
    const reply = (embed: EmbedBuilder) =>
      message.reply({ embeds: [embed.setThumbnail(message.author.displayAvatarURL())], allowedMentions: { parse: [] } });

    if (record?.lastDay === today && record.count > 0) {
      await reply(card("الستريك محدث بالفعل", 0xf0b132, [
        "تم تحديث الستريك خلال هذا اليوم", `<@${userId}>`, `الستريك الحالي: **${record.count}**`
      ]));
      return;
    }

    // انتهت المهلة قبل أن يمر الفحص الدوري
    const expired = !!record && record.count > 0 && now - record.lastAt >= settings.failAfterHours * HOUR;
    const shieldsUsed = record?.shieldsUsed ?? 0;
    const useShield = expired && shieldsUsed < settings.shields;
    const count = !record || (expired && !useShield) ? 1 : record.count + 1;
    const used = count === 1 ? 0 : shieldsUsed + (useShield ? 1 : 0);

    await StreakUser.findOneAndUpdate(
      { guildId, userId },
      { $set: { count, best: Math.max(count, record?.best ?? 0), shieldsUsed: used, lastDay: today, lastAt: now, reminded: false } },
      { upsert: true }
    );
    const lines = [`<@${userId}>`, `الستريك: **${count}**`];
    if (settings.shields > 0) lines.push(`الحمايات المتبقية: **${Math.max(settings.shields - used, 0)}**`);
    await reply(card("تم تحديث الستريك", 0x23a55a, lines));
  } catch (err) {
    logError("streak/message", err);
  } finally {
    busy.delete(key);
  }
}

/** فحص دوري: يرسل التذكير، ويستهلك حماية أو يُفشل الستريك */
async function sweepGuild(client: ExtendedClient, guildId: string): Promise<void> {
  const settings = (await getGuildConfig(client, guildId)).streak;
  if (!settings?.enabled || !settings.channelId) return;
  const channel = await client.channels.fetch(settings.channelId).catch(() => null);
  if (!channel?.isTextBased() || !("send" in channel)) return;

  const now = Date.now();
  const remind: { userId: string; hours: number; count: number }[] = [];
  const failed: { userId: string; count: number }[] = [];

  for (const r of await StreakUser.find({ guildId }).lean()) {
    if (r.count <= 0) continue;
    const idle = now - r.lastAt;
    const filter = { guildId, userId: r.userId };
    if (idle >= settings.failAfterHours * HOUR) {
      if (r.shieldsUsed < settings.shields) {
        await StreakUser.findOneAndUpdate(filter, { $set: { shieldsUsed: r.shieldsUsed + 1, lastAt: now, reminded: false } });
      } else {
        await StreakUser.findOneAndUpdate(filter, { $set: { count: 0, shieldsUsed: 0, reminded: false } });
        failed.push({ userId: r.userId, count: r.count });
      }
    } else if (!r.reminded && idle >= settings.reminderAfterHours * HOUR) {
      await StreakUser.findOneAndUpdate(filter, { $set: { reminded: true } });
      remind.push({ userId: r.userId, count: r.count, hours: Math.ceil((settings.failAfterHours * HOUR - idle) / HOUR) });
    }
  }

  // 20 عضو بالرسالة الواحدة حتى لا نتجاوز حدود ديسكورد
  for (let i = 0; i < remind.length; i += 20) {
    const part = remind.slice(i, i + 20);
    await channel.send({
      content: part.map((m) => `<@${m.userId}>`).join(" "),
      embeds: [card("تذكير الستريك", 0xf23f43, part.map((m) => `<@${m.userId}> الستريك **${m.count}** وباقي ${m.hours} ساعة`))],
      allowedMentions: { users: part.map((m) => m.userId) }
    });
  }
  for (let i = 0; i < failed.length; i += 20) {
    await channel.send({
      embeds: [card("فشل الستريك", 0xda373c, failed.slice(i, i + 20).map((m) => `<@${m.userId}> خسر ستريك **${m.count}**`))],
      allowedMentions: { parse: [] }
    });
  }

  const guildName = client.guilds.cache.get(guildId)?.name ?? "السيرفر";
  for (const m of failed) {
    // قد يكون الخاص مغلقاً عند العضو
    const user = await client.users.fetch(m.userId).catch(() => null);
    await user?.send({
      embeds: [card("فشل الستريك", 0xda373c, [
        `انتهى الستريك الخاص بك في **${guildName}** عند **${m.count}**`,
        `أرسل صورة أو ستيكر في <#${settings.channelId}> لتبدأ من جديد`
      ])]
    }).catch(() => null);
  }
}

export function startStreakScheduler(client: ExtendedClient): void {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      for (const guildId of client.guilds.cache.keys()) {
        await sweepGuild(client, guildId).catch((err) => logError("streak/sweep", err));
      }
    } finally {
      running = false;
    }
  }, 5 * 60_000);
}
