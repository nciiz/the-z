"use client";

import { useFormState } from "react-dom";
import type { IGamesConfig } from "@thez/shared";
import { saveGames, type Result } from "./actions";

export default function GamesForm({ guildId, value, channels, list }: {
  guildId: string; value: IGamesConfig; channels: { id: string; name: string }[]; list: { id: string; name: string; about: string }[];
}) {
  const [result, action] = useFormState<Result, FormData>(saveGames.bind(null, guildId), null);
  const prefix = value.prefix || "!";
  return (
    <form action={action} className="card space-y-4">
      <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={value.enabled} />تفعيل الألعاب</label>
      <fieldset>
        <legend className="label">رومات الألعاب</legend>
        <div className="grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-3">
          {channels.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="channels" value={c.id} defaultChecked={value.channels.includes(c.id)} /># {c.name}</label>)}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">بادئة الألعاب<input className="input mt-1" dir="ltr" name="prefix" maxLength={3} defaultValue={prefix} required /></label>
        <label className="block text-sm">وقت الانضمام للألعاب الجماعية بالثواني<input className="input mt-1" type="number" name="lobby" min={10} max={120} defaultValue={value.lobbySeconds ?? 30} /></label>
      </div>
      <fieldset>
        <legend className="label">الألعاب</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((g) => (
            <label key={g.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-[var(--border-color)] p-3 has-[:checked]:border-[var(--accent-primary)] has-[:checked]:bg-[var(--bg-tertiary)]">
              <input type="checkbox" className="mt-1" name={`game_${g.id}`} defaultChecked={!value.disabled.includes(g.id)} />
              <span>
                <span className="block font-bold">{g.name}</span>
                <span className="block text-xs text-[var(--text-secondary)]">{g.about}</span>
                <code className="mt-1 inline-block text-xs text-[var(--text-muted)]">{prefix}{g.name}</code>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">وقت الإجابة بالثواني<input className="input mt-1" type="number" name="seconds" min={5} max={120} defaultValue={value.seconds} /></label>
        <label className="block text-sm">نقاط الفوز<input className="input mt-1" type="number" name="points" min={1} max={100} defaultValue={value.points} /></label>
        <label className="block text-sm">رابط خلفية الصور<input className="input mt-1" dir="ltr" name="background" placeholder="https://" defaultValue={value.background} /></label>
        <label className="block text-sm">لون التمييز<input className="mt-1 block h-10 w-full" type="color" name="accent" defaultValue={value.accent} /></label>
      </div>
      <label className="block text-sm">كلماتك (5 كلمات على الأقل، وإلا تُستعمل القائمة الافتراضية)
        <textarea className="input mt-1" name="words" rows={3} defaultValue={value.words.join(" ")} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" type="submit">حفظ</button>
        <button className="btn-danger" type="submit" name="intent" value="reset" onClick={(e) => { if (!e.currentTarget.dataset.sure) { e.preventDefault(); e.currentTarget.dataset.sure = "1"; e.currentTarget.textContent = "اضغط مرة ثانية للتأكيد"; } }}>تصفير النقاط</button>
        {result && <span role="status" className={`text-sm ${result.ok ? "text-green-500" : "text-red-500"}`}>{result.message}</span>}
      </div>
    </form>
  );
}
