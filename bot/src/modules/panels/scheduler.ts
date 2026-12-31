import { ChannelType } from "discord.js";
import { GuildConfig, IGuildConfig, PanelRequest } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { logError } from "../../utils/logger";
import { sendColorPanel } from "../roles/colorRoles";
import { sendTicketPanel } from "../tickets/ticketManager";

async function publish(client: ExtendedClient, guildId: string, type: string, channelId: string): Promise<void> {
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || channel.type !== ChannelType.GuildText || channel.guild.id !== guildId) throw new Error("الروم غير متاح للبوت");
  // نقرأ الإعدادات مباشرة حتى تشمل آخر حفظ
  const config = (await GuildConfig.findOne({ guildId })) as IGuildConfig | null;
  if (!config) throw new Error("احفظ الإعدادات أولاً");
  if (type === "tickets") {
    if (!config.tickets?.enabled || !config.tickets.categories.length) throw new Error("فعل التذاكر وأضف تصنيفاً ثم احفظ");
    await sendTicketPanel(channel, config);
  } else {
    await sendColorPanel(channel, config);
  }
}

export function startPanelScheduler(client: ExtendedClient): void {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      for (const guildId of client.guilds.cache.keys()) {
        for (const request of (await PanelRequest.find({ guildId, status: "pending" }).lean()) as any[]) {
          const filter = { guildId, type: request.type, createdAt: request.createdAt };
          let update: { status: "done" | "failed"; error?: string } = { status: "done" };
          try {
            // الطلبات القديمة (البوت كان متوقفاً) لا تُنفذ فجأة
            if (Date.now() - request.createdAt > 5 * 60_000) throw new Error("انتهت مهلة الطلب");
            await publish(client, guildId, request.type, request.channelId);
          } catch (err) {
            logError("panels", err);
            update = { status: "failed", error: err instanceof Error ? err.message.slice(0, 200) : "فشل الإرسال" };
          }
          await PanelRequest.findOneAndUpdate(filter, { $set: update });
        }
      }
    } catch (err) {
      logError("panels", err);
    } finally {
      running = false;
    }
  }, 8_000);
}
