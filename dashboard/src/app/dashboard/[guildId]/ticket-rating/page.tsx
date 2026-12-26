import { DEFAULT_TICKET_RATING, GuildConfig, Ticket } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildChannels } from "@/lib/discord";
import RatingForm from "./RatingForm";

export const dynamic = "force-dynamic";

export default async function TicketRatingPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const [config, tickets, channels] = await Promise.all([
    GuildConfig.findOne({ guildId }).lean(), Ticket.find({ guildId, status: "closed" }).lean(), getGuildChannels(guildId)
  ]);
  const rated = (tickets as any[]).filter((t) => t.rating).sort((a, b) => +new Date(b.ratedAt) - +new Date(a.ratedAt)).slice(0, 30);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">تقييم التذاكر</h2>
      <RatingForm guildId={guildId} value={{ ...DEFAULT_TICKET_RATING, ...config?.tickets?.rating }} channels={channels.filter((c) => c.type === 0)} />
      <section className="card">
        <h3 className="mb-2 font-bold">آخر التقييمات</h3>
        {rated.length === 0 && <p className="text-sm text-[var(--text-muted)]">لا توجد تقييمات بعد</p>}
        {rated.map((t) => (
          <div key={t.channelId} className="border-t border-[var(--border-color)] py-2 text-sm">
            <div>تذكرة #{t.number}: {t.rating} من {t.ratingMax ?? 5}</div>
            {t.ratingComment && <p className="text-[var(--text-secondary)]">{t.ratingComment}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
