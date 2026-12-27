import { createCanvas, loadImage, SKRSContext2D } from "@napi-rs/canvas";
import { IGamesConfig } from "@thez/shared";
import { ensureFontLoaded } from "../../utils/fonts";
import { encodeGif, GifFrame, toIndexed } from "./gif";

const WIDTH = 600, HEIGHT = 460;
const D = 340, R = D / 2, LEFT = (WIDTH - D) / 2, TOP = 100;
const FRAMES = 24, DELAY = 110;
const COLORS = ["#3366cc", "#cc3333", "#339966", "#cc9933", "#6633cc", "#339999"];

/** عجلة متحركة بنفس تصميم بطاقات الألعاب تقف على اللاعب المختار */
export async function spinWheel(settings: IGamesConfig, title: string, names: string[], winner: number) {
  const font = await ensureFontLoaded();
  const text = (ctx: SKRSContext2D, value: string, x: number, y: number, size: number, max: number) => {
    ctx.font = `bold ${size}px ${font}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y, max);
  };

  const exact = ["#171a21", settings.accent, ...COLORS, "#333333"];
  // الخلفية ثابتة: نفس ألوان وخلفية باقي الصور
  const base = createCanvas(WIDTH, HEIGHT);
  const bctx = base.getContext("2d");
  bctx.fillStyle = "#171a21";
  bctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (/^https:\/\//.test(settings.background)) {
    const bg = await loadImage(settings.background).catch(() => null);
    if (bg) {
      const scale = Math.max(WIDTH / bg.width, HEIGHT / bg.height);
      bctx.drawImage(bg, (WIDTH - bg.width * scale) / 2, (HEIGHT - bg.height * scale) / 2, bg.width * scale, bg.height * scale);
      bctx.fillStyle = "rgba(15,17,22,0.65)";
      bctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }
  bctx.fillStyle = settings.accent;
  bctx.fillRect(0, 0, WIDTH, 8);
  text(bctx, title, WIDTH / 2, 50, 30, WIDTH - 40);
  const background = toIndexed(bctx.getImageData(0, 0, WIDTH, HEIGHT).data, exact);

  // قرص العجلة يرسم مرة واحدة ثم يُدار
  const step = (Math.PI * 2) / names.length;
  const disc = (highlight: boolean) => {
    const canvas = createCanvas(D, D);
    const ctx = canvas.getContext("2d");
    names.forEach((name, i) => {
      ctx.beginPath();
      ctx.moveTo(R, R);
      ctx.arc(R, R, R - 2, i * step, (i + 1) * step);
      ctx.closePath();
      const color = i === names.length - 1 && i % COLORS.length === 0 ? 3 : i % COLORS.length;
      ctx.fillStyle = highlight && i !== winner ? "#333333" : COLORS[color];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.translate(R, R);
      ctx.rotate((i + 0.5) * step);
      text(ctx, name.slice(0, 14), R * 0.62, 0, names.length > 12 ? 13 : 19, R * 0.6);
      ctx.restore();
    });
    ctx.beginPath();
    ctx.arc(R, R, 24, 0, Math.PI * 2);
    ctx.fillStyle = settings.accent;
    ctx.fill();
    const data = ctx.getImageData(0, 0, D, D).data;
    return { pixels: toIndexed(data, exact), data };
  };

  const pointer = createCanvas(WIDTH, HEIGHT).getContext("2d");
  pointer.beginPath();
  pointer.moveTo(WIDTH / 2 - 18, TOP - 14);
  pointer.lineTo(WIDTH / 2 + 18, TOP - 14);
  pointer.lineTo(WIDTH / 2, TOP + 30);
  pointer.closePath();
  pointer.fillStyle = "#ffffff";
  pointer.fill();
  const arrow = pointer.getImageData(0, 0, WIDTH, HEIGHT).data;
  for (let i = 0; i < background.length; i++) if (arrow[i * 4 + 3] > 128) background[i] = 215;

  const target = Math.PI * 2 * 4 - Math.PI / 2 - (winner + 0.5) * step + (Math.random() - 0.5) * step * 0.6;
  const spinning = disc(false);
  const final = disc(true);
  const frames: GifFrame[] = [];
  // أول إطار كامل، وما بعده منطقة العجلة فقط
  for (let frame = 0; frame < FRAMES; frame++) {
    const done = frame === FRAMES - 1;
    const turn = target * (1 - Math.pow(1 - frame / (FRAMES - 1), 3));
    const source = done ? final : spinning;
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const full = Uint8Array.from(background);
    for (let y = 0; y < D; y++) {
      for (let x = 0; x < D; x++) {
        const dx = x - R, dy = y - R;
        const sx = Math.round(R + dx * cos + dy * sin);
        const sy = Math.round(R - dx * sin + dy * cos);
        if (sx < 0 || sy < 0 || sx >= D || sy >= D || source.data[(sy * D + sx) * 4 + 3] < 128) continue;
        const at = (TOP + y) * WIDTH + LEFT + x;
        if (arrow[at * 4 + 3] <= 128) full[at] = source.pixels[sy * D + sx];
      }
    }
    const delay = done ? 4000 : DELAY;
    if (frame === 0) frames.push({ pixels: full, left: 0, top: 0, width: WIDTH, height: HEIGHT, delay });
    else {
      const top = TOP - 14, height = D + 14;
      const part = new Uint8Array(D * height);
      for (let y = 0; y < height; y++) part.set(full.subarray((top + y) * WIDTH + LEFT, (top + y) * WIDTH + LEFT + D), y * D);
      frames.push({ pixels: part, left: LEFT, top, width: D, height, delay });
    }
    await new Promise((resolve) => setImmediate(resolve));
  }
  return { buffer: encodeGif(WIDTH, HEIGHT, frames, exact), duration: FRAMES * DELAY };
}
