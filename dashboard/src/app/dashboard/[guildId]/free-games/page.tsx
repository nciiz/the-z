import { ensureDb } from "@/lib/db";
import { GuildConfig, resolveFreeGamesConfig } from "@thez/shared";
import { getGuildChannels, getGuildRoles } from "@/lib/discord";
import FreeGamesForm from "./FreeGamesForm";
import { FreeGamesConfigInput } from "./actions";
import PageHeader from "@/components/PageHeader";

export default async function FreeGamesPage({ params }: { params: { guildId: string } }) {
  await ensureDb();

  const [config, channels, roles] = await Promise.all([
    GuildConfig.findOne({ guildId: params.guildId }).lean(),
    getGuildChannels(params.guildId),
    getGuildRoles(params.guildId)
  ]);

  const freeGames = resolveFreeGamesConfig(config as any);
  const initial: FreeGamesConfigInput = {
    enabled: freeGames.enabled,
    channelId: freeGames.channelId ?? "",
    mentionRoleId: freeGames.mentionRoleId ?? "",
    minWorthUsd: freeGames.minWorthUsd
  };
  const mentionableRoles = roles.filter((role) => role.id !== params.guildId);

  return (
    <div>
      <PageHeader
        title="الألعاب المجانية"
        description="رصد الألعاب المدفوعة على PC التي أصبحت مجانية ونشرها في قناة محددة."
      />

      <div className="card mb-6 flex flex-col gap-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-medium">آخر فحص للمصادر:</span>
          <span>
            {freeGames.lastCheckAt
              ? new Date(freeGames.lastCheckAt).toLocaleString("ar-EG")
              : "لم يتم بعد"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-medium">آخر إشعار مرسل:</span>
          <span>
            {freeGames.lastPostedAt
              ? new Date(freeGames.lastPostedAt).toLocaleString("ar-EG")
              : "لا يوجد بعد"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-medium">العروض المرصودة لهذا السيرفر:</span>
          <span>{freeGames.seenOffers.length}</span>
        </div>
      </div>

      <FreeGamesForm
        guildId={params.guildId}
        initial={initial}
        channels={channels}
        roles={mentionableRoles}
      />
    </div>
  );
}
