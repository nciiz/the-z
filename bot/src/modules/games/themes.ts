import { loadImage, SKRSContext2D } from "@napi-rs/canvas";
import { IGamesConfig } from "@thez/shared";

type Draw = (c: SKRSContext2D, w: number, h: number) => void;
export interface Theme { bg: string; soft: string; color: string; motif: Draw }

const circle = (c: SKRSContext2D, x: number, y: number, r: number, fill = true) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); fill ? c.fill() : c.stroke(); };
const line = (c: SKRSContext2D, ...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
/** يرسم الشكل على الجانبين بشكل متناظر */
const sides = (draw: (c: SKRSContext2D, x: number, y: number) => void): Draw => (c, w, h) => { draw(c, 90, h / 2); draw(c, w - 90, h / 2); };
const t = (bg: string, soft: string, color: string, motif: Draw): Theme => ({ bg, soft, color, motif });

export const THEMES: Record<string, Theme> = {
  button: t("#0f1f17", "#1f4532", "#2fbf71", (c, w, h) => { for (let r = 70; r < w; r += 70) circle(c, w / 2, h / 2 + 30, r, false); }),
  type: t("#211a0c", "#4a3a12", "#f2b705", (c, w, h) => { for (let y = 40; y < h; y += 38) { line(c, 0, y, 60 + (y % 110), y); line(c, w - 60 - ((y * 3) % 110), y, w, y); } }),
  split: t("#0e1d26", "#1c4257", "#38bdf8", sides((c, x, y) => { for (let i = -2; i < 2; i++) c.strokeRect(x - 35 + i * 6, y + i * 75, 56, 56); })),
  merge: t("#1a1230", "#382765", "#a78bfa", sides((c, x, y) => { circle(c, x - 25, y, 55, false); circle(c, x + 25, y, 55, false); })),
  flags: t("#0c1a2e", "#1d3a66", "#60a5fa", (c, w, h) => { for (const x of [70, w - 170]) { line(c, x, 70, x, h - 30); for (let i = 0; i < 3; i++) line(c, x, 80 + i * 30, x + 50, 70 + i * 30, x + 100, 85 + i * 30); } }),
  reverse: t("#261020", "#52224a", "#f472b6", sides((c, x, y) => { line(c, x - 45, y - 30, x + 45, y - 30, x + 20, y - 55); line(c, x + 45, y + 30, x - 45, y + 30, x - 20, y + 55); })),
  letter: t("#10201f", "#21464a", "#2dd4bf", (c, w, h) => { c.fillStyle = c.strokeStyle; for (let x = 30; x < w; x += 45) for (let y = 30; y < h; y += 45) circle(c, x, y, 4); }),
  correct: t("#1d1b17", "#3b372d", "#ef4444", (c, w, h) => { for (let y = 110; y < h; y += 45) line(c, 30, y, w - 30, y); line(c, w - 90, 20, w - 90, h - 20); }),
  sort: t("#101b2b", "#23395b", "#fb923c", (c, w, h) => { c.fillStyle = c.strokeStyle; for (let i = 0; i < 5; i++) { c.fillRect(25 + i * 30, h - 40 - i * 40, 20, 40 + i * 40); c.fillRect(w - 45 - i * 30, h - 40 - i * 40, 20, 40 + i * 40); } }),
  colors: t("#18181b", "#33333a", "#e879f9", (c, w, h) => { ["#7a2e2e", "#2e4f7a", "#2e6b3f", "#7a6a2e"].forEach((col, i) => { c.fillStyle = col; const x = i < 2 ? 80 : w - 80; const y = i % 2 ? h - 90 : 110; circle(c, x, y, 45); circle(c, x + 45, y + 30, 14); circle(c, x - 40, y - 38, 9); }); }),
  reveal: t("#220f14", "#4a1f2b", "#fb7185", (c, w, h) => { for (let x = 15; x < 180; x += 32) { line(c, x, 10, x + 12, h / 2, x, h); line(c, w - x, 10, w - x - 12, h / 2, w - x, h); } }),
  roulette: t("#0d2418", "#1a4a31", "#d4a017", (c, w, h) => { c.fillStyle = c.strokeStyle; for (let x = 0; x < w; x += 40) { c.fillRect(x, 16, 20, 14); c.fillRect(x + 20, h - 16, 20, 14); } }),
  xo: t("#111827", "#27364f", "#3b82f6", sides((c, x, y) => { line(c, x - 20, y - 60, x - 20, y + 60); line(c, x + 20, y - 60, x + 20, y + 60); line(c, x - 60, y - 20, x + 60, y - 20); line(c, x - 60, y + 20, x + 60, y + 20); })),
  mafia: t("#0b0b12", "#232338", "#b91c1c", (c, w, h) => { c.fillStyle = c.strokeStyle; for (let x = 0, i = 0; x < w; x += 55, i++) { const tall = 35 + ((i * 47) % 80); c.fillRect(x, h - tall, 45, tall); } circle(c, w - 80, 75, 38); c.fillStyle = "#0b0b12"; circle(c, w - 62, 65, 34); }),
  chairs: t("#23170f", "#4d3322", "#f59e0b", sides((c, x, y) => { line(c, x - 30, y - 70, x - 30, y + 60); line(c, x - 30, y, x + 35, y, x + 35, y + 60); line(c, x - 30, y - 45, x + 5, y - 45); })),
  rps: t("#0f2027", "#21495a", "#22d3ee", sides((c, x, y) => { circle(c, x, y - 75, 26, false); c.strokeRect(x - 24, y - 24, 48, 48); line(c, x - 28, y + 55, x + 28, y + 100); line(c, x + 28, y + 55, x - 28, y + 100); })),
  dice: t("#2a0f12", "#571f26", "#f87171", sides((c, x, y) => { c.strokeRect(x - 45, y - 45, 90, 90); c.fillStyle = c.strokeStyle; for (const [dx, dy] of [[-22, -22], [22, 22], [0, 0], [-22, 22], [22, -22]]) circle(c, x + dx, y + dy, 8); })),
  wheel: t("#170b0b", "#4a1616", "#dc2626", (c, w, h) => { c.fillStyle = c.strokeStyle; for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 20, h - 34); c.lineTo(x + 40, h); c.fill(); } }),
  hide: t("#0a1210", "#20362f", "#84cc16", (c, w, h) => { c.fillStyle = c.strokeStyle; for (const [x, y] of [[60, 90], [120, h - 70], [w - 130, 80], [w - 70, h - 110]]) { circle(c, x, y, 9); circle(c, x + 30, y, 9); } }),
  country: t("#08192b", "#173a5e", "#34d399", sides((c, x, y) => { circle(c, x, y, 75, false); c.beginPath(); c.ellipse(x, y, 30, 75, 0, 0, Math.PI * 2); c.stroke(); line(c, x - 75, y, x + 75, y); })),
  word: t("#1c1917", "#3f3a36", "#facc15", (c, w, h) => { for (let x = 30; x < w - 60; x += 90) { c.strokeRect(x, h - 62, 44, 44); line(c, x + 45, 45, x + 75, 45); } })
};

/** خلفية اللعبة: صورة المستخدم إن وجدت، وإلا هوية اللعبة */
export async function paintBackground(c: SKRSContext2D, settings: IGamesConfig & { theme?: string }, w: number, h: number) {
  const theme = THEMES[settings.theme ?? ""];
  c.fillStyle = theme?.bg ?? "#171a21";
  c.fillRect(0, 0, w, h);
  const picture = /^https:\/\//.test(settings.background) ? await loadImage(settings.background).catch(() => null) : null;
  if (picture) {
    const scale = Math.max(w / picture.width, h / picture.height);
    c.drawImage(picture, (w - picture.width * scale) / 2, (h - picture.height * scale) / 2, picture.width * scale, picture.height * scale);
    c.fillStyle = "rgba(15,17,22,0.65)";
    c.fillRect(0, 0, w, h);
  } else if (theme) {
    c.save();
    c.strokeStyle = theme.soft;
    c.fillStyle = theme.soft;
    c.lineWidth = 6;
    theme.motif(c, w, h);
    c.restore();
  }
  c.fillStyle = settings.accent;
  c.fillRect(0, 0, w, 10);
}
