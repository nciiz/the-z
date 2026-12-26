"use client";

import { useEffect, useRef, useState } from "react";
import type { IImageLayout, ImageKind } from "@thez/shared";
import { drawLayout, IMAGE_SIZES } from "@thez/shared/imageLayout";
import { compressImage } from "./compress";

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

const GRID = 25;

export default function Editor({ kind, value: layout, onChange, fallback, onClearFallback }: {
  kind: ImageKind; value: IImageLayout; onChange: (layout: IImageLayout) => void; fallback: string; onClearFallback: () => void;
}) {
  const [selected, setSelected] = useState("avatar");
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dragging = useRef<{ dx: number; dy: number } | null>(null);
  const size = IMAGE_SIZES[kind];
  const text = layout.texts.find((t) => t.id === selected);
  const target: any = selected === "avatar" ? layout.avatar : text;

  const update = (patch: Partial<IImageLayout>) => onChange({ ...layout, ...patch });

  /** المسافة من نقطة العنصر إلى مركزه الظاهر */
  const centerOffset = () => {
    if (selected === "avatar") return { x: layout.avatar.size / 2, y: layout.avatar.size / 2 };
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !text) return { x: 0, y: 0 };
    ctx.font = `${text.bold ? "bold " : ""}${text.size}px "Cairo", sans-serif`;
    const value = text.text.replace(/\{(user\.name|user\.tag|server|memberCount|content)\}/g, (_, k) => (SAMPLE as Record<string, string>)[k]);
    const width = Math.min(ctx.measureText(value).width, text.maxWidth);
    return { x: text.align === "left" ? width / 2 : text.align === "right" ? -width / 2 : 0, y: -text.size * 0.35 };
  };
  const updateTarget = (patch: Record<string, unknown>) => {
    if (selected === "avatar") update({ avatar: { ...layout.avatar, ...patch } });
    else update({ texts: layout.texts.map((t) => (t.id === selected ? { ...t, ...patch } : t)) });
  };

  const offset = centerOffset();
  const centeredX = Math.abs(target.x + offset.x - size.width / 2) < 1;
  const centeredY = Math.abs(target.y + offset.y - size.height / 2) < 1;
  /** يلقط مركز العنصر على خطوط الشبكة ومنها خطا المنتصف */
  const place = (x: number, y: number) => {
    const o = centerOffset();
    const stick = (center: number) => (snap ? Math.round(center / GRID) * GRID : center);
    updateTarget({ x: Math.round(stick(x + o.x) - o.x), y: Math.round(stick(y + o.y) - o.y) });
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([load(layout.background || fallback), load("https://cdn.discordapp.com/embed/avatars/0.png"), document.fonts.load('bold 20px "Cairo"', "أ").catch(() => null)]).then(([background, avatar]) => {
      const ctx = canvas.current?.getContext("2d");
      if (!cancelled && ctx) drawLayout(ctx, kind, layout, { background, avatar }, SAMPLE, '"Cairo", sans-serif');
    });
    return () => { cancelled = true; };
  }, [kind, layout, fallback]);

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
      <p className="text-sm text-[var(--text-muted)]">اختر عنصراً ثم اسحبه على الصورة لتغيير مكانه</p>
      <div className="relative" dir="ltr">
        <canvas ref={canvas} width={size.width} height={size.height} className="block w-full touch-none cursor-move rounded-md"
          onPointerDown={(e) => { const p = point(e); dragging.current = { dx: p.x - target.x, dy: p.y - target.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (!dragging.current) return; const p = point(e); place(p.x - dragging.current.dx, p.y - dragging.current.dy); }}
          onPointerUp={() => { dragging.current = null; }} />
        {/* الشبكة للمساعدة فقط ولا تظهر في الصورة المرسلة */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
          {grid && Array.from({ length: size.width / (GRID * 2) - 1 }, (_, i) => (i + 1) * GRID * 2).map((x) => <line key={`v${x}`} x1={x} x2={x} y1={0} y2={size.height} stroke="white" strokeOpacity={0.18} />)}
          {grid && Array.from({ length: size.height / (GRID * 2) - 1 }, (_, i) => (i + 1) * GRID * 2).map((y) => <line key={`h${y}`} y1={y} y2={y} x1={0} x2={size.width} stroke="white" strokeOpacity={0.18} />)}
          <line x1={size.width / 2} x2={size.width / 2} y1={0} y2={size.height} stroke={centeredX ? "#4ade80" : "white"} strokeOpacity={centeredX ? 1 : 0.45} strokeWidth={centeredX ? 3 : 1} strokeDasharray="8 6" />
          <line y1={size.height / 2} y2={size.height / 2} x1={0} x2={size.width} stroke={centeredY ? "#4ade80" : "white"} strokeOpacity={centeredY ? 1 : 0.45} strokeWidth={centeredY ? 3 : 1} strokeDasharray="8 6" />
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} />إظهار الشبكة</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />الالتقاط على الشبكة</label>
        <button type="button" className="btn-secondary" onClick={() => updateTarget({ x: Math.round(size.width / 2 - offset.x) })}>توسيط أفقي</button>
        <button type="button" className="btn-secondary" onClick={() => updateTarget({ y: Math.round(size.height / 2 - offset.y) })}>توسيط عمودي</button>
      </div>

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
      {(layout.background || fallback) && (
        <button type="button" className="btn-secondary" onClick={() => { update({ background: "" }); onClearFallback(); }}>إزالة الخلفية</button>
      )}
    </div>
  );
}
