"use server";

import { revalidatePath } from "next/cache";
import { GameScore, GuildConfig, MINI_GAMES, SERVER_GAMES } from "@thez/shared";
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
  const prefix = String(form.get("prefix") ?? "").trim();
  if (!prefix || prefix.length > 3 || /\s/.test(prefix)) return { ok: false, message: "البادئة من حرف إلى 3 بدون مسافات" };
  const lobbySeconds = Number(form.get("lobby"));
  if (!(lobbySeconds >= 10 && lobbySeconds <= 120)) return { ok: false, message: "وقت الانضمام من 10 إلى 120" };
  const ids = (name: string) => form.getAll(name).map(String).filter((v) => /^\d{17,20}$/.test(v));
  const bounded = (name: string, max: number) => Math.min(Math.max(Math.floor(Number(form.get(name)) || 0), 0), max);
  const rules = Object.fromEntries([...MINI_GAMES, ...SERVER_GAMES].map(({ id }) => [id, {
    roles: ids(`rule_${id}_roles`), channels: ids(`rule_${id}_channels`),
    users: String(form.get(`rule_${id}_users`) ?? "").match(/\d{17,20}/g) ?? [],
    color: /^#[0-9a-f]{6}$/i.test(String(form.get(`rule_${id}_color`) ?? "")) ? String(form.get(`rule_${id}_color`)) : "",
    background: String(form.get(`rule_${id}_background`) ?? "").startsWith("https://") ? String(form.get(`rule_${id}_background`)) : "",
    cooldown: bounded(`rule_${id}_cooldown`, 3600), points: bounded(`rule_${id}_points`, 100), seconds: bounded(`rule_${id}_seconds`, 120)
  }]));
  const games = {
    rules, roles: ids("roles"),
    prefix, lobbySeconds,
    enabled: form.get("enabled") === "on",
    channels: form.getAll("channels").map(String).filter((c) => /^\d{17,20}$/.test(c)),
    disabled: [...MINI_GAMES, ...SERVER_GAMES].map((g) => g.id as string).filter((id) => form.get(`game_${id}`) !== "on"),
    seconds, points, background, accent,
    words: String(form.get("words") ?? "").split(/\s+/).filter((w) => w.length >= 2 && w.length <= 12).slice(0, 500)
  };
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { games } }, { upsert: true });
  revalidatePath(`/dashboard/${guildId}/games`);
  return { ok: true, message: "تم الحفظ" };
}
