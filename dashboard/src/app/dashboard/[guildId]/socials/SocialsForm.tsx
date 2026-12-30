"use client";

import { useState, useTransition } from "react";
import type { ISocialSubscription } from "@thez/shared";
import { saveSocials } from "./actions";

type Option = { id: string; name: string };

export default function SocialsForm({ guildId, initial, channels, roles }: { guildId: string; initial: ISocialSubscription[]; channels: Option[]; roles: Option[] }) {
  const [rows, setRows] = useState(initial);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const update = (i: number, patch: Partial<ISocialSubscription>) => setRows(rows.map((r, at) => (at === i ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-4">
      {rows.map((row, i) => (
        <div key={i} className="card grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">المنصة
            <select className="input mt-1" value={row.platform} onChange={(e) => update(i, { platform: e.target.value as "kick" | "youtube", source: "" })}>
              <option value="kick">Kick (بث مباشر)</option><option value="youtube">YouTube (فيديو أو بث)</option>
            </select>
          </label>
          <label className="block text-sm">{row.platform === "kick" ? "يوزر القناة" : "يوزر القناة أو رابطها"}
            <input className="input mt-1" dir="ltr" value={row.source} onChange={(e) => update(i, { source: e.target.value })} />
          </label>
          <label className="block text-sm">روم الإشعار
            <select className="input mt-1" value={row.channelId} onChange={(e) => update(i, { channelId: e.target.value })}>
              <option value="">اختر روم</option>{channels.map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">الرتبة المنشنة
            <select className="input mt-1" value={row.roleId} onChange={(e) => update(i, { roleId: e.target.value })}>
              <option value="">بدون منشن</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <label className="block text-sm sm:col-span-2">نص بجانب المنشن (اختياري)
            <input className="input mt-1" value={row.message} maxLength={300} onChange={(e) => update(i, { message: e.target.value })} />
          </label>
          <label className="block text-sm">عنوان الإشعار<input className="input mt-1" value={row.title ?? ""} maxLength={80} placeholder={row.platform === "kick" ? "بث مباشر الآن" : "جديد على القناة"} onChange={(e) => update(i, { title: e.target.value })} /></label>
          <label className="block text-sm">لون الامبد<input type="color" className="mt-1 block h-10 w-full" value={row.color || (row.platform === "kick" ? "#53fc18" : "#ff0000")} onChange={(e) => update(i, { color: e.target.value })} /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.enabled !== false} onChange={(e) => update(i, { enabled: e.target.checked })} />الإشعار مفعل</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.linkButton !== false} onChange={(e) => update(i, { linkButton: e.target.checked })} />زر مشاهدة تحت الإشعار</label>
          <button type="button" className="btn-danger w-fit" onClick={() => setRows(rows.filter((_, at) => at !== i))}>حذف</button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" disabled={rows.length >= 10} onClick={() => setRows([...rows, { platform: "kick", source: "", channelId: "", roleId: "", message: "" }])}>إضافة قناة</button>
        <button type="button" className="btn-primary" disabled={pending} onClick={() => start(async () => { const res = await saveSocials(guildId, rows); setStatus(res); if (res.rows) setRows(res.rows); })}>حفظ</button>
        {status && <span role="status" className={`text-sm ${status.ok ? "text-green-500" : "text-red-500"}`}>{status.message}</span>}
      </div>
    </div>
  );
}
