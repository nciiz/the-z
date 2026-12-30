"use client";

import { useFormState } from "react-dom";
import type { IGuildConfig } from "@thez/shared";
import { saveStreak, type Result } from "./actions";

export default function StreakForm({ guildId, value, channels }: {
  guildId: string; value: NonNullable<IGuildConfig["streak"]>; channels: { id: string; name: string }[];
}) {
  const [result, action] = useFormState<Result, FormData>(saveStreak.bind(null, guildId), null);
  const number = (name: string, label: string, v: number, min: number, max: number) => (
    <label className="block text-sm">{label}
      <input className="input mt-1" type="number" name={name} defaultValue={v} min={min} max={max} required />
    </label>
  );
  return (
    <form action={action} className="card space-y-4">
      <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={value.enabled} />تفعيل الستريك</label>
      <label className="block text-sm">روم الستريك
        <select className="input mt-1" name="channelId" defaultValue={value.channelId}>
          <option value="">اختر روم</option>
          {channels.map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {number("reminder", "التذكير بعد (ساعة من آخر تحديث)", value.reminderAfterHours, 1, 167)}
        {number("fail", "الفشل بعد (ساعة من آخر تحديث)", value.failAfterHours, 24, 168)}
        {number("shields", "عدد الحمايات (0 يعني يفشل مباشرة عند انتهاء المهلة)", value.shields, 0, 10)}
        {number("offset", "فرق التوقيت عن UTC", value.utcOffset, -12, 14)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["allowVideo", "احتساب مقاطع الفيديو أيضاً", !!value.allowVideo], ["deleteText", "حذف الرسائل النصية من روم الستريك", !!value.deleteText],
          ["announceFail", "إعلان الفشل في الروم", value.announceFail !== false], ["dmOnFail", "إرسال رسالة خاصة عند الفشل", value.dmOnFail !== false]] as const).map(([name, label, on]) => (
          <label key={name} className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={on} />{label}</label>
        ))}
      </div>
      {number("shieldEvery", "استرجاع حماية كل كم يوم (0 للتعطيل)", value.shieldEvery ?? 0, 0, 365)}
      <label className="block text-sm">عنوان رسالة التحديث<input className="input mt-1" name="successTitle" maxLength={100} placeholder="تم تحديث الستريك" defaultValue={value.successTitle} /></label>
      <label className="block text-sm">نص الرسالة الخاصة عند الفشل<textarea className="input mt-1" name="failMessage" rows={2} maxLength={500} defaultValue={value.failMessage} /></label>
      <button className="btn-primary" type="submit">حفظ</button>
      {result && <span role="status" className={`ms-3 text-sm ${result.ok ? "text-green-500" : "text-red-500"}`}>{result.message}</span>}
    </form>
  );
}
