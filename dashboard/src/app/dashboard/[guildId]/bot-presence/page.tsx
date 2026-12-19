import { requireGuildAdmin } from "@/lib/guildAccess";
import { ensureDb } from "@/lib/db";
import {
  BOT_PRESENCE_ID,
  BotPresence,
  resolveBotPresence,
  type IBotPresenceInput
} from "@thez/shared";
import PageHeader from "@/components/PageHeader";
import BotPresenceForm from "./BotPresenceForm";

export default async function BotPresencePage({ params }: { params: { guildId: string } }) {
  await requireGuildAdmin(params.guildId);
  await ensureDb();

  const doc = await BotPresence.findOne({ id: BOT_PRESENCE_ID })
    .lean()
    .catch(() => null);
  const presence = resolveBotPresence(doc as any);

  const initial: IBotPresenceInput = {
    enabled: presence.enabled,
    activityType: presence.activityType,
    activityText: presence.activityText,
    streamUrl: presence.streamUrl ?? "",
    status: presence.status
  };

  return (
    <div>
      <PageHeader
        title="نشاط البوت وحالته"
        description="تحكم في نشاط «يشاهد / يلعب / يبث ...» وحالة البوت (متصل، مشغول، خامل، غير مرئي) من الداشبورد."
      />
      <BotPresenceForm
        guildId={params.guildId}
        initial={initial}
        updatedAt={presence.updatedAt}
      />
    </div>
  );
}
