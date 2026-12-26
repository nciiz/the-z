"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import type { IGuildConfig } from "@thez/shared";
import { compressImage } from "@/components/image-editor/compress";
import { saveRatingSettings, type Result } from "./actions";

type Rating = NonNullable<IGuildConfig["tickets"]["rating"]>;

export default function RatingForm({ guildId, value, channels }: { guildId: string; value: Rating; channels: { id: string; name: string }[] }) {
  const [result, action] = useFormState<Result, FormData>(saveRatingSettings.bind(null, guildId), null);
  const [image, setImage] = useState(value.image ?? "");
  const [count, setCount] = useState(value.labels.length);
  return (
    <form action={action} className="card space-y-4">
      <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={value.enabled} />إرسال التقييم بالخاص بعد إغلاق التذكرة</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="askComment" defaultChecked={value.askComment} />طلب ملاحظة مكتوبة مع التقييم</label>
      <label className="block text-sm">روم استقبال التقييمات
        <select className="input mt-1" name="channelId" defaultValue={value.channelId}>
          <option value="">بدون</option>
          {channels.map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
        </select>
      </label>
      <label className="block text-sm">عنوان الرسالة<input className="input mt-1" name="title" defaultValue={value.title} maxLength={250} /></label>
      <label className="block text-sm">نص الرسالة (المتغيرات: {"{number}"} و {"{server}"})<textarea className="input mt-1" name="message" rows={3} defaultValue={value.message} /></label>
      <input type="hidden" name="image" value={image} />
      <label className="block text-sm">رابط صورة الرسالة
        <input className="input mt-1" dir="ltr" placeholder="https://" value={image.startsWith("data:") ? "" : image} onChange={(e) => setImage(e.target.value)} />
      </label>
      <label className="block text-sm">أو ارفع صورة
        <input className="mt-1 block" type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await compressImage(f)); }} />
      </label>
      {image && (
        <div className="flex items-center gap-3">
          <img src={image} alt="معاينة صورة التقييم" className="max-h-32 rounded-md" />
          <button type="button" className="btn-secondary" onClick={() => setImage("")}>إزالة الصورة</button>
        </div>
      )}
      <label className="block text-sm">رسالة الشكر<input className="input mt-1" name="thanks" defaultValue={value.thanks} /></label>
      <label className="flex items-center gap-2 text-sm">لون الامبد<input type="color" name="color" defaultValue={value.color} /></label>
      <label className="block text-sm">عدد الأزرار
        <select className="input mt-1" name="count" value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-5">
        {Array.from({ length: count }, (_, i) => (
          <label key={i} className="block text-sm">نص الزر {i + 1}
            <input className="input mt-1" name={`label${i + 1}`} defaultValue={value.labels[i] ?? String(i + 1)} maxLength={80} />
          </label>
        ))}
      </div>
      <button className="btn-primary" type="submit">حفظ</button>
      {result && <span role="status" className={`ms-3 text-sm ${result.ok ? "text-green-500" : "text-red-500"}`}>{result.message}</span>}
    </form>
  );
}
