import { GuildConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildChannels, getGuildRoles } from "@/lib/discord";
import SocialsForm from "./SocialsForm";

export const dynamic = "force-dynamic";

export default async function SocialsPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const [config, channels, roles] = await Promise.all([GuildConfig.findOne({ guildId }).lean(), getGuildChannels(guildId), getGuildRoles(guildId)]);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">إشعارات المنصات</h2>
      <SocialsForm guildId={guildId} initial={(config as any)?.socials ?? []}
        channels={channels.filter((c) => c.type === 0 || c.type === 5).map((c) => ({ id: c.id, name: c.name }))}
        roles={roles.filter((r: any) => r.id !== guildId && !r.managed).map((r: any) => ({ id: r.id, name: r.name }))} />
    </div>
  );
}
