import { Collection } from "../db/collection";
import { IBotPresence, createDefaultBotPresence } from "../types/botPresence";

export * from "../types/botPresence";

/** إعدادات نشاط البوت وحالته — مستند عالمي واحد (id = "bot") لكل السيرفرات */
export const BotPresence = new Collection<IBotPresence>("bot_presence", "id", () =>
  createDefaultBotPresence()
);
