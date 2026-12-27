import { ThreadChannel } from "discord.js";
import { BotEvent } from "../types/event";
import { logEvent } from "../modules/logging/logger";

const event: BotEvent = {
  name: "threadDelete",
  async execute(client, item: ThreadChannel) {
    const guildId = (item as { guild?: { id: string } | null; guildId?: string | null }).guild?.id ?? (item as { guildId?: string | null }).guildId;
    if (guildId) await logEvent(client, guildId, "channels", "حذف موضوع", [`الاسم: ${item.name}`, `المعرف: ${item.id}`], 0xda373c);
  }
};

export default event;
