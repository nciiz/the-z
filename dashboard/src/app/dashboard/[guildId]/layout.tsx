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
    <div key={params.guildId} className="mx-auto w-full max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-[var(--border-color)] pb-4">
        <Link href="/dashboard" className="btn-secondary !px-4 !py-2 text-sm">
          تغيير السيرفر
        </Link>
        {guild && (
          <div className="order-first flex items-center gap-3">
            {guild.icon ? (
              <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg">
                <Image
                  src={guildIconUrl(guild.id, guild.icon)!}
                  alt={guild.name}
                  fill
                  className="object-cover"
                  sizes="32px"
                />
              </div>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-xs font-bold text-white">
                {guild.name.charAt(0)}
              </div>
            )}
            <h1 className="text-base font-semibold text-[var(--text-primary)]">{guild.name}</h1>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="lg:w-60 flex-shrink-0">
          <Sidebar guildId={params.guildId} />
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
