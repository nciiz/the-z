"use client";

import { useFormState } from "react-dom";
import type { IGamesConfig } from "@thez/shared";
import { saveGames, type Result } from "./actions";

function Checks({ name, items, selected, hint }: { name: string; items: { id: string; name: string }[]; selected: string[]; hint: string }) {
  return (
    <fieldset>
      <legend className="label">{hint}</legend>
      <div className="max-h-32 space-y-1 overflow-y-auto rounded-md border border-[var(--border-color)] p-2">
        {items.map((item) => <label key={item.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} value={item.id} defaultChecked={selected.includes(item.id)} />{item.name}</label>)}
      </div>
    </fieldset>
  );
}

export default function GamesForm({ guildId, value, channels, list, roles }: {
  roles: { id: string; name: string }[];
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
      <Checks name="roles" items={roles} selected={value.roles ?? []} hint="الرتب المسموح لها بتشغيل الألعاب (بدون اختيار = الجميع)" />
      <fieldset>
        <legend className="label">الألعاب وإعدادات كل لعبة</legend>
        <div className="grid items-start gap-3 sm:grid-cols-2">
          {list.map((g) => {
            const rule = value.rules?.[g.id];
            return (
              <div key={g.id} className="rounded-md border border-[var(--border-color)] p-3 has-[>label>input:checked]:border-[var(--accent-primary)]">
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-1" name={`game_${g.id}`} defaultChecked={!value.disabled.includes(g.id)} />
                  <span>
                    <span className="block font-bold">{g.name}</span>
                    <span className="block text-xs text-[var(--text-secondary)]">{g.about}</span>
                    <code className="text-xs text-[var(--text-muted)]">{prefix}{g.name}</code>
                  </span>
                </label>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm text-[var(--accent-secondary)]">صلاحيات وإعدادات اللعبة</summary>
                  <div className="mt-3 space-y-3">
                    <Checks name={`rule_${g.id}_roles`} items={roles} selected={rule?.roles ?? []} hint="رتب تقدر تشغلها" />
                    <Checks name={`rule_${g.id}_channels`} items={channels} selected={rule?.channels ?? []} hint="رومات اللعبة (من رومات الألعاب)" />
                    <label className="block text-sm">أعضاء مسموحين (آيدي)<textarea className="input mt-1" dir="ltr" rows={2} name={`rule_${g.id}_users`} defaultValue={rule?.users.join("\n")} /></label>
                    <label className="block text-sm">لون اللعبة (اتركه فارغاً للونها الأصلي)<input className="input mt-1" dir="ltr" name={`rule_${g.id}_color`} placeholder="#3b82f6" pattern="#[0-9a-fA-F]{6}" defaultValue={rule?.color} /></label>
                    <label className="block text-sm">خلفية خاصة باللعبة<input className="input mt-1" dir="ltr" name={`rule_${g.id}_background`} placeholder="https://" defaultValue={rule?.background} /></label>
                    <div className="grid grid-cols-3 gap-2">
                      {([["cooldown", "انتظار (ثانية)"], ["points", "النقاط"], ["seconds", "وقت الإجابة"]] as const).map(([key, label]) => (
                        <label key={key} className="block text-xs">{label}<input className="input mt-1" type="number" min={0} name={`rule_${g.id}_${key}`} defaultValue={rule?.[key] || ""} placeholder="عام" /></label>
                      ))}
                    </div>
                  </div>
                </details>
              </div>
            );
          })}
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
