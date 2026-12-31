"use server";

import { PanelRequest } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { getGuildChannels } from "@/lib/discord";

export async function sendPanel(guildId: string, type: "tickets" | "colors", channelId: string): Promise<{ ok: boolean; message: string }> {
  await requireGuildAdmin(guildId);
  if (!["tickets", "colors"].includes(type)) return { ok: false, message: "نوع غير معروف" };
  if (!(await getGuildChannels(guildId)).some((c) => c.id === channelId)) return { ok: false, message: "اختر الروم" };
  await ensureDb();
  const createdAt = Date.now();
  await PanelRequest.create({ guildId, type, channelId, status: "pending", createdAt });
  // ننتظر رد البوت
  for (let i = 0; i < 15; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const request: any = await PanelRequest.findOne({ guildId, createdAt });
    if (request?.status === "done") return { ok: true, message: "تم إرسال اللوحة" };
    if (request?.status === "failed") return { ok: false, message: request.error ?? "فشل الإرسال" };
  }
  return { ok: false, message: "البوت لم يرد بعد، تأكد أنه متصل" };
}
