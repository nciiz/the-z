import { createCanvas, loadImage } from "@napi-rs/canvas";
import { User } from "discord.js";
import { IGamesConfig } from "@thez/shared";
import { ensureFontLoaded } from "../../utils/fonts";

/** صورة اللاعبين: المقصى باهت وعليه X، وصاحب الدور حوله إطار */
export async function playersCard(settings: IGamesConfig, title: string, players: User[], out = new Set<string>(), turn?: string) {
  const columns = 5;
  const rows = Math.max(1, Math.ceil(players.length / columns));
  const canvas = createCanvas(900, 110 + rows * 160);
  const ctx = canvas.getContext("2d");
  const font = await ensureFontLoaded();
  ctx.fillStyle = "#171a21";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = settings.accent;
  ctx.fillRect(0, 0, 900, 10);
  ctx.textAlign = "center";
  ctx.direction = "rtl";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 32px ${font}`;
  ctx.fillText(title, 450, 65, 840);
  const avatars = await Promise.all(players.map((p) => loadImage(p.displayAvatarURL({ extension: "png", size: 128 })).catch(() => null)));
  players.forEach((player, i) => {
    const inRow = Math.min(columns, players.length - Math.floor(i / columns) * columns);
    const x = 450 + ((i % columns) - (inRow - 1) / 2) * 170;
    const y = 160 + Math.floor(i / columns) * 160;
    ctx.globalAlpha = out.has(player.id) ? 0.25 : 1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 50, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#30343e";
    ctx.fillRect(x - 50, y - 50, 100, 100);
    if (avatars[i]) ctx.drawImage(avatars[i]!, x - 50, y - 50, 100, 100);
    ctx.restore();
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold 20px ${font}`;
    ctx.fillText(player.displayName, x, y + 80, 150);
    ctx.globalAlpha = 1;
    if (turn === player.id) {
      ctx.strokeStyle = settings.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(x, y, 55, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (out.has(player.id)) {
      ctx.strokeStyle = "#da373c";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x - 35, y - 35); ctx.lineTo(x + 35, y + 35);
      ctx.moveTo(x + 35, y - 35); ctx.lineTo(x - 35, y + 35);
      ctx.stroke();
    }
  });
  return canvas.encode("png");
}

/** علم مبكسل يتضح تدريجياً */
export async function pixelFlag(code: string, blocks: number) {
  const flag = await loadImage(`https://flagcdn.com/w640/${code}.png`);
  const height = Math.round((640 * flag.height) / flag.width);
  const small = createCanvas(blocks, Math.max(1, Math.round((blocks * height) / 640)));
  small.getContext("2d").drawImage(flag, 0, 0, small.width, small.height);
  const canvas = createCanvas(640, height);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, 640, height);
  return canvas.encode("png");
}
