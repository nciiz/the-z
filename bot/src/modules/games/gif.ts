/** مرمّز GIF خفيف بلوحة ألوان ثابتة (6×6×6): أسرع بكثير من حساب الألوان لكل إطار */
const level = (v: number) => Math.round(v / 51);

/** ألوان التصميم تُحفظ بدقتها في خانات اللوحة الزائدة بعد المكعب */
export function toIndexed(rgba: Uint8ClampedArray, exact: string[] = []): Uint8Array {
  const extra = exact.map(rgb);
  const out = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) {
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    const hit = extra.findIndex((c) => Math.abs(c[0] - r) + Math.abs(c[1] - g) + Math.abs(c[2] - b) < 14);
    out[i] = hit >= 0 ? 216 + hit : level(r) * 36 + level(g) * 6 + level(b);
  }
  return out;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function lzw(pixels: Uint8Array): number[] {
  const bytes: number[] = [8];
  const block: number[] = [];
  let bits = 0, value = 0, size = 9, next = 258;
  let table = new Map<number, number>();
  const flush = () => { bytes.push(block.length, ...block); block.length = 0; };
  const emit = (code: number) => {
    value |= code << bits;
    bits += size;
    while (bits >= 8) {
      block.push(value & 255);
      value >>>= 8;
      bits -= 8;
      if (block.length === 255) flush();
    }
  };
  emit(256);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const key = (prefix << 8) | pixels[i];
    const found = table.get(key);
    if (found !== undefined) { prefix = found; continue; }
    emit(prefix);
    if (next === 4096) {
      emit(256);
      table = new Map();
      next = 258;
      size = 9;
    } else {
      if (next === 1 << size) size++;
      table.set(key, next++);
    }
    prefix = pixels[i];
  }
  emit(prefix);
  emit(257);
  if (bits > 0) block.push(value & 255);
  if (block.length) flush();
  bytes.push(0);
  return bytes;
}

export interface GifFrame { pixels: Uint8Array; left: number; top: number; width: number; height: number; delay: number }

/** بدون تكرار: تلف مرة وتثبت على آخر إطار */
export function encodeGif(width: number, height: number, frames: GifFrame[], exact: string[] = []): Buffer {
  const extra = exact.map(rgb);
  const word = (v: number) => [v & 255, v >> 8];
  const palette: number[] = [];
  for (let i = 0; i < 256; i++) palette.push(...(i < 216 ? [Math.floor(i / 36) * 51, (Math.floor(i / 6) % 6) * 51, (i % 6) * 51] : extra[i - 216] ?? [0, 0, 0]));
  const parts: Buffer[] = [Buffer.from([...Buffer.from("GIF89a"), ...word(width), ...word(height), 0xf7, 0, 0, ...palette])];
  for (const f of frames) {
    parts.push(Buffer.from([0x21, 0xf9, 4, 4, ...word(Math.round(f.delay / 10)), 0, 0, 0x2c, ...word(f.left), ...word(f.top), ...word(f.width), ...word(f.height), 0]));
    parts.push(Buffer.from(lzw(f.pixels)));
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}
