"use client";

import { useState, useTransition } from "react";
import { sendPanel } from "@/lib/panelActions";

export default function SendPanel({ guildId, type, title, channels }: { guildId: string; type: "tickets" | "colors"; title: string; channels: { id: string; name: string }[] }) {
  const [channelId, setChannelId] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card mb-4 space-y-3">
      <h3 className="font-bold">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)]">احفظ التعديلات أولاً ثم اختر الروم، وإذا كانت اللوحة منشورة فيه سيتم تحديثها</p>
      <div className="flex flex-wrap items-center gap-3">
        <select className="input !w-64" aria-label="الروم" value={channelId} onChange={(e) => { setChannelId(e.target.value); setStatus(null); }}>
          <option value="">اختر روم</option>
          {channels.map((c) => <option key={c.id} value={c.id}># {c.name}</option>)}
        </select>
        <button type="button" className="btn-primary" disabled={!channelId || pending}
          onClick={() => start(async () => setStatus(await sendPanel(guildId, type, channelId).catch(() => ({ ok: false, message: "فشل الإرسال" }))))}>
          {pending ? "جارٍ الإرسال" : "إرسال اللوحة"}
        </button>
        {status && <span role="status" className={`text-sm ${status.ok ? "text-green-500" : "text-red-500"}`}>{status.message}</span>}
      </div>
    </section>
  );
}
