"use server";

import { GuildConfig, IImageLayout, ImageKind } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";

export async function saveLayout(guildId: string, kind: ImageKind, layout: IImageLayout): Promise<{ ok: boolean; message: string }> {
  await requireGuildAdmin(guildId);
  if (!["welcome", "leave", "suggestion"].includes(kind)) return { ok: false, message: "نوع غير صحيح" };
  if (JSON.stringify(layout).length > 900_000) return { ok: false, message: "صورة الخلفية كبيرة جداً" };
  if (layout.background && !/^(https:\/\/|data:image\/)/.test(layout.background)) return { ok: false, message: "رابط الخلفية يجب أن يبدأ بـ https" };
  await ensureDb();
  const config = await GuildConfig.findOne({ guildId }).lean();
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { imageLayouts: { ...config?.imageLayouts, [kind]: layout } } }, { upsert: true });
  return { ok: true, message: "تم الحفظ" };
}
