import { getUserNames } from "@/lib/userNames";
import { JailUser, Warning } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { botHeaders, getGuildChannels } from "@/lib/discord";
import ActionForm from "./ActionForm";

export const dynamic = "force-dynamic";

export default async function ActionsPage({ params: { guildId } }: { params: { guildId: string } }) {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const [warnings, jailed, channels, banRes] = await Promise.all([
    Warning.find({ guildId }).lean(),
    JailUser.find({ guildId }).lean(),
    getGuildChannels(guildId),
    fetch(`https://discord.com/api/v10/guilds/${guildId}/bans?limit=100`, { headers: botHeaders(), cache: "no-store" })
  ]);
  const bans: any[] | null = banRes.ok ? await banRes.json() : null;
  const recent = [...(warnings as any[])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 50);
  const names = await getUserNames([...recent.map((w) => w.userId), ...(jailed as any[]).map((j) => j.userId)]);
  const who = (id: string) => names.get(id) ?? id;
  const userInput = <input className="input !w-56" name="userId" placeholder="آيدي العضو" inputMode="numeric" required />;
  const row = "flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-color)] py-3";

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">الإجراءات</h2>

      <section className="card space-y-3">
        <h3 className="font-bold">التحذيرات</h3>
        <ActionForm guildId={guildId} buttons={[["warn", "إضافة تحذير"]]}>
          {userInput}
          <input className="input !w-64" name="reason" placeholder="السبب" maxLength={500} />
        </ActionForm>
        {recent.length === 0 && <p className="text-sm text-[var(--text-muted)]">ما في تحذيرات</p>}
        {recent.map((w) => (
          <div key={w._id} className={row}>
            <span className="text-sm"><bdi>{who(w.userId)}</bdi>: {w.reason}</span>
            <ActionForm guildId={guildId} buttons={[["unwarn", "حذف"]]}><input type="hidden" name="id" value={w._id} /></ActionForm>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <h3 className="font-bold">المسجونين</h3>
        {jailed.length === 0 && <p className="text-sm text-[var(--text-muted)]">ما في حدا مسجون</p>}
        {(jailed as any[]).map((j) => (
          <div key={j.userId} className={row}>
            <bdi className="text-sm">{who(j.userId)}</bdi>
            <ActionForm guildId={guildId} buttons={[["unjail", "فك السجن"]]}><input type="hidden" name="userId" value={j.userId} /></ActionForm>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <h3 className="font-bold">المحظورين</h3>
        {bans === null && <p className="text-sm text-red-500">تعذر جلب القائمة، تأكد إن البوت عنده صلاحية حظر الأعضاء</p>}
        {bans?.length === 0 && <p className="text-sm text-[var(--text-muted)]">ما في حدا محظور</p>}
        {bans?.map((b) => (
          <div key={b.user.id} className={row}>
            <span className="text-sm"><bdi>{b.user.username}</bdi> {b.reason}</span>
            <ActionForm guildId={guildId} buttons={[["unban", "فك الحظر"]]}><input type="hidden" name="userId" value={b.user.id} /></ActionForm>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <h3 className="font-bold">تعديل مستوى عضو</h3>
        <ActionForm guildId={guildId} buttons={[["setlevel", "حفظ المستوى"]]}>
          {userInput}
          <input className="input !w-32" name="number" type="number" min={0} max={1000} placeholder="المستوى" required />
        </ActionForm>
      </section>

      <section className="card space-y-3">
        <h3 className="font-bold">التحكم بالرومات</h3>
        <ActionForm guildId={guildId} buttons={[["lock", "قفل"], ["unlock", "فتح"], ["slowmode", "وضع البطيء"], ["clear", "مسح رسائل"]]} confirm="متأكد">
          <select className="input !w-56" name="channelId" required>
            {channels.filter((c) => [0, 5].includes(c.type)).map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
          </select>
          <input className="input !w-56" name="number" type="number" min={0} placeholder="ثواني البطيء أو عدد الرسائل" />
        </ActionForm>
      </section>
    </div>
  );
}
