"use server";

import { revalidatePath } from "next/cache";
import { JailUser, LevelUser, ModerationLog, Warning, GuildConfig, xpForLevel } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { botHeaders, getGuildChannels, getGuildRoles } from "@/lib/discord";

export type Result = { ok: boolean; message: string } | null;
const API = "https://discord.com/api/v10";
const isId = (v: string) => /^\d{17,20}$/.test(v);

async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(API + path, {
    method,
    cache: "no-store",
    headers: { ...botHeaders(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 429) throw new Error("ديسكورد طلب الانتظار، جرّب بعد شوي");
  if (res.status === 403) throw new Error("البوت ما عنده الصلاحية أو رتبته أقل من المطلوب");
  if (!res.ok) throw new Error(`رفض ديسكورد الطلب (${res.status})`);
  return res.status === 204 ? null : res.json();
}

export async function runAction(guildId: string, _prev: Result, form: FormData): Promise<Result> {
  const session: any = await requireGuildAdmin(guildId);
  const moderatorId: string = session?.user?.id ?? session?.userId ?? "dashboard";
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const userId = get("userId");
  const channelId = get("channelId");
  const num = Number(get("number"));
  const type = get("type");
  const NAMES: Record<string, string> = { warn: "تحذير", unjail: "فك سجن", unban: "فك حظر", lock: "قفل روم", unlock: "فتح روم", slowmode: "وضع بطيء", clear: "مسح رسائل" };
  const log = async (action: string, target: string, reason?: string) => {
    await ModerationLog.create({ guildId, userId: target, moderatorId, action, reason });
    const config = await GuildConfig.findOne({ guildId }).lean();
    const logChannel = config?.logging?.enabled ? config.logging.channels?.moderation : undefined;
    if (!logChannel) return;
    const isChannel = ["lock", "unlock", "slowmode", "clear"].includes(action);
    await api(`/channels/${logChannel}/messages`, "POST", {
      allowed_mentions: { parse: [] },
      embeds: [{
        title: NAMES[action] ?? action, color: 0x4263d6, timestamp: new Date().toISOString(), footer: { text: "من لوحة التحكم" },
        description: [`${isChannel ? `الروم: <#${target}>` : `العضو: <@${target}>`}`, `المشرف: <@${moderatorId}>`, reason ? `السبب: ${reason}` : ""].filter(Boolean).join("\n")
      }]
    }).catch(() => null); // فشل السجل لا يلغي الإجراء المنفذ
  };
  const needUser = () => { if (!isId(userId)) throw new Error("آيدي العضو غير صحيح"); };
  const needNumber = (min: number, max: number) => {
    if (!get("number") || !Number.isInteger(num) || num < min || num > max) throw new Error(`اكتب رقم بين ${min} و ${max}`);
  };

  try {
    await ensureDb();
    if (type === "warn") {
      needUser();
      const reason = get("reason").slice(0, 500) || "لا يوجد سبب";
      await api(`/guilds/${guildId}/members/${userId}`);
      await Warning.create({ guildId, userId, moderatorId, reason });
      await log("warn", userId, reason);
    } else if (type === "unwarn") {
      await Warning.deleteOne({ guildId, _id: get("id") });
    } else if (type === "unjail") {
      needUser();
      const record = await JailUser.findOne({ guildId, userId });
      if (!record) throw new Error("العضو مو مسجون");
      const config = await GuildConfig.findOne({ guildId }).lean();
      const member = await api(`/guilds/${guildId}/members/${userId}`);
      const roles = await getGuildRoles(guildId);
      const usable = new Set(roles.filter((r: any) => !r.managed && r.id !== guildId).map((r) => r.id));
      const jailRole = config?.jail?.roleId;
      const next = new Set<string>(member.roles.filter((id: string) => id !== jailRole));
      record.originalRoles.filter((id: string) => usable.has(id)).forEach((id: string) => next.add(id));
      await api(`/guilds/${guildId}/members/${userId}`, "PATCH", { roles: [...next] });
      await JailUser.deleteOne({ guildId, userId });
      await log("unjail", userId);
    } else if (type === "unban") {
      needUser();
      await api(`/guilds/${guildId}/bans/${userId}`, "DELETE");
      await log("unban", userId);
    } else if (type === "setlevel") {
      needUser();
      needNumber(0, 1000);
      let totalXp = 0;
      for (let i = 0; i < num; i++) totalXp += xpForLevel(i);
      await LevelUser.findOneAndUpdate({ guildId, userId }, { $set: { totalXp, level: num, xp: 0 } }, { upsert: true });
    } else {
      const channel: any = (await getGuildChannels(guildId)).find((c) => c.id === channelId && [0, 5].includes(c.type));
      if (!channel) throw new Error("اختر روم كتابي من القائمة");
      if (type === "lock" || type === "unlock") {
        const current: any = await api(`/channels/${channelId}`);
        const everyone = current.permission_overwrites?.find((o: any) => o.id === guildId);
        const send = BigInt(2048);
        let allow = BigInt(everyone?.allow ?? 0) & ~send;
        let deny = BigInt(everyone?.deny ?? 0) & ~send;
        if (type === "lock") deny |= send;
        await api(`/channels/${channelId}/permissions/${guildId}`, "PUT", { type: 0, allow: String(allow), deny: String(deny) });
      } else if (type === "slowmode") {
        needNumber(0, 21600);
        await api(`/channels/${channelId}`, "PATCH", { rate_limit_per_user: num });
      } else if (type === "clear") {
        needNumber(1, 100);
        const messages: any[] = await api(`/channels/${channelId}/messages?limit=${num}`);
        const cutoff = Date.now() - 13.9 * 86_400_000;
        const ids = messages.filter((m) => Date.parse(m.timestamp) > cutoff).map((m) => m.id);
        if (!ids.length) throw new Error("ما في رسائل أحدث من 14 يوم");
        if (ids.length === 1) await api(`/channels/${channelId}/messages/${ids[0]}`, "DELETE");
        else await api(`/channels/${channelId}/messages/bulk-delete`, "POST", { messages: ids });
      } else throw new Error("إجراء غير معروف");
      await log(type, channelId);
    }
    revalidatePath(`/dashboard/${guildId}/actions`);
    return { ok: true, message: "تم التنفيذ" };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "فشل التنفيذ" };
  }
}
