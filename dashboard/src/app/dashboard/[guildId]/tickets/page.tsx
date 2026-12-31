import SendPanel from "@/components/SendPanel";
import { ensureDb } from "@/lib/db";
import { GuildConfig, IGuildConfig, ITicketCategory, Ticket } from "@thez/shared";
import { getGuildChannels, getGuildRoles } from "@/lib/discord";
import TicketsForm from "./TicketsForm";
import CloseButton from "./CloseButton";

export default async function TicketsPage({ params }: { params: { guildId: string } }) {
  await ensureDb();

  const [config, channels, roles, ticketHistory] = await Promise.all([
    GuildConfig.findOne({ guildId: params.guildId }).lean(),
    getGuildChannels(params.guildId),
    getGuildRoles(params.guildId),
    Ticket.find({ guildId: params.guildId }).sort({ createdAt: -1 }).limit(100).lean().catch(() => [])
  ]);
  const tickets = ticketHistory as any[];
  const openCount = tickets.filter((t) => t.status === "open").length;
  const closedCount = tickets.filter((t) => t.status === "closed").length;
  const claimedCount = tickets.filter((t) => !!t.claimedBy).length;
  const ratedTickets = tickets.filter((t) => typeof t.rating === "number" && t.rating >= 1 && t.rating <= 5);
  const averageRating = ratedTickets.length ? ratedTickets.reduce((sum, t) => sum + t.rating, 0) / ratedTickets.length : null;
  const resolved = tickets.filter((t) => t.status === "closed" && t.closedAt && t.createdAt);
  const averageResolutionHours = resolved.length
    ? resolved.reduce((sum, t) => sum + (new Date(t.closedAt).getTime() - new Date(t.createdAt).getTime()), 0) / resolved.length / 3_600_000
    : null;

  const openTickets = (await Ticket.find({ guildId: params.guildId, status: "open" }).lean()) as any[];

  const initial: IGuildConfig["tickets"] = {
    enabled: config?.tickets?.enabled ?? false,
    panelChannelId: config?.tickets?.panelChannelId ?? "",
    panelMessageId: config?.tickets?.panelMessageId ?? "",
    panelStyle: config?.tickets?.panelStyle ?? "buttons",
    panelButtonStyle: config?.tickets?.panelButtonStyle ?? "Primary",
    panelEmbed: config?.tickets?.panelEmbed ?? { enabled: true, content: "", embed: { enabled: true, title: "نظام التذاكر", description: "اختر التصنيف المناسب لفتح تذكرة" } },
    transcriptChannelId: config?.tickets?.transcriptChannelId ?? "",
    saveTranscriptAsHtml: config?.tickets?.saveTranscriptAsHtml ?? true,
    maxOpenPerUser: config?.tickets?.maxOpenPerUser ?? 1,
    autoCloseHours: config?.tickets?.autoCloseHours ?? 0,
    autoCloseWarnHours: config?.tickets?.autoCloseWarnHours ?? 0,
    allowOwnerClose: config?.tickets?.allowOwnerClose ?? false,
    categories: (config?.tickets?.categories ?? []).map((category: ITicketCategory) => ({
      ...category,
      staffRoleIds: category.staffRoleIds ?? [],
      blockedRoleIds: category.blockedRoleIds ?? [],
      questions: category.questions ?? []
    }))
  };

  return (
    <div>
      <h1 className="mb-1 text-xl font-bold">نظام التذاكر</h1>
      <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
        تحكم في إعدادات نظام التذاكر وتصنيفاتها ورسائلها الترحيبية.
      </p>
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          ["مفتوحة", openCount],
          ["مغلقة ضمن آخر 100", closedCount],
          ["تم استلامها", claimedCount],
          ["متوسط الإغلاق", averageResolutionHours === null ? "—" : `${averageResolutionHours.toFixed(1)} ساعة`],
          ["تقييم الدعم", averageRating === null ? "—" : `${averageRating.toFixed(1)} / 5`]
        ].map(([label, value]) => (
          <div className="card" key={String(label)}>
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 text-xl font-bold">{value}</div>
          </div>
        ))}
      </section>
      <section className="card mb-6">
        <h2 className="mb-2 font-bold">التذاكر المفتوحة</h2>
        {openTickets.length === 0 && <p className="text-sm text-[var(--text-muted)]">لا توجد تذاكر مفتوحة</p>}
        {openTickets.map((t) => (
          <div key={t.channelId} className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-color)] py-2 text-sm">
            <span>#{t.number} {channels.find((c) => c.id === t.channelId)?.name ?? "روم محذوف"}{t.claimedBy ? " (مستلمة)" : ""}</span>
            <CloseButton guildId={params.guildId} channelId={t.channelId} requested={!!t.closeRequestedBy} />
          </div>
        ))}
      </section>
      <SendPanel guildId={params.guildId} type="tickets" title="إرسال لوحة التذاكر" channels={channels.filter((c: any) => c.type === 0).map((c: any) => ({ id: c.id, name: c.name }))} />
      <TicketsForm guildId={params.guildId} initial={initial} channels={channels} roles={roles} />
    </div>
  );
}
