"use server";

import { revalidatePath } from "next/cache";
import { GuildConfig, StreakUser } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";

export type Result = { ok: boolean; message: string } | null;

export async function saveStreak(guildId: string, _prev: Result, form: FormData): Promise<Result> {
  await requireGuildAdmin(guildId);
  await ensureDb();
  const int = (name: string) => Number(form.get(name));
  const enabled = form.get("enabled") === "on";
  const channelId = String(form.get("channelId") ?? "");
  const reminderAfterHours = int("reminder");
  const failAfterHours = int("fail");
  const shields = int("shields");
  const utcOffset = int("offset");
  const within = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

  if (enabled && !/^\d{17,20}$/.test(channelId)) return { ok: false, message: "اختر روم الستريك" };
  if (!within(failAfterHours, 24, 168)) return { ok: false, message: "مهلة الفشل من 24 إلى 168 ساعة" };
  if (!within(reminderAfterHours, 1, failAfterHours - 1)) return { ok: false, message: "التذكير لازم يكون قبل مهلة الفشل" };
  if (!within(shields, 0, 10) || !within(utcOffset, -12, 14)) return { ok: false, message: "قيمة غير صحيحة" };

  // عند إعادة التفعيل تبدأ المهلة من جديد حتى لا يفشل الجميع دفعة واحدة
  const before = await GuildConfig.findOne({ guildId }).lean();
  if (enabled && !before?.streak?.enabled) {
    for (const r of await StreakUser.find({ guildId }).lean()) {
      await StreakUser.findOneAndUpdate({ guildId, userId: r.userId }, { $set: { lastAt: Date.now(), reminded: false } });
    }
  }
  await GuildConfig.findOneAndUpdate(
    { guildId },
    { $set: { streak: { enabled, channelId, reminderAfterHours, failAfterHours, shields, utcOffset,
      allowVideo: form.get("allowVideo") === "on", deleteText: form.get("deleteText") === "on",
      dmOnFail: form.get("dmOnFail") === "on", announceFail: form.get("announceFail") === "on",
      shieldEvery: Math.min(Math.max(Math.floor(int("shieldEvery")) || 0, 0), 365),
      successTitle: String(form.get("successTitle") ?? "").slice(0, 100), failMessage: String(form.get("failMessage") ?? "").slice(0, 500)
    } } },
    { upsert: true }
  );
  revalidatePath(`/dashboard/${guildId}/streak`);
  return { ok: true, message: "تم الحفظ" };
}
