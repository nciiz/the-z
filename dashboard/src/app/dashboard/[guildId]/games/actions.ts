"use server";

import { revalidatePath } from "next/cache";
import { GameScore, GuildConfig, MINI_GAMES } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";

export type Result = { ok: boolean; message: string } | null;

export async function saveGames(guildId: string, _prev: Result, form: FormData): Promise<Result> {
  await requireGuildAdmin(guildId);
  await ensureDb();
  if (form.get("intent") === "reset") {
    for (const s of await GameScore.find({ guildId }).lean()) await GameScore.deleteOne({ guildId, userId: s.userId });
    revalidatePath(`/dashboard/${guildId}/games`);
    return { ok: true, message: "تم تصفير النقاط" };
  }
  const seconds = Number(form.get("seconds"));
  const points = Number(form.get("points"));
  const background = String(form.get("background") ?? "").trim();
  const accent = String(form.get("accent") ?? "");
  if (!(seconds >= 5 && seconds <= 120) || !(points >= 1 && points <= 100)) return { ok: false, message: "الوقت من 5 إلى 120 والنقاط من 1 إلى 100" };
  if (background && !background.startsWith("https://")) return { ok: false, message: "رابط الخلفية يجب أن يبدأ بـ https" };
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return { ok: false, message: "لون غير صحيح" };
  const games = {
    enabled: form.get("enabled") === "on",
    channels: form.getAll("channels").map(String).filter((c) => /^\d{17,20}$/.test(c)),
    disabled: MINI_GAMES.map((g) => g.id as string).filter((id) => form.get(`game_${id}`) !== "on"),
    seconds, points, background, accent,
    words: String(form.get("words") ?? "").split(/\s+/).filter((w) => w.length >= 2 && w.length <= 12).slice(0, 500)
  };
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { games } }, { upsert: true });
  revalidatePath(`/dashboard/${guildId}/games`);
  return { ok: true, message: "تم الحفظ" };
}
