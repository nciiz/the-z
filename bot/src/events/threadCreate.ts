import { ThreadChannel } from "discord.js";
import { BotEvent } from "../types/event";
import { logEvent } from "../modules/logging/logger";

const event: BotEvent = {
  name: "threadCreate",
  async execute(client, item: ThreadChannel) {
    const guildId = (item as { guild?: { id: string } | null; guildId?: string | null }).guild?.id ?? (item as { guildId?: string | null }).guildId;
    if (guildId) await logEvent(client, guildId, "channels", "إنشاء موضوع", [`الاسم: ${item.name}`, `المعرف: ${item.id}`], 0x23a55a);
  }
};

export default event;
