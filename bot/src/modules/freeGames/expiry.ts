import { createCanvas, loadImage } from "@napi-rs/canvas";
import { AttachmentBuilder, ButtonBuilder, ActionRowBuilder, EmbedBuilder, Message } from "discord.js";
import { FreeGameOffer, FreeGamePost, IFreeGamePost } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { ensureFontLoaded } from "../../utils/fonts";
import { logError } from "../../utils/logger";

/** صورة اللعبة باهتة وعليها X */
async function crossedImage(url: string | null): Promise<Buffer> {
  const picture = url ? await loadImage(url).catch(() => null) : null;
  const width = 800;
  const height = picture ? Math.min(Math.round((width * picture.height) / picture.width), 800) : 450;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#171a21";
  ctx.fillRect(0, 0, width, height);
  if (picture) ctx.drawImage(picture, 0, 0, width, height);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#da373c";
  ctx.lineWidth = 28;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(60, 50); ctx.lineTo(width - 60, height - 50);
  ctx.moveTo(width - 60, 50); ctx.lineTo(60, height - 50);
  ctx.stroke();
  const font = await ensureFontLoaded();
  ctx.fillStyle = "#da373c";
  ctx.fillRect(width / 2 - 170, height / 2 - 42, 340, 84);
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 42px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  ctx.fillText("انتهى العرض", width / 2, height / 2);
  return canvas.encode("png");
}

async function markExpired(message: Message, post: IFreeGamePost) {
  const old = message.embeds[0];
  if (!old) return;
  const embed = EmbedBuilder.from(old)
    .setColor(0x6d7483)
    .setTitle(`انتهى العرض: ${old.title ?? ""}`.slice(0, 256))
    .setImage("attachment://expired.png");
  const buttons = message.components.flatMap((row: any) => row.components ?? []).map((b: any) => ButtonBuilder.from(b.toJSON() as any).setDisabled(true));
  await message.edit({
    embeds: [embed],
    components: buttons.length ? [new ActionRowBuilder<ButtonBuilder>().addComponents(buttons)] : [],
    files: [new AttachmentBuilder(await crossedImage(post.imageUrl), { name: "expired.png" })],
    attachments: []
  });
}

/**
 * العرض منتهٍ إذا مر تاريخ انتهائه، أو (بدون تاريخ) غاب عن المصادر
 * في 6 فحوصات متتالية ناجحة حتى لا يُعلَّم بسبب خلل مؤقت
 */
export async function expireFreeGamePosts(client: ExtendedClient, offers: FreeGameOffer[], fetchedCleanly: boolean): Promise<void> {
  const active = new Set(offers.map((o) => o.key));
  for (const guildId of client.guilds.cache.keys()) {
    for (const post of (await FreeGamePost.find({ guildId }).lean()) as IFreeGamePost[]) {
      const filter = { guildId, messageId: post.messageId };
      let expired = !!post.endsAt && Date.parse(post.endsAt) <= Date.now();
      if (!expired && !post.endsAt && fetchedCleanly) {
        const missed = active.has(post.key) ? 0 : post.missed + 1;
        expired = missed >= 6;
        if (!expired && missed !== post.missed) await FreeGamePost.findOneAndUpdate(filter, { $set: { missed } });
      }
      if (!expired) continue;
      try {
        const channel = await client.channels.fetch(post.channelId);
        if (channel?.isTextBased()) await markExpired(await channel.messages.fetch(post.messageId), post);
        await FreeGamePost.deleteOne(filter);
      } catch (err) {
        const code = (err as { code?: number }).code;
        if (code === 10003 || code === 10008) await FreeGamePost.deleteOne(filter); // الروم أو الرسالة محذوفة
        else logError("freeGames/expire", err);
      }
    }
  }
}
