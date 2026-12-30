import { getUserNames } from "@/lib/userNames";
import { DEFAULT_GAMES, GameScore, GuildConfig, MINI_GAMES, SERVER_GAMES } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildChannels, getGuildRoles } from "@/lib/discord";
import GamesForm from "./GamesForm";

export const dynamic = "force-dynamic";

export default async function GamesPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const [config, scores, channels, roles] = await Promise.all([
    GuildConfig.findOne({ guildId }).lean(), GameScore.find({ guildId }).lean(), getGuildChannels(guildId), getGuildRoles(guildId)
  ]);
  const top = [...(scores as any[])].sort((a, b) => b.points - a.points).slice(0, 10);
  const names = await getUserNames(top.map((x: any) => x.userId));
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">الألعاب</h2>
      <GamesForm guildId={guildId} roles={roles.filter((r: any) => r.id !== guildId && !r.managed).map((r: any) => ({ id: r.id, name: r.name }))} value={{ ...DEFAULT_GAMES, ...(config as any)?.games }} list={[...SERVER_GAMES, ...MINI_GAMES].map((g) => ({ ...g }))} channels={channels.filter((c) => c.type === 0)} />
      <section className="card">
        <h3 className="mb-2 font-bold">الترتيب</h3>
        {top.length === 0 && <p className="text-sm text-[var(--text-muted)]">لا توجد نقاط بعد</p>}
        {top.map((s, i) => (
          <div key={s.userId} className="flex justify-between border-t border-[var(--border-color)] py-2 text-sm">
            <span>{i + 1}. <bdi>{names.get(s.userId) ?? s.userId}</bdi></span><span>{s.points} نقطة، {s.wins} فوز</span>
          </div>
        ))}
      </section>
    </div>
  );
}
