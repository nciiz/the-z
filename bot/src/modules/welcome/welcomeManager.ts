import { AttachmentBuilder, BaseMessageOptions, EmbedBuilder, GuildMember, TextChannel } from "discord.js";
import { defaultLayout, IGuildConfig, VariableContext } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { buildMessageFromCustom } from "../../utils/embed";
import { renderLayout } from "../../utils/renderLayout";

function pad(num: number): string {
  return num.toString().padStart(2, "0");
}

function formatDate(date: Date | null): string | undefined {
  if (!date) return undefined;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function buildContext(member: GuildMember): VariableContext {
  return {
    user: {
      id: member.id,
      username: member.user.username,
      tag: member.user.tag,
      mention: `<@${member.id}>`,
      avatarURL: member.displayAvatarURL({ extension: "png", size: 256 }),
      joinedAt: formatDate(member.joinedAt)
    },
    server: {
      name: member.guild.name,
      id: member.guild.id,
      memberCount: member.guild.memberCount,
      iconURL: member.guild.iconURL({ extension: "png" }) ?? undefined
    }
  };
}

/** صورة الترحيب أو المغادرة حسب تصميم لوحة التحكم */
function renderMemberImage(member: GuildMember, gConfig: IGuildConfig, kind: "welcome" | "leave"): Promise<Buffer> {
  return renderLayout(
    kind,
    gConfig.imageLayouts?.[kind] ?? defaultLayout(kind),
    gConfig[kind].imageBackground,
    member.displayAvatarURL({ extension: "png", size: 256 }),
    {
      "user.name": member.displayName || member.user.username,
      "user.tag": member.user.tag,
      server: member.guild.name,
      memberCount: String(member.guild.memberCount)
    }
  );
}

/** يرفق صورة مولّدة كـ AttachmentBuilder ضمن payload، ويحدّث صورة الإيمبد إن وُجد */
function attachImage(payload: BaseMessageOptions, buffer: Buffer): void {
  const attachment = new AttachmentBuilder(buffer, { name: "welcome.png" });
  payload.files = [attachment];

  if (payload.embeds && payload.embeds.length > 0) {
    const original = payload.embeds[0];
    const embed = original instanceof EmbedBuilder ? original : EmbedBuilder.from(original as any);
    embed.setImage("attachment://welcome.png");
    payload.embeds = [embed];
  }
}

async function sendPayload(
  member: GuildMember,
  channelId: string | undefined,
  sendInDm: boolean,
  payload: BaseMessageOptions
): Promise<void> {
  if (sendInDm) {
    await member.send(payload as any).catch(() => null);
    return;
  }

  if (!channelId) return;
  const channel = member.guild.channels.cache.get(channelId);
  if (!channel || !channel.isTextBased()) return;
  await (channel as TextChannel).send(payload as any).catch(() => null);
}

export async function sendWelcomeMessage(
  client: ExtendedClient,
  member: GuildMember,
  gConfig: IGuildConfig
): Promise<void> {
  if (!gConfig.welcome?.enabled) return;

  const varsCtx = buildContext(member);
  const payload = buildMessageFromCustom(gConfig.welcome.message, varsCtx, gConfig);

  if (gConfig.welcome.imageEnabled) {
    try {
      const buffer = await renderMemberImage(member, gConfig, "welcome");
      attachImage(payload, buffer);
    } catch {
      // تجاهل فشل توليد الصورة، ترسل الرسالة بدونها
    }
  }

  await sendPayload(member, gConfig.welcome.channelId, gConfig.welcome.sendInDm, payload);
}

export async function sendLeaveMessage(
  client: ExtendedClient,
  member: GuildMember,
  gConfig: IGuildConfig
): Promise<void> {
  if (!gConfig.leave?.enabled) return;

  const varsCtx = buildContext(member);
  const payload = buildMessageFromCustom(gConfig.leave.message, varsCtx, gConfig);

  if (gConfig.leave.imageEnabled) {
    try {
      const buffer = await renderMemberImage(member, gConfig, "leave");
      attachImage(payload, buffer);
    } catch {
      // تجاهل فشل توليد الصورة، ترسل الرسالة بدونها
    }
  }

  await sendPayload(member, gConfig.leave.channelId, false, payload);
}
