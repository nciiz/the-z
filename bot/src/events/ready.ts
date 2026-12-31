import { BotEvent } from "../types/event";
import { logInfo } from "../utils/logger";
import { syncBotPresence } from "../modules/presence/presenceManager";

import { startStreakScheduler } from "../modules/streak/streak";

import { startTicketScheduler } from "../modules/tickets/ticketManager";

import { startSocialScheduler } from "../modules/socials/socials";

import { startPanelScheduler } from "../modules/panels/scheduler";

const event: BotEvent = {
  name: "ready",
  once: true,
  async execute(client) {
    logInfo("ready", "تم تسجيل الدخول باسم " + (client.user?.tag ?? "unknown"));
    startStreakScheduler(client);
    startPanelScheduler(client);
    startSocialScheduler(client);
    startTicketScheduler(client);
    // يقرأ النشاط/الحالة المحفوظة من الداشبورد (أو الافتراضي عند عدم وجود إعداد)
    await syncBotPresence(client, { force: true, fallbackOnError: true });
  }
};

export default event;
