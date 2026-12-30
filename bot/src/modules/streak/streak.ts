import { logEvent } from "../logging/logger";
import { AttachmentBuilder, EmbedBuilder, Message } from "discord.js";
import { IGuildConfig, StreakUser } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { getGuildConfig } from "../../utils/guildConfig";
import { logError } from "../../utils/logger";
import { ICONS } from "./icons";

const HOUR = 3_600_000;
const busy = new Set<string>();

type Icon = keyof typeof ICONS;

/** رسالة بأيقونة بجانب العنوان، مع أيقونة الحماية في التذييل عند الحاجة */
function card(icon: Icon, title: string, color: number, lines: string[], shieldsLeft?: number) {
  const file = (name: Icon) => new AttachmentBuilder(Buffer.from(ICONS[name], "base64"), { name: `${name}.png` });
  const embed = new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: title, iconURL: `attachment://${icon}.png` })
    .setDescription(lines.join("\n"));
  const files = [file(icon)];
  if (shieldsLeft !== undefined) {
    embed.setFooter({ text: `الحمايات المتبقية: ${shieldsLeft}`, iconURL: "attachment://shield.png" });
    files.push(file("shield"));
  }
  return { embeds: [embed], files };
}

/** اليوم حسب توقيت السيرفر (YYYY-MM-DD) */
const dayKey = (now: number, offset: number) => new Date(now + offset * HOUR).toISOString().slice(0, 10);

/** يحتسب الصورة أو الستيكر في روم الستريك مرة واحدة باليوم */
export async function handleStreakMessage(message: Message, config: IGuildConfig): Promise<void> {
  const settings = config.streak;
  if (!settings?.enabled || message.channelId !== settings.channelId || !message.guild) return;
  const valid = message.stickers.size > 0 || message.attachments.some((a) =>
    !!a.contentType?.startsWith("image/") || (!!settings.allowVideo && !!a.contentType?.startsWith("video/")));
  if (!valid) {
    if (settings.deleteText) await message.delete().catch(() => null);
    return;
  }

  const guildId = message.guild.id;
  const userId = message.author.id;
  const key = `${guildId}:${userId}`;
  if (busy.has(key)) return;
  busy.add(key);
  try {
    const now = Date.now();
    const today = dayKey(now, settings.utcOffset);
    const record = await StreakUser.findOne({ guildId, userId });
    const reply = (payload: ReturnType<typeof card>) => {
      payload.embeds[0].setThumbnail(message.author.displayAvatarURL());
      return message.reply({ ...payload, allowedMentions: { parse: [] } });
    };

    if (record?.lastDay === today && record.count > 0) {
      await reply(card("already", "الستريك محدث بالفعل", 0xf0b132, [
        "تم تحديث الستريك خلال هذا اليوم", `<@${userId}>`, `الستريك الحالي: **${record.count}**`
      ]));
      return;
    }

    // انتهت المهلة قبل أن يمر الفحص الدوري
    const expired = !!record && record.count > 0 && now - record.lastAt >= settings.failAfterHours * HOUR;
    const shieldsUsed = record?.shieldsUsed ?? 0;
    const useShield = expired && shieldsUsed < settings.shields;
    const count = !record || (expired && !useShield) ? 1 : record.count + 1;
    let used = count === 1 ? 0 : shieldsUsed + (useShield ? 1 : 0);
    // استرجاع حماية كل عدد من الأيام
    if (settings.shieldEvery && used > 0 && count % settings.shieldEvery === 0) used--;

    await StreakUser.findOneAndUpdate(
      { guildId, userId },
      { $set: { count, best: Math.max(count, record?.best ?? 0), shieldsUsed: used, lastDay: today, lastAt: now, reminded: false } },
      { upsert: true }
    );
    const left = settings.shields > 0 ? Math.max(settings.shields - used, 0) : undefined;
    await reply(card("updated", settings.successTitle || "تم تحديث الستريك", 0x23a55a, [`<@${userId}>`, `الستريك: **${count}**`], left));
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
  const shielded: { userId: string; count: number; left: number }[] = [];

  for (const r of await StreakUser.find({ guildId }).lean()) {
    if (r.count <= 0) continue;
    const idle = now - r.lastAt;
    const filter = { guildId, userId: r.userId };
    if (idle >= settings.failAfterHours * HOUR) {
      if (r.shieldsUsed < settings.shields) {
        await StreakUser.findOneAndUpdate(filter, { $set: { shieldsUsed: r.shieldsUsed + 1, lastAt: now, reminded: false } });
        shielded.push({ userId: r.userId, count: r.count, left: settings.shields - r.shieldsUsed - 1 });
      } else {
        await StreakUser.findOneAndUpdate(filter, { $set: { count: 0, shieldsUsed: 0, reminded: false } });
        failed.push({ userId: r.userId, count: r.count });
        await logEvent(client, guildId, "streak", "فشل ستريك", [`العضو: <@${r.userId}>`, `وصل إلى: **${r.count}**`], 0xda373c, { targetId: r.userId });
      }
    } else if (!r.reminded && idle >= settings.reminderAfterHours * HOUR) {
      await StreakUser.findOneAndUpdate(filter, { $set: { reminded: true } });
      remind.push({ userId: r.userId, count: r.count, hours: Math.ceil((settings.failAfterHours * HOUR - idle) / HOUR) });
    }
  }

  // استهلاك الحماية يُعلن حتى لا يبدو أن المهلة تعود من نفسها
  for (let i = 0; i < shielded.length; i += 20) {
    await channel.send({
      ...card("shield", "استُخدمت حماية", 0x6d7483, shielded.slice(i, i + 20).map((m) => `<@${m.userId}> بقي الستريك **${m.count}** والحمايات المتبقية ${m.left}`)),
      allowedMentions: { parse: [] }
    });
  }

  // 20 عضو بالرسالة الواحدة حتى لا نتجاوز حدود ديسكورد
  for (let i = 0; i < remind.length; i += 20) {
    const part = remind.slice(i, i + 20);
    await channel.send({
      content: part.map((m) => `<@${m.userId}>`).join(" "),
      ...card("reminder", "تذكير الستريك", 0x4263d6, part.map((m) => `<@${m.userId}> الستريك **${m.count}** وباقي ${m.hours} ساعة`)),
      allowedMentions: { users: part.map((m) => m.userId) }
    });
  }
  for (let i = 0; settings.announceFail !== false && i < failed.length; i += 20) {
    await channel.send({
      ...card("failed", "فشل الستريك", 0xda373c, failed.slice(i, i + 20).map((m) => `<@${m.userId}> خسر ستريك **${m.count}**`)),
      allowedMentions: { parse: [] }
    });
  }

  const guildName = client.guilds.cache.get(guildId)?.name ?? "السيرفر";
  for (const m of settings.dmOnFail === false ? [] : failed) {
    // قد يكون الخاص مغلقاً عند العضو
    const user = await client.users.fetch(m.userId).catch(() => null);
    await user?.send(card("failed", "فشل الستريك", 0xda373c, [
      `انتهى الستريك الخاص بك في **${guildName}** عند **${m.count}**`,
      settings.failMessage || `أرسل صورة أو ستيكر في <#${settings.channelId}> لتبدأ من جديد`
    ])).catch(() => null);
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
