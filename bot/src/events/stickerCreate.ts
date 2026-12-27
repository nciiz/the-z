import { Sticker } from "discord.js";
import { BotEvent } from "../types/event";
import { logEvent } from "../modules/logging/logger";

const event: BotEvent = {
  name: "stickerCreate",
  async execute(client, item: Sticker) {
    const guildId = (item as { guild?: { id: string } | null; guildId?: string | null }).guild?.id ?? (item as { guildId?: string | null }).guildId;
    if (guildId) await logEvent(client, guildId, "server", "إضافة ملصق", [`الاسم: ${item.name}`, `المعرف: ${item.id}`], 0x23a55a);
  }
};

export default event;
