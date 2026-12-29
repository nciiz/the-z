import Link from "next/link";
import { GuildConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { FEATURE_GROUPS } from "@/lib/features";
import FeatureSwitch from "./FeatureSwitch";

export const dynamic = "force-dynamic";

export default async function Overview({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const config: any = await GuildConfig.findOne({ guildId }).lean();
  const switchable = FEATURE_GROUPS.flatMap((g) => g.items).filter((i) => i.key);
  const active = switchable.filter((i) => config?.[i.key]?.enabled).length;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-xl font-bold">الرئيسية</h1>
        <p className="text-sm text-[var(--text-secondary)]">{active} من {switchable.length} ميزة قابلة للتشغيل مفعلة الآن</p>
      </header>
      {FEATURE_GROUPS.map((group) => (
        <section key={group.title}>
          <h2 className="mb-2 text-sm font-bold text-[var(--text-muted)]">{group.title}</h2>
          <div className="feature-list">
            {group.items.map(({ href, label, about, key, icon: Icon }) => (
              <div key={href} className="feature-row">
                <Icon className="h-5 w-5 shrink-0 text-[var(--accent-secondary)]" />
                <Link href={`/dashboard/${guildId}${href}`} className="min-w-0 flex-1">
                  <span className="block font-bold">{label}</span>
                  <span className="block text-sm text-[var(--text-secondary)]">{about}</span>
                </Link>
                {key && config?.[key] && <FeatureSwitch guildId={guildId} name={key} label={label} initial={!!config[key].enabled} />}
                {key && !config?.[key] && <span className="text-xs text-[var(--text-muted)]">لم تُضبط بعد</span>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
