import { createCanvas } from "@napi-rs/canvas";
import { ensureFontLoaded } from "../../utils/fonts";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const GIFEncoder = require("gif-encoder-2");

const SIZE = 380;
const FRAMES = 30;
const DELAY = 100;
const COLORS = ["#4263d6", "#da373c", "#23a55a", "#d9981e", "#7b4fd1", "#1f8a9e"];

/** عجلة متحركة تتباطأ وتقف على اللاعب المختار تحت المؤشر العلوي */
export async function spinWheel(names: string[], winner: number): Promise<{ buffer: Buffer; duration: number }> {
  const font = await ensureFontLoaded();
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d");
  const center = SIZE / 2;
  const radius = center - 20;
  const step = (Math.PI * 2) / names.length;
  // مركز شريحة الفائز أسفل المؤشر مع إزاحة بسيطة حتى لا يبدو التوقف مصطنعاً
  const jitter = (Math.random() - 0.5) * step * 0.6;
  const target = Math.PI * 2 * 5 - Math.PI / 2 - (winner + 0.5) * step + jitter;

  const encoder = new GIFEncoder(SIZE, SIZE, "octree", true);
  encoder.setRepeat(-1); // تلف مرة واحدة ثم تثبت
  encoder.start();

  for (let frame = 0; frame < FRAMES; frame++) {
    const progress = frame / (FRAMES - 1);
    const turn = target * (1 - Math.pow(1 - progress, 3));
    const done = frame === FRAMES - 1;
    ctx.fillStyle = "#171a21";
    ctx.fillRect(0, 0, SIZE, SIZE);
    names.forEach((name, i) => {
      const from = turn + i * step;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, from, from + step);
      ctx.closePath();
      // لا يتكرر اللون بين الشريحة الأخيرة والأولى
      const color = i === names.length - 1 && i % COLORS.length === 0 ? 3 : i % COLORS.length;
      ctx.fillStyle = COLORS[color];
      ctx.globalAlpha = done && i !== winner ? 0.35 : 1;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(from + step / 2);
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${names.length > 12 ? 15 : 20}px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(name.slice(0, 14), radius * 0.62, 0, radius * 0.6);
      ctx.restore();
    });
    ctx.beginPath();
    ctx.arc(center, center, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#171a21";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(center - 22, 4);
    ctx.lineTo(center + 22, 4);
    ctx.lineTo(center, 52);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    encoder.setDelay(done ? 4000 : DELAY);
    encoder.addFrame(ctx);
    await new Promise((resolve) => setImmediate(resolve)); // لا نحجز البوت أثناء الترميز
  }
  encoder.finish();
  return { buffer: encoder.out.getData(), duration: FRAMES * DELAY };
}
