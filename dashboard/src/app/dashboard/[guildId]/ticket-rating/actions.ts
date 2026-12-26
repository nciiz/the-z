"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_TICKET_RATING, GuildConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";

export type Result = { ok: boolean; message: string } | null;

export async function saveRatingSettings(guildId: string, _prev: Result, form: FormData): Promise<Result> {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  const channelId = text("channelId", 20);
  const color = text("color", 7);
  const count = Number(form.get("count"));
  const labels = [1, 2, 3, 4, 5].slice(0, count).map((i) => text(`label${i}`, 80) || String(i));
  if (channelId && !/^\d{17,20}$/.test(channelId)) return { ok: false, message: "روم غير صحيح" };
  if (!/^#[0-9a-f]{6}$/i.test(color)) return { ok: false, message: "لون غير صحيح" };
  if (![2, 3, 4, 5].includes(count)) return { ok: false, message: "عدد الأزرار من 2 إلى 5" };

  const image = text("image", 900_000);
  if (image && !/^(https:\/\/|data:image\/)/.test(image)) return { ok: false, message: "رابط الصورة يجب أن يبدأ بـ https" };

  const config = await GuildConfig.findOne({ guildId }).lean();
  if (!config?.tickets) return { ok: false, message: "احفظ إعدادات التذاكر أولاً" };
  const rating = {
    enabled: form.get("enabled") === "on",
    askComment: form.get("askComment") === "on",
    channelId, color, labels, image,
    title: text("title", 250) || DEFAULT_TICKET_RATING.title,
    message: text("message", 2000) || DEFAULT_TICKET_RATING.message,
    thanks: text("thanks", 1000) || DEFAULT_TICKET_RATING.thanks
  };
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { tickets: { ...config.tickets, rating } } });
  revalidatePath(`/dashboard/${guildId}/ticket-rating`);
  return { ok: true, message: "تم الحفظ" };
}
