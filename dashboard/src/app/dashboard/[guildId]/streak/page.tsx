import { getUserNames } from "@/lib/userNames";
import { GuildConfig, StreakUser } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildChannels } from "@/lib/discord";
import StreakForm from "./StreakForm";

export const dynamic = "force-dynamic";

export default async function StreakPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const [config, users, channels] = await Promise.all([
    GuildConfig.findOne({ guildId }).lean(), StreakUser.find({ guildId }).lean(), getGuildChannels(guildId)
  ]);
  const value = config?.streak ?? { enabled: false, channelId: "", reminderAfterHours: 20, failAfterHours: 48, shields: 0, utcOffset: 3 };
  const top = [...(users as any[])].filter((u) => u.count > 0).sort((a, b) => b.count - a.count).slice(0, 20);

  const names = await getUserNames(top.map((x: any) => x.userId));
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">الستريك</h2>
      <p className="text-sm text-[var(--text-secondary)]">يُحتسب للعضو مرة باليوم عند إرسال صورة أو ستيكر في الروم المحدد</p>
      <StreakForm guildId={guildId} value={value} channels={channels.filter((c) => [0, 5].includes(c.type))} />
      <section className="card">
        <h3 className="mb-2 font-bold">أعلى الأعضاء</h3>
        {top.length === 0 && <p className="text-sm text-[var(--text-muted)]">لا يوجد ستريك نشط بعد</p>}
        {top.map((u) => (
          <div key={u.userId} className="flex justify-between border-t border-[var(--border-color)] py-2 text-sm">
            <bdi>{names.get(u.userId) ?? u.userId}</bdi><span>الحالي {u.count} / الأعلى {u.best}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
