"use client";

import { useEffect, useRef, useState } from "react";
import type { IImageLayout, ImageKind } from "@thez/shared";
import { drawLayout, IMAGE_SIZES } from "@thez/shared/imageLayout";
import { saveLayout } from "./actions";
import { compressImage } from "./compress";

const NAMES: Record<ImageKind, string> = { welcome: "الترحيب", leave: "المغادرة", suggestion: "الاقتراحات" };
const SAMPLE = { "user.name": "Ahmad", "user.tag": "ahmad", server: "The Z", memberCount: "1250", content: "هذا نص تجريبي لاقتراح من أحد الأعضاء" };

function load(src: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    if (!src) return resolve(undefined);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(undefined);
    img.src = src;
  });
}

export default function Editor({ guildId, initial, fallbacks }: {
  guildId: string; initial: Record<ImageKind, IImageLayout>; fallbacks: Record<ImageKind, string>;
}) {
  const [kind, setKind] = useState<ImageKind>("welcome");
  const [layouts, setLayouts] = useState(initial);
  const [selected, setSelected] = useState("avatar");
  const [status, setStatus] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const dragging = useRef<{ dx: number; dy: number } | null>(null);
  const layout = layouts[kind];
  const size = IMAGE_SIZES[kind];
  const text = layout.texts.find((t) => t.id === selected);
  const target: any = selected === "avatar" ? layout.avatar : text;

  const update = (patch: Partial<IImageLayout>) => setLayouts((all) => ({ ...all, [kind]: { ...all[kind], ...patch } }));
  const updateTarget = (patch: Record<string, unknown>) => {
    if (selected === "avatar") update({ avatar: { ...layout.avatar, ...patch } });
    else update({ texts: layout.texts.map((t) => (t.id === selected ? { ...t, ...patch } : t)) });
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([load(layout.background || fallbacks[kind]), load("https://cdn.discordapp.com/embed/avatars/0.png"), document.fonts.load('bold 20px "Cairo"', "أ").catch(() => null)]).then(([background, avatar]) => {
      const ctx = canvas.current?.getContext("2d");
      if (!cancelled && ctx) drawLayout(ctx, kind, layout, { background, avatar }, SAMPLE, '"Cairo", sans-serif');
    });
    return () => { cancelled = true; };
  }, [kind, layout, fallbacks]);

  const point = (e: React.PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * size.width, y: ((e.clientY - box.top) / box.height) * size.height };
  };

  const field = (label: string, key: string, type: "number" | "color") => (
    <label className="block text-sm">{label}
      <input className={type === "color" ? "mt-1 block h-10 w-full" : "input mt-1"} type={type} value={target[key]}
        onChange={(e) => updateTarget({ [key]: type === "number" ? Number(e.target.value) : e.target.value })} />
    </label>
  );

  return (
    <div className="space-y-4">
      {/* نفس خط البوت حتى تتطابق المعاينة */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap" />
      <div className="flex gap-2">
        {(Object.keys(NAMES) as ImageKind[]).map((k) => (
          <button key={k} type="button" className={k === kind ? "btn-primary" : "btn-secondary"}
            onClick={() => { setKind(k); setSelected("avatar"); setStatus(""); }}>{NAMES[k]}</button>
        ))}
      </div>
      <p className="text-sm text-[var(--text-muted)]">اختر عنصراً ثم اسحبه على الصورة لتغيير مكانه</p>
      <canvas ref={canvas} width={size.width} height={size.height} className="w-full touch-none cursor-move rounded-md" dir="ltr"
        onPointerDown={(e) => { const p = point(e); dragging.current = { dx: p.x - target.x, dy: p.y - target.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!dragging.current) return; const p = point(e); updateTarget({ x: Math.round(p.x - dragging.current.dx), y: Math.round(p.y - dragging.current.dy) }); }}
        onPointerUp={() => { dragging.current = null; }} />

      <div className="card space-y-3">
        <label className="block text-sm">العنصر
          <select className="input mt-1" value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="avatar">صورة العضو</option>
            {layout.texts.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={target.visible} onChange={(e) => updateTarget({ visible: e.target.checked })} />ظاهر</label>
        {text && (
          <label className="block text-sm">النص (المتغيرات: {"{user.name} {user.tag} {server} {memberCount}"}{kind === "suggestion" ? " {content}" : ""})
            <input className="input mt-1" value={text.text} maxLength={200} onChange={(e) => updateTarget({ text: e.target.value })} />
          </label>
        )}
        <div className="grid gap-3 sm:grid-cols-4">
          {field("أفقي", "x", "number")}
          {field("عمودي", "y", "number")}
          {field("الحجم", "size", "number")}
          {text ? field("اللون", "color", "color") : field("لون الإطار", "borderColor", "color")}
          {text ? field("أقصى عرض", "maxWidth", "number") : field("سماكة الإطار", "borderWidth", "number")}
          {text && field("عدد الأسطر", "maxLines", "number")}
        </div>
        {text ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <select className="input" aria-label="المحاذاة" value={text.align} onChange={(e) => updateTarget({ align: e.target.value })}>
              <option value="right">محاذاة يمين</option><option value="center">توسيط</option><option value="left">محاذاة يسار</option>
            </select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={text.bold} onChange={(e) => updateTarget({ bold: e.target.checked })} />خط عريض</label>
          </div>
        ) : (
          <select className="input" aria-label="الشكل" value={layout.avatar.shape} onChange={(e) => updateTarget({ shape: e.target.value })}>
            <option value="circle">دائرة</option><option value="square">مربع</option>
          </select>
        )}
      </div>

      <div className="card grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">رابط الخلفية
          <input className="input mt-1" dir="ltr" value={layout.background.startsWith("data:") ? "" : layout.background} placeholder="https://" onChange={(e) => update({ background: e.target.value })} />
        </label>
        <label className="block text-sm">أو ارفع صورة
          <input className="mt-2 block text-sm" type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) update({ background: await compressImage(f) }); }} />
        </label>
        <label className="block text-sm">لون التعتيم
          <input className="mt-1 block h-10 w-full" type="color" value={layout.overlayColor} onChange={(e) => update({ overlayColor: e.target.value })} />
        </label>
        <label className="block text-sm">قوة التعتيم
          <input className="mt-3 block w-full" type="range" min={0} max={1} step={0.05} value={layout.overlayOpacity} onChange={(e) => update({ overlayOpacity: Number(e.target.value) })} />
        </label>
      </div>
      <button type="button" className="btn-primary" onClick={async () => setStatus((await saveLayout(guildId, kind, layout)).message)}>حفظ تصميم {NAMES[kind]}</button>
      {status && <span role="status" className="ms-3 text-sm">{status}</span>}
    </div>
  );
}
