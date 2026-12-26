import { confirmCommand } from "../../utils/autoDeleteReply";
import { EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { BotCommand } from "../../types/command";
import { sendLog } from "../../modules/logging/logger";
import { replyWithAutoDelete } from "../../utils/replyWithAutoDelete";
import { recordModerationLog } from "../../modules/moderation/auditLog";

const command: BotCommand = {
  name: "kick",
  description: "طرد عضو من السيرفر",
  category: "إشراف",
  defaultMemberPermissions: PermissionFlagsBits.KickMembers,
  guildOnly: true,
  options: [
    { name: "user", description: "العضو المستهدف", type: "user", required: true },
    { name: "reason", description: "سبب الطرد", type: "string", required: false }
  ],
  async run(ctx) {
    const target = await ctx.getMember("user");
    const reason = ctx.getString("reason") ?? "لا يوجد سبب";

    if (!target) {
      await replyWithAutoDelete(ctx, "لم يتم العثور على هذا العضو في السيرفر.", ctx.guild.id);
      return;
    }

    if (target.id === ctx.user.id) {
      await replyWithAutoDelete(ctx, "لا يمكنك طرد نفسك.", ctx.guild.id);
      return;
    }

    if (target.id === ctx.guild.ownerId) {
      await replyWithAutoDelete(ctx, "لا يمكنك طرد مالك السيرفر.", ctx.guild.id);
      return;
    }

    if (
      ctx.guild.ownerId !== ctx.user.id &&
      target.roles.highest.position >= ctx.member.roles.highest.position
    ) {
      await replyWithAutoDelete(ctx, "لا يمكنك طرد عضو برتبة مساوية أو أعلى من رتبتك.", ctx.guild.id);
      return;
    }

    if (!target.kickable) {
      await replyWithAutoDelete(ctx, "لا أملك صلاحية كافية لطرد هذا العضو.", ctx.guild.id);
      return;
    }

    try {
      await target.kick(reason);
    } catch {
      await replyWithAutoDelete(ctx, "حدث خطأ أثناء محاولة تنفيذ الطرد.", ctx.guild.id);
      return;
    }

    const nowUnixKick = Math.floor(Date.now() / 1000);
    const embed = new EmbedBuilder()
      .setColor(0xed4245)
      .setTitle("✅ تم طرد عضو")
      .addFields(
        { name: "العضو", value: `${target.user.tag} <@${target.id}> (\`${target.id}\`)` },
        { name: "المنفذ", value: `${ctx.user.tag} <@${ctx.user.id}>` },
        { name: "السبب", value: reason },
        { name: "الوقت", value: `<t:${nowUnixKick}:F> (<t:${nowUnixKick}:R>)`, inline: false },
        { name: "القناة", value: `<#${ctx.channel.id}>`, inline: true }
      )
      .setFooter({ text: `Target: ${target.id} | Executor: ${ctx.user.id}` })
      .setTimestamp();

    const reply = await ctx.reply({ embeds: [embed] });
    await confirmCommand(ctx, reply, "kick");


    await recordModerationLog({
      guildId: ctx.guild.id,
      userId: target.id,
      moderatorId: ctx.user.id,
      action: "kick",
      reason
    });

    await sendLog(ctx.client, ctx.guild.id, "moderation", embed, undefined, {
      executorId: ctx.user.id,
      executorTag: ctx.user.tag,
      targetId: target.id,
      targetTag: target.user.tag,
      reason: reason,
      channelId: ctx.channel.id,
      channelName: ('name' in ctx.channel ? ctx.channel.name : undefined) || undefined
    });
  }
};

export default command;
