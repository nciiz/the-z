import { Application, GuildConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildChannels, getGuildRoles } from "@/lib/discord";
import { getUserNames } from "@/lib/userNames";
import ApplicationsForm from "./ApplicationsForm";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const [config, all, channels, roles] = await Promise.all([
    GuildConfig.findOne({ guildId }).lean(), Application.find({ guildId }).lean(), getGuildChannels(guildId), getGuildRoles(guildId)
  ]);
  const initial = (config as any)?.applications ?? { enabled: false, panelChannelId: "", reviewChannelId: "", reviewerRoleIds: [], title: "التقديم", description: "اختر ما تريد التقديم عليه", color: "#0f766e", image: "", forms: [] };
  const recent = [...(all as any[])].sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  const names = await getUserNames(recent.map((a) => a.userId));
  const STATUS: Record<string, string> = { pending: "قيد المراجعة", accepted: "مقبول", rejected: "مرفوض" };
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">التقديم</h1>
      <ApplicationsForm guildId={guildId} initial={initial}
        channels={channels.filter((c) => c.type === 0 || c.type === 5).map((c) => ({ id: c.id, name: `# ${c.name}` }))}
        roles={roles.filter((r: any) => r.id !== guildId && !r.managed).map((r: any) => ({ id: r.id, name: r.name }))} />
      <section className="card">
        <h3 className="font-bold">آخر الطلبات</h3>
        {recent.length === 0 && <p className="text-sm text-[var(--text-muted)]">لا توجد طلبات بعد</p>}
        {recent.map((a) => (
          <div key={a.code} className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-color)] py-2 text-sm">
            <span><bdi>{names.get(a.userId) ?? a.userId}</bdi> على {a.formName}</span><span>{STATUS[a.status]}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
