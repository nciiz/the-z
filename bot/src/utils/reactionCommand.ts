import { EmbedBuilder } from "discord.js";
import { BotCommand } from "../types/command";
import { config } from "../config";

/** أمر تفاعل بين الأعضاء مع صورة أنمي متحركة (SFW) من nekos.best */
export function reactionCommand(name: string, description: string, verb: string): BotCommand {
  return {
    name,
    description,
    category: "تفاعل",
    guildOnly: true,
    cooldownSeconds: 5,
    options: [{ name: "user", description: "العضو", type: "user", required: true }],
    async run(ctx) {
      let target = await ctx.getUser("user");
      // الرد على رسالة يكفي بدون منشن
      const repliedId = ctx.message?.reference?.messageId;
      if (!target && repliedId) {
        const replied = await ctx.message!.channel.messages.fetch(repliedId).catch(() => null);
        target = replied?.author ?? null;
      }
      if (!target) {
        await ctx.reply("حدد عضو أولاً");
        return;
      }
      if (target.id === ctx.user.id) {
        await ctx.reply("اختار عضو غيرك");
        return;
      }
      const data = (await fetch(`https://nekos.best/api/v2/${name}`, {
        headers: { "User-Agent": "the-z-bot (https://github.com/nciiz/the-z)" },
        signal: AbortSignal.timeout(8_000)
      })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null)) as { results?: { url: string; anime_name?: string }[] } | null;
      const gif = data?.results?.[0];
      if (!gif) {
        await ctx.reply("تعذر جلب الصورة، جرّب بعد شوي");
        return;
      }
      const embed = new EmbedBuilder()
        .setColor(config.defaultColor)
        .setDescription(`<@${ctx.user.id}> ${verb} <@${target.id}>`)
        .setImage(gif.url);
      if (gif.anime_name) embed.setFooter({ text: gif.anime_name });
      await ctx.reply({ embeds: [embed] });
    }
  };
}
