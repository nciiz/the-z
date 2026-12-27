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

/** قائمة الألعاب في أعمدة بنفس تصميم البطاقات */
export async function menuCard(settings: IGamesConfig, sections: { title: string; games: { name: string; about: string }[] }[]) {
  const font = await ensureFontLoaded();
  const rows = sections.reduce((sum, s) => sum + Math.ceil(s.games.length / 3), 0);
  const canvas = createCanvas(900, 40 + sections.length * 60 + rows * 92);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#171a21";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = settings.accent;
  ctx.fillRect(0, 0, 900, 10);
  let y = 30;
  for (const section of sections) {
    text(ctx, font, section.title, 450, y + 35, 28);
    y += 60;
    section.games.forEach((game, i) => {
      const x = 900 - 20 - 280 - (i % 3) * 290; // من اليمين لليسار
      const top = y + Math.floor(i / 3) * 92;
      ctx.fillStyle = "#242831";
      ctx.fillRect(x, top, 280, 80);
      ctx.fillStyle = settings.accent;
      ctx.fillRect(x + 275, top, 5, 80);
      ctx.textAlign = "right";
      ctx.direction = "rtl";
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold 22px ${font}`;
      ctx.fillText(`${settings.prefix || "!"}${game.name}`, x + 262, top + 34, 250);
      ctx.fillStyle = "#b4bac6";
      ctx.font = `15px ${font}`;
      ctx.fillText(game.about, x + 262, top + 62, 250);
    });
    y += Math.ceil(section.games.length / 3) * 92;
  }
  return canvas.encode("png");
}
