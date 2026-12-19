import { BotEvent } from "../types/event";
import { logInfo } from "../utils/logger";
import { syncBotPresence } from "../modules/presence/presenceManager";

const event: BotEvent = {
  name: "ready",
  once: true,
  async execute(client) {
    logInfo("ready", "تم تسجيل الدخول باسم " + (client.user?.tag ?? "unknown"));
    // يقرأ النشاط/الحالة المحفوظة من الداشبورد (أو الافتراضي عند عدم وجود إعداد)
    await syncBotPresence(client, { force: true, fallbackOnError: true });
  }
};

export default event;
