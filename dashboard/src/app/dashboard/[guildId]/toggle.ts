"use server";

import { revalidatePath } from "next/cache";
import { GuildConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { logAction } from "@/lib/logger";
import { FEATURE_GROUPS } from "@/lib/features";

export async function toggleFeature(guildId: string, key: string, enabled: boolean): Promise<boolean> {
  const session: any = await requireGuildAdmin(guildId);
  // المفاتيح المسموحة فقط من سجل الميزات
  if (!FEATURE_GROUPS.some((g) => g.items.some((i) => i.key && i.key === key))) return false;
  await ensureDb();
  const config: any = await GuildConfig.findOne({ guildId }).lean();
  if (!config?.[key]) return false;
  await GuildConfig.findOneAndUpdate({ guildId }, { $set: { [key]: { ...config[key], enabled } } as any });
  logAction({ label: `feature/${key}/${enabled ? "on" : "off"}`, guildId, userId: session.user.id, userName: session.user.name ?? undefined, action: `${enabled ? "تشغيل" : "إيقاف"} ميزة ${key}` });
  revalidatePath(`/dashboard/${guildId}`);
  return true;
}
