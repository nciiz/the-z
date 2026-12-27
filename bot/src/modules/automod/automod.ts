import { EmbedBuilder, GuildMember, Message, PermissionsBitField } from "discord.js";
import { IGuildConfig, Warning } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { sendLog } from "../logging/logger";
import { logError } from "../../utils/logger";
import { recordModerationLog } from "../moderation/auditLog";

/** يسجل عقوبة الرقابة التلقائية في سجل الإشراف (لا يكسر التطبيق عند فشل الكتابة) */
async function recordAutoPunishment(
  client: ExtendedClient,
  member: GuildMember,
  punishment: string,
  reason: string,
  timeoutDuration?: number
): Promise<void> {
  await recordModerationLog({
    guildId: member.guild.id,
    userId: member.id,
    moderatorId: client.user?.id ?? "AutoMod",
    action: punishment === "delete" ? "auto" : `auto:${punishment}`,
    reason,
    ...(timeoutDuration ? { durationMinutes: timeoutDuration } : {})
  });
}

const INVITE_REGEX = /(discord\.gg\/|discord(?:app)?\.com\/invite\/)[a-z0-9-]+/i;
const LINK_REGEX = /https?:\/\/\S+/i;

/**
 * هل العضو مستثنى من فحص الروابط تحديدًا؟
 * تُقرأ قائمة `linkExemptRoleIds` من اللوحة، وهي تعفي من antiLink/antiInvite فقط —
 * أما `whitelistRoleIds` فتعفي من كل أنظمة الرقابة (تُفحص قبل هذه الدالة).
 */
export function isLinkExempt(
  memberRoleIds: readonly string[],
  automod: Pick<IGuildConfig["automod"], "linkExemptRoleIds">
): boolean {
  const exemptRoleIds = automod.linkExemptRoleIds ?? [];
  if (!exemptRoleIds.length || !memberRoleIds.length) return false;
  return exemptRoleIds.some((roleId) => memberRoleIds.includes(roleId));
}

/** يتتبّع طوابع زمن رسائل كل عضو في كل سيرفر لغرض كشف السبام (مفتاح: guildId:userId) */
const spamTracker = new Map<string, number[]>();

/** يحذف مفاتيح spam التي لم تعد أي رسالة فيها ضمن النافذة (منع نمو غير محدود) */
function pruneStaleSpamKeys(cutoff: number): void {
  for (const [key, timestamps] of spamTracker) {
    const last = timestamps[timestamps.length - 1];
    if (last === undefined || last < cutoff) spamTracker.delete(key);
  }
}

type ViolationType =
  | "antiInvite"
  | "antiLink"
  | "badWords"
  | "antiCaps"
  | "antiRepeat"
  | "antiMention"
  | "antiSpam"
  | "punishments";

const VIOLATION_LABELS: Record<string, string> = {
  antiInvite: "نشر رابط دعوة ديسكورد",
  antiLink: "نشر رابط خارجي",
  badWords: "استخدام كلمة محظورة",
  antiCaps: "الإفراط في استخدام الأحرف الكبيرة",
  antiRepeat: "تكرار الأحرف بشكل مفرط",
  antiMention: "الإفراط في المنشنات",
  antiSpam: "إرسال رسائل متكررة بسرعة (سبام)"
};

const PUNISHMENT_LABELS: Record<string, string> = {
  delete: "حذف الرسالة فقط",
  warn: "تحذير",
  mute: "كتم مؤقت",
  kick: "طرد",
  ban: "حظر",
  timeout: "توقيف مؤقت"
};

/**
 * يفحص رسالة العضو حسب إعدادات الرقابة التلقائية للسيرفر، ويطبّق العقوبة المناسبة عند المخالفة.
 * يعيد true إن تمت معالجة الرسالة (حذف/عقوبة)، وعندها يجب على المستدعي التوقف عن أي معالجة إضافية.
 */
export async function handleAutoMod(
  client: ExtendedClient,
  message: Message,
  gConfig: IGuildConfig
): Promise<boolean> {
  if (!gConfig.automod?.enabled) return false;
  if (!message.guild) return false;

  const member =
    message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
  if (!member) return false;

  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return false;

  const automod = gConfig.automod;

  if (
    automod.whitelistRoleIds?.length &&
    member.roles.cache.hasAny(...automod.whitelistRoleIds)
  ) {
    return false;
  }

  if (automod.whitelistChannelIds?.includes(message.channelId)) {
    return false;
  }

  const content = message.content ?? "";
  let violation: ViolationType | null = null;

  // استثناء رقابة الروابط: مَن يحمل إحدى هذه الرتب لا يُعاقَب على الروابط،
  // لكنه يبقى خاضعًا لباقي الفحوصات (سبام/كلمات/كابس/تكرار/منشن).
  const memberRoleIds = member.roles.cache.map((role) => role.id);
  const linkExempt = isLinkExempt(memberRoleIds, automod);

  if (automod.antiInvite && !linkExempt && INVITE_REGEX.test(content)) {
    violation = "antiInvite";
  }

  if (!violation && automod.antiLink && !linkExempt && LINK_REGEX.test(content)) {
    violation = "antiLink";
  }

  if (!violation && automod.badWords?.length) {
    const normalizedContent = content.toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ");
    // حرفياً (الافتراضي): الكلمة أو العبارة مستقلة. مدمجة: حتى لو كانت داخل كلمة أخرى
    const padded = ` ${normalizedContent.trim()} `;
    const matched = automod.badWords.some((word) => {
      const normalized = word?.trim().toLowerCase().replace(/[\u064B-\u065F\u0670]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      if (!normalized) return false;
      return automod.badWordsMode === "contains" ? padded.includes(normalized) : padded.includes(` ${normalized} `);
    });
    if (matched) violation = "badWords";
  }

  if (!violation && automod.antiCaps?.enabled && content.length >= automod.antiCaps.minLength) {
    const letters = content.replace(/[^a-zA-Z]/g, "");
    if (letters.length > 0) {
      const upperCount = (content.match(/[A-Z]/g) ?? []).length;
      const percent = (upperCount / letters.length) * 100;
      if (percent >= automod.antiCaps.percentThreshold) {
        violation = "antiCaps";
      }
    }
  }

  if (!violation && automod.antiRepeat?.enabled) {
    const repeatRegex = new RegExp(`(.)\\1{${automod.antiRepeat.maxRepeats},}`, "iu");
    if (repeatRegex.test(content)) {
      violation = "antiRepeat";
    }
  }

  if (!violation && automod.antiMention?.enabled) {
    const mentionCount = message.mentions.users.size + message.mentions.roles.size;
    if (mentionCount > automod.antiMention.maxMentions) {
      violation = "antiMention";
    }
  }

  if (!violation && automod.antiSpam?.enabled) {
    const key = `${message.guild.id}:${message.author.id}`;
    const now = Date.now();
    const windowMs = automod.antiSpam.perSeconds * 1000;
    const timestamps = (spamTracker.get(key) ?? []).filter((t) => now - t < windowMs);
    timestamps.push(now);
    spamTracker.set(key, timestamps);
    // تنظيف دوري: منع نمو مفاتيح المستخدمين غير النشطين بلا حدود
    if (spamTracker.size % 64 === 0) pruneStaleSpamKeys(now - windowMs * 2);
    if (timestamps.length > automod.antiSpam.maxMessages) {
      violation = "antiSpam";
    }
  }

  if (!violation) return false;

  // Get specific punishment for this violation type, fallback to global punishment
  const specificPunishment = (automod as any).punishments?.[violation] || automod.punishment;
  
  // Get timeout duration for this violation type (in minutes)
  const timeoutDuration = (automod as any).timeoutDurations?.[violation] || 10; // default 10 minutes

  await message.delete().catch(() => null);
  await applyPunishment(client, member, specificPunishment, VIOLATION_LABELS[violation], automod.muteRoleId, timeoutDuration);

  // Build detailed log embed
  const embed = new EmbedBuilder()
    .setColor(0xed4245)
    .setTitle("🛡️ Auto-Mod Violation")
    .addFields(
      { name: "User", value: `${member.user.tag} (${member.id})`, inline: true },
      { name: "Channel", value: `${message.channelId}`, inline: true },
      { name: "Violation Type", value: VIOLATION_LABELS[violation], inline: true },
      { name: "Punishment", value: PUNISHMENT_LABELS[specificPunishment] ?? specificPunishment, inline: true }
    );

  // Add timeout duration if applicable
  if (specificPunishment === "timeout") {
    embed.addFields({ 
      name: "Timeout Duration", 
      value: `${timeoutDuration} minutes`, 
      inline: true 
    });
  }

  // Add message content
  if (content) {
    const truncatedContent = content.length > 1000 ? content.slice(0, 997) + "..." : content;
    embed.addFields({ name: "Message Content", value: truncatedContent || "—" });
  }

  // Add user information
  embed.addFields(
    { name: "User Created", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
    { name: "Joined Server", value: `<t:${Math.floor(member.joinedAt!.getTime() / 1000)}:R>`, inline: true }
  );

  // Add roles if user has any
  if (member.roles.cache.size > 1) {
    const roles = member.roles.cache
      .filter(r => r.id !== member.guild.id)
      .map(r => r.name)
      .slice(0, 5)
      .join(", ");
    embed.addFields({ 
      name: "Roles", 
      value: roles || "No additional roles", 
      inline: true 
    });
  }

  embed.setFooter({ text: `User ID: ${member.id} | Message ID: ${message.id}` });
  embed.setTimestamp();

  await sendLog(client, message.guild.id, "moderation", embed);

  return true;
}

async function applyPunishment(
  client: ExtendedClient,
  member: GuildMember,
  punishment: any,
  reasonLabel: string,
  muteRoleId?: string,
  timeoutDuration?: number
) {
  const reason = `مخالفة رقابة تلقائية: ${reasonLabel}`;

  try {
    switch (punishment) {
      case "delete":
        break;

      case "warn":
        await Warning.create({
          guildId: member.guild.id,
          userId: member.id,
          moderatorId: client.user?.id ?? "AutoMod",
          reason
        });
        break;

      case "mute": {
        const muteRole = muteRoleId ? member.guild.roles.cache.get(muteRoleId) : null;
        if (muteRole) {
          await member.roles.add(muteRole).catch(() => null);
        } else {
          await member.timeout(10 * 60 * 1000, reason).catch(() => null);
        }
        break;
      }

      case "timeout": {
        const durationMs = (timeoutDuration || 10) * 60 * 1000; // convert minutes to ms
        await member.timeout(durationMs, reason).catch(() => null);
        break;
      }

      case "kick":
        await member.kick(reason).catch(() => null);
        break;

      case "ban":
        await member.ban({ reason }).catch(() => null);
        break;
    }

    await recordAutoPunishment(client, member, punishment, reason, timeoutDuration);
  } catch (err) {
    logError("automod-punishment", err);
  }
}
