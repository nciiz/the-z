import { createCanvas, loadImage, SKRSContext2D } from "@napi-rs/canvas";
import { IGamesConfig } from "@thez/shared";
import { ensureFontLoaded } from "../../utils/fonts";

const load = (src?: string) =>
  src && /^(https:\/\/|data:image\/)/.test(src) ? loadImage(src).catch(() => null) : Promise.resolve(null);

async function base(settings: IGamesConfig, title: string) {
  const canvas = createCanvas(900, 400);
  const ctx = canvas.getContext("2d");
  const font = await ensureFontLoaded();
  const background = await load(settings.background);
  ctx.fillStyle = "#171a21";
  ctx.fillRect(0, 0, 900, 400);
  if (background) {
    const scale = Math.max(900 / background.width, 400 / background.height);
    ctx.drawImage(background, (900 - background.width * scale) / 2, (400 - background.height * scale) / 2, background.width * scale, background.height * scale);
    ctx.fillStyle = "rgba(15,17,22,0.65)";
    ctx.fillRect(0, 0, 900, 400);
  }
  ctx.fillStyle = settings.accent;
  ctx.fillRect(0, 0, 900, 10);
  text(ctx, font, title, 450, 65, 30, "#c3c9d4");
  return { canvas, ctx, font };
}

function text(ctx: SKRSContext2D, font: string, value: string, x: number, y: number, size: number, color = "#ffffff") {
  ctx.font = `bold ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.direction = "rtl";
  ctx.fillText(value, x, y, 840);
}

export async function challengeCard(settings: IGamesConfig, title: string, body: string, extra: { swatch?: string; image?: string } = {}) {
  const { canvas, ctx, font } = await base(settings, title);
  const picture = await load(extra.image);
  if (picture) {
    const scale = Math.min(520 / picture.width, 260 / picture.height);
    ctx.drawImage(picture, 450 - (picture.width * scale) / 2, 235 - (picture.height * scale) / 2, picture.width * scale, picture.height * scale);
  } else if (extra.swatch) {
    ctx.fillStyle = extra.swatch;
    ctx.fillRect(300, 120, 300, 220);
  } else {
    text(ctx, font, body, 450, 245, 80);
  }
  return canvas.encode("png");
}

export async function winnerCard(settings: IGamesConfig, name: string, avatarURL: string, seconds: string, total: number) {
  const { canvas, ctx, font } = await base(settings, "الفائز");
  const avatar = await load(avatarURL);
  if (avatar) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(450, 180, 80, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatar, 370, 100, 160, 160);
    ctx.restore();
  }
  ctx.strokeStyle = settings.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(450, 180, 83, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, font, name, 450, 310, 36);
  text(ctx, font, `الوقت ${seconds} ثانية  |  رصيدك ${total} نقطة`, 450, 360, 24, "#c3c9d4");
  return canvas.encode("png");
}
