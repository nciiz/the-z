import { createCanvas, loadImage } from "@napi-rs/canvas";
import { drawLayout, IMAGE_SIZES, IImageLayout, ImageKind } from "@thez/shared";
import { ensureFontLoaded } from "./fonts";

const safeLoad = async (src?: string) =>
  src && (src.startsWith("data:image/") || /^https?:\/\//i.test(src)) ? loadImage(src).catch(() => undefined) : undefined;

export async function renderLayout(
  kind: ImageKind, layout: IImageLayout, fallbackBackground: string | undefined, avatarURL: string, vars: Record<string, string>
): Promise<Buffer> {
  const { width, height } = IMAGE_SIZES[kind];
  const canvas = createCanvas(width, height);
  const font = await ensureFontLoaded();
  const [background, avatar] = await Promise.all([safeLoad(layout.background || fallbackBackground), safeLoad(avatarURL)]);
  drawLayout(canvas.getContext("2d"), kind, layout, { background, avatar }, vars, font);
  return canvas.encode("png");
}
