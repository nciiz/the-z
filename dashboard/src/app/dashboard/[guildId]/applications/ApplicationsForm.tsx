"use client";

import { useState, useTransition } from "react";
import type { IApplicationForm, IApplicationsConfig } from "@thez/shared";
import { saveApplications } from "./actions";

type Option = { id: string; name: string };
const blank = (): IApplicationForm => ({ id: Math.random().toString(36).slice(2, 10), name: "", description: "", open: true, roleId: "", acceptMessage: "", rejectMessage: "", cooldownHours: 24, questions: [{ label: "", long: false, required: true }] });

export default function ApplicationsForm({ guildId, initial, channels, roles }: { guildId: string; initial: IApplicationsConfig; channels: Option[]; roles: Option[] }) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<IApplicationsConfig>) => setValue((v) => ({ ...v, ...patch }));
  const setForm = (i: number, patch: Partial<IApplicationForm>) => set({ forms: value.forms.map((f, at) => (at === i ? { ...f, ...patch } : f)) });
  const save = (publish: boolean) => start(async () => {
    const res = await saveApplications(guildId, value, publish).catch(() => ({ ok: false, message: "فشل الحفظ", value: undefined }));
    setStatus(res);
    if (res.value) setValue(res.value);
  });

  const select = (label: string, current: string, options: Option[], onChange: (v: string) => void, empty: string) => (
    <label className="block text-sm">{label}
      <select className="input mt-1" value={current} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empty}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
  const input = (label: string, current: string, onChange: (v: string) => void, max: number, long = false) => (
    <label className="block text-sm">{label}
      {long ? <textarea className="input mt-1" rows={3} maxLength={max} value={current} onChange={(e) => onChange(e.target.value)} />
        : <input className="input mt-1" maxLength={max} value={current} onChange={(e) => onChange(e.target.value)} />}
    </label>
  );

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <h3 className="font-bold">لوحة التقديم</h3>
        <label className="flex items-center gap-2"><input type="checkbox" checked={value.enabled} onChange={(e) => set({ enabled: e.target.checked })} />تفعيل التقديم</label>
        <div className="grid gap-3 sm:grid-cols-2">
          {select("روم اللوحة", value.panelChannelId, channels, (v) => set({ panelChannelId: v }), "اختر روم")}
          {select("روم مراجعة الطلبات", value.reviewChannelId, channels, (v) => set({ reviewChannelId: v }), "اختر روم")}
        </div>
        <label className="block text-sm">طريقة الاختيار في اللوحة
          <select className="input mt-1" value={value.style ?? "menu"} onChange={(e) => set({ style: e.target.value as "menu" | "buttons" | "both" })}>
            <option value="menu">قائمة منسدلة</option><option value="buttons">أزرار</option><option value="both">الاثنين</option>
          </select>
        </label>
        {value.style !== "buttons" && input("النص الظاهر على القائمة", value.placeholder ?? "", (placeholder) => set({ placeholder }), 100)}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.showIcon !== false} onChange={(e) => set({ showIcon: e.target.checked })} />إظهار اسم السيرفر وأيقونته</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.showDetails !== false} onChange={(e) => set({ showDetails: e.target.checked })} />إظهار عدد الأسئلة والرتبة ومدة إعادة التقديم</label>
        {input("نص أسفل اللوحة (اختياري)", value.footer ?? "", (footer) => set({ footer }), 500)}
        {input("عنوان الامبد", value.title, (title) => set({ title }), 256)}
        {input("وصف الامبد", value.description, (description) => set({ description }), 2000, true)}
        {input("رابط صورة الامبد (اختياري)", value.image, (image) => set({ image }), 500)}
        <label className="block text-sm">لون الامبد<input type="color" className="mt-1 block h-10 w-24" value={value.color} onChange={(e) => set({ color: e.target.value })} /></label>
        <fieldset>
          <legend className="label">رتب المراجعين (مدير السيرفر يراجع دائماً)</legend>
          <div className="max-h-36 space-y-1 overflow-y-auto">
            {roles.map((r) => (
              <label key={r.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={value.reviewerRoleIds.includes(r.id)} onChange={(e) => set({ reviewerRoleIds: e.target.checked ? [...value.reviewerRoleIds, r.id] : value.reviewerRoleIds.filter((id) => id !== r.id) })} />{r.name}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {value.forms.map((form, i) => (
        <section key={form.id} className="card space-y-3">
          <h3 className="font-bold">{form.name || `تقديم ${i + 1}`}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {input("اسم التقديم (يظهر على الزر)", form.name, (name) => setForm(i, { name }), 80)}
            {select("الرتبة عند القبول", form.roleId, roles, (roleId) => setForm(i, { roleId }), "بدون رتبة")}
          </div>
          {input("وصف يظهر في اللوحة", form.description, (description) => setForm(i, { description }), 300, true)}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.open} onChange={(e) => setForm(i, { open: e.target.checked })} />التقديم مفتوح</label>
          <label className="block text-sm">الانتظار قبل إعادة التقديم بالساعات<input type="number" min={0} className="input mt-1" value={form.cooldownHours} onChange={(e) => setForm(i, { cooldownHours: Number(e.target.value) })} /></label>
          <p className="label">الأسئلة (حتى 15، كل 5 في نافذة)</p>
          {form.questions.map((q, j) => {
            const setQ = (patch: Partial<typeof q>) => setForm(i, { questions: form.questions.map((x, at) => (at === j ? { ...x, ...patch } : x)) });
            return (
              <div key={j} className="flex flex-wrap items-center gap-3">
                <input className="input !w-auto min-w-0 flex-1" placeholder={`السؤال ${j + 1}`} maxLength={100} value={q.label} onChange={(e) => setQ({ label: e.target.value })} />
                <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={q.long} onChange={(e) => setQ({ long: e.target.checked })} />إجابة طويلة</label>
                <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={q.required} onChange={(e) => setQ({ required: e.target.checked })} />إلزامي</label>
                <button type="button" className="btn-secondary" onClick={() => setForm(i, { questions: form.questions.filter((_, at) => at !== j) })}>حذف</button>
              </div>
            );
          })}
          <button type="button" className="btn-secondary" disabled={form.questions.length >= 15} onClick={() => setForm(i, { questions: [...form.questions, { label: "", long: false, required: true }] })}>إضافة سؤال</button>
          {input("رسالة القبول على الخاص (اختياري)", form.acceptMessage, (acceptMessage) => setForm(i, { acceptMessage }), 1000, true)}
          {input("رسالة الرفض على الخاص (اختياري)", form.rejectMessage, (rejectMessage) => setForm(i, { rejectMessage }), 1000, true)}
          <button type="button" className="btn-danger" onClick={() => set({ forms: value.forms.filter((_, at) => at !== i) })}>حذف التقديم</button>
        </section>
      ))}

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3">
        <button type="button" className="btn-secondary" disabled={value.forms.length >= 10} onClick={() => set({ forms: [...value.forms, blank()] })}>إضافة تقديم</button>
        <button type="button" className="btn-secondary" disabled={pending} onClick={() => save(false)}>حفظ</button>
        <button type="button" className="btn-primary" disabled={pending} onClick={() => save(true)}>حفظ ونشر اللوحة</button>
        {status && <span role="status" className={`text-sm ${status.ok ? "text-green-500" : "text-red-500"}`}>{status.message}</span>}
      </div>
    </div>
  );
}
