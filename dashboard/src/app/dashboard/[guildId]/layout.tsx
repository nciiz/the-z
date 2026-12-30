import Link from "next/link";
import Image from "next/image";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildInfo, guildIconUrl } from "@/lib/discord";
import Sidebar from "@/components/Sidebar";

export default async function GuildLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: { guildId: string };
}) {
  await requireGuildAdmin(params.guildId);
  const guild = await getGuildInfo(params.guildId);

  return (
    // مفتاح السيرفر يُعيد تركيب الشجرة كاملة عند الانتقال بين سيرفرين،
    // فلا تبقى حالة نماذج أو إغلاقات من السيرفر السابق.
    <div key={params.guildId} className="shell">
      <aside className="side">
        <div className="side-head">
          {guild?.icon ? (
            <Image src={guildIconUrl(guild.id, guild.icon)!} alt="" width={40} height={40} className="rounded-lg" />
          ) : (
            <span className="side-letter">{guild?.name.charAt(0)}</span>
          )}
          <div className="min-w-0">
            <p className="truncate font-bold text-[var(--text-primary)]">{guild?.name}</p>
            <Link href="/dashboard" className="text-xs text-[var(--text-secondary)] underline">تغيير السيرفر</Link>
          </div>
        </div>
        <Sidebar guildId={params.guildId} />
      </aside>
      <div className="content">{children}</div>
    </div>
  );
}
