import { confirmCommand } from "../../utils/autoDeleteReply";
import { EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { BotCommand } from "../../types/command";
import { sendLog } from "../../modules/logging/logger";
import { replyWithAutoDelete } from "../../utils/replyWithAutoDelete";
import { recordModerationLog } from "../../modules/moderation/auditLog";

const command: BotCommand = {
  name: "unmute",
  description: "فك الكتم عن عضو",
  category: "إشراف",
  defaultMemberPermissions: PermissionFlagsBits.ModerateMembers,
  guildOnly: true,
  options: [{ name: "user", description: "العضو المستهدف", type: "user", required: true }],
  async run(ctx) {
    const target = await ctx.getMember("user");

    if (!target) {
      await replyWithAutoDelete(ctx, "لم يتم العثور على هذا العضو في السيرفر.", ctx.guild.id);
      return;
    }

    if (!target.isCommunicationDisabled()) {
      await replyWithAutoDelete(ctx, "هذا العضو ليس مكتوماً حالياً.", ctx.guild.id);
      return;
    }

    if (target.id === ctx.user.id) {
      await replyWithAutoDelete(ctx, "لا يمكنك فك كتم نفسك.", ctx.guild.id);
      return;
    }

    if (target.id === ctx.guild.ownerId) {
      await replyWithAutoDelete(ctx, "لا يمكنك فك كتم مالك السيرفر.", ctx.guild.id);
      return;
    }

    if (
      ctx.guild.ownerId !== ctx.user.id &&
      target.roles.highest.position >= ctx.member.roles.highest.position
    ) {
      await replyWithAutoDelete(
        ctx,
        "لا يمكنك فك كتم عضو برتبة مساوية أو أعلى من رتبتك.",
        ctx.guild.id
      );
      return;
    }

    if (!ctx.guild.members.me?.permissions.has(PermissionFlagsBits.ModerateMembers)) {
      await replyWithAutoDelete(ctx, "لا أملك صلاحية إدارة كتم الأعضاء.", ctx.guild.id);
      return;
    }

    try {
      await target.timeout(null);
    } catch {
      await replyWithAutoDelete(ctx, "حدث خطأ أثناء محاولة فك الكتم.", ctx.guild.id);
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle("✅ تم فك الكتم عن عضو")
      .addFields(
        { name: "العضو", value: `${target.user.tag} (${target.id})` },
        { name: "بواسطة", value: ctx.user.tag }
      );

    const reply = await ctx.reply({ embeds: [embed] });
    await confirmCommand(ctx, reply, "unmute");
    await recordModerationLog({
      guildId: ctx.guild.id,
      userId: target.id,
      moderatorId: ctx.user.id,
      action: "unmute"
    });
    const nowUnixUnmute = Math.floor(Date.now() / 1000);
    embed.addFields({ name: "الوقت", value: `<t:${nowUnixUnmute}:F> (<t:${nowUnixUnmute}:R>)` });
    embed.setFooter({ text: `User ID: ${target.id} | Executor: ${ctx.user.tag}` }).setTimestamp();
    await sendLog(ctx.client, ctx.guild.id, "moderation", embed, undefined, {
      executorId: ctx.user.id,
      executorTag: ctx.user.tag,
      targetId: target.id,
      targetTag: target.user.tag
    });
  }
};

export default command;
