// رسم موحد يستعمله البوت والمعاينة في لوحة التحكم حتى تتطابق النتيجة
export type ImageKind = "welcome" | "leave" | "suggestion";

export interface ITextLayer {
  id: string; label: string; text: string; x: number; y: number; size: number;
  color: string; align: "left" | "center" | "right"; bold: boolean; visible: boolean;
  maxWidth: number; maxLines: number;
}

export interface IImageLayout {
  background: string;
  overlayColor: string;
  overlayOpacity: number;
  avatar: { visible: boolean; x: number; y: number; size: number; shape: "circle" | "square"; borderColor: string; borderWidth: number };
  texts: ITextLayer[];
}

export const IMAGE_SIZES: Record<ImageKind, { width: number; height: number }> = {
  welcome: { width: 1000, height: 400 }, leave: { width: 1000, height: 400 }, suggestion: { width: 1000, height: 500 }
};

const layer = (id: string, label: string, text: string, x: number, y: number, size: number, color: string, extra: Partial<ITextLayer> = {}): ITextLayer =>
  ({ id, label, text, x, y, size, color, align: "center", bold: false, visible: true, maxWidth: 900, maxLines: 1, ...extra });

export function defaultLayout(kind: ImageKind, old: Record<string, string | undefined> = {}): IImageLayout {
  if (kind === "suggestion") {
    return {
      background: "", overlayColor: "#141c16", overlayOpacity: 0.6,
      avatar: { visible: true, x: 50, y: 40, size: 90, shape: "circle", borderColor: "#e8e0cf", borderWidth: 3 },
      texts: [
        layer("name", "اسم العضو", "{user.name}", 160, 75, 28, old.usernameColor || "#f4efdf", { align: "left", bold: true }),
        layer("tag", "اليوزر", "{user.tag}", 160, 105, 18, old.tagColor || "#d0c2a6", { align: "left" }),
        layer("title", "العنوان", old.titleText || "اقتراح جديد", 500, 180, 22, old.titleColor || "#e8e0cf", { bold: true }),
        layer("content", "نص الاقتراح", "{content}", 500, 230, 24, old.contentColor || "#f4efdf", { maxLines: 4 }),
        layer("footer", "التذييل", old.footerText || "استخدم الأزرار أدناه للتصويت", 500, 470, 16, old.footerColor || "#d0c2a6")
      ]
    };
  }
  const welcome = kind === "welcome";
  return {
    background: "", overlayColor: "#0a110c", overlayOpacity: 0.6,
    avatar: { visible: true, x: 426, y: 50, size: 148, shape: "circle", borderColor: "#f4efe2", borderWidth: 6 },
    texts: [
      layer("title", "العنوان", welcome ? "أهلاً بك، {user.name}" : "نراك لاحقاً، {user.name}", 500, 250, 38, "#f4efe2", { bold: true }),
      layer("subtitle", "السطر الثاني", welcome ? "العضو رقم {memberCount} في {server}" : "شكراً لكونك جزءاً من {server}", 500, 305, 20, "#e1d8c6")
    ]
  };
}

/** ctx هو سياق Canvas 2D في المتصفح أو في البوت */
export function drawLayout(
  ctx: any, kind: ImageKind, layout: IImageLayout, images: { background?: any; avatar?: any },
  vars: Record<string, string>, font: string
): void {
  const { width, height } = IMAGE_SIZES[kind];
  ctx.clearRect(0, 0, width, height);
  const bg = images.background;
  if (bg) {
    const scale = Math.max(width / bg.width, height / bg.height);
    ctx.drawImage(bg, (width - bg.width * scale) / 2, (height - bg.height * scale) / 2, bg.width * scale, bg.height * scale);
  } else {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#1b1e24");
    gradient.addColorStop(1, "#3552c4");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.globalAlpha = layout.overlayOpacity;
  ctx.fillStyle = layout.overlayColor;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  const a = layout.avatar;
  if (a.visible) {
    const path = () => {
      ctx.beginPath();
      if (a.shape === "circle") ctx.arc(a.x + a.size / 2, a.y + a.size / 2, a.size / 2, 0, Math.PI * 2);
      else ctx.rect(a.x, a.y, a.size, a.size);
    };
    if (images.avatar) {
      ctx.save();
      path();
      ctx.clip();
      ctx.drawImage(images.avatar, a.x, a.y, a.size, a.size);
      ctx.restore();
    }
    if (a.borderWidth > 0) {
      path();
      ctx.strokeStyle = a.borderColor;
      ctx.lineWidth = a.borderWidth;
      ctx.stroke();
    }
  }

  for (const t of layout.texts) {
    if (!t.visible) continue;
    const text = t.text.replace(/\{(user\.name|user\.tag|server|memberCount|content)\}/g, (_, key) => vars[key] ?? "");
    ctx.font = `${t.bold ? "bold " : ""}${t.size}px ${font}`;
    ctx.fillStyle = t.color;
    ctx.textAlign = t.align;
    ctx.direction = "rtl";
    const lines: string[] = [];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && ctx.measureText(next).width <= t.maxWidth) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    const shown = lines.slice(0, t.maxLines);
    if (lines.length > shown.length) shown[shown.length - 1] += "...";
    shown.forEach((line, i) => ctx.fillText(line, t.x, t.y + i * t.size * 1.5, t.maxWidth));
  }
}
