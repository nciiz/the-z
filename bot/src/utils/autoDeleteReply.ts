import { GuildConfig } from "@thez/shared";
import { CommandContext } from "../types/command";

/**
 * بعد نجاح الأمر: يضع ✅ على رسالة الأمر (البادئة) ويجدول حذف رسالة التأكيد
 * حسب إعدادات الأمر في لوحة التحكم، وإلا المدة العامة للسيرفر (الافتراضي 3).
 */
export async function confirmCommand(
  ctx: CommandContext,
  reply: { delete: () => Promise<unknown> } | undefined,
  commandName: string
): Promise<void> {
  ctx.message?.react("✅").catch(() => null);
  if (!reply) return;

  let seconds = 3;
  try {
    const config = await GuildConfig.findOne({ guildId: ctx.guild.id });
    const override = config?.commandOverrides?.find((c: { name: string }) => c.name === commandName);
    if (override?.autoDelete === false) return;
    seconds = override?.autoDeleteSeconds ?? config?.moderation?.autoDeleteConfirmation ?? 3;
  } catch {
    // فشل جلب الإعدادات لا يكسر الأمر
  }
  if (seconds <= 0) return;
  setTimeout(() => void reply.delete().catch(() => null), seconds * 1000);
}
