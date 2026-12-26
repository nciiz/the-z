import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "./auth";
import {
  GuildConfig,
  DashboardAccess,
  isSnowflakeId,
  OWNER_ID,
  resolveDashboardSettings,
  resolveGuildAccessLevel
} from "@thez/shared";
import { ensureDb } from "./db";
import {
  getBotGuildIds,
  getGuildMember,
  getUserGuilds,
  hasAdminPermission
} from "./discord";

// كاش للوصول — دقيقة حتى لا يتكرر فحص ديسكورد مع كل ضغطة حفظ
const accessCache = new Map<string, { expiresAt: number }>();
const ACCESS_CACHE_TTL = 60 * 1000;

// كاش للقائمة البيضاء — 30 ثانية
let whitelistCache: { data: string[]; expiresAt: number } | null = null;
const WHITELIST_CACHE_TTL = 30 * 1000;

/**
 * نقطة الحماية الوحيدة لصفحات/إجراءات اللوحة (Server Actions) داخل /dashboard/[guildId]/*.
 *
 * نفس منطق requireApiGuild تمامًا حتى لا تتفكك صلاحيات الوصول بين واجهات REST
 * والإجراءات من الصفحات:
 *  1) الجلسة سليمة + معرّف مستخدم صحيح
 *  2) معرّف السيرفر Snowflake
 *  3) البوت داخل السيرفر
 *  4) عضوية المستخدم (بيانات OAuth محدّثة — ليست مخزنة)
 *  5) الصلاحيات: مالك → Administrator (مع احترام allowAdministrators) → رتب اللوحة
 *  6) أي فشل → إعادة توجيه للوحة
 */
async function checkDashboardWhitelist(userId: string) {
  if (userId === OWNER_ID) return;
  // كاش
  if (whitelistCache && Date.now() < whitelistCache.expiresAt) {
    if (!whitelistCache.data.includes(userId)) {
      console.error(`[guildAccess] المستخدم ${userId} غير مصرح له بالداشبورد (كاش)`);
      redirect("/no-access");
    }
    return;
  }
  try {
    await ensureDb();
    const doc = await DashboardAccess.findOne({ id: "global" });
    const allowed = doc?.allowedUserIds ?? [OWNER_ID];
    const effectiveAllowed = allowed.includes(OWNER_ID) ? allowed : [OWNER_ID, ...allowed];
    whitelistCache = { data: effectiveAllowed, expiresAt: Date.now() + WHITELIST_CACHE_TTL };
    if (!effectiveAllowed.includes(userId)) {
      console.error(`[guildAccess] المستخدم ${userId} غير مصرح له بالداشبورد`);
      redirect("/no-access");
    }
  } catch (err) {
    if (userId !== OWNER_ID) {
      console.error("[guildAccess] فشل فحص القائمة البيضاء:", err);
      redirect("/no-access");
    }
  }
}

export function clearAccessCache() {
  accessCache.clear();
  whitelistCache = null;
}

export async function requireGuildAdmin(guildId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    console.error("[guildAccess] لا جلسة ولا accessToken");
    redirect("/");
  }
  // فشل تجديد توكن ديسكورد → إجبار جلسة نظيفة جديدة بدل استمرار التدفق بصلاحية زائفة
  if ((session as any)?.error === "RefreshFailed") {
    console.error("[guildAccess] RefreshFailed — إعادة توجيه للدخول");
    redirect("/login");
  }
  const userId = (session.user as any)?.id;
  if (!userId || !isSnowflakeId(userId)) {
    console.error("[guildAccess] معرّف المستخدم غير صالح:", userId);
    redirect("/");
  }

  await checkDashboardWhitelist(userId);

  // كاش للوصول الناجح
  const cacheKey = `${userId}:${guildId}`;
  const cachedAccess = accessCache.get(cacheKey);
  if (cachedAccess && Date.now() < cachedAccess.expiresAt) {
    return session;
  }

  if (!isSnowflakeId(guildId)) {
    console.error("[guildAccess] معرّف السيرفر غير صالح:", guildId);
    redirect("/dashboard");
  }

  try {
    // البوت داخل السيرفر
    const botGuildIds = await getBotGuildIds();
    if (!botGuildIds.has(guildId)) {
      console.error(`[guildAccess] البوت غير داخل السيرفر ${guildId} (البوت في ${botGuildIds.size} سيرفر)`);
      redirect("/dashboard");
    }

    // عضوية المستخدم (بدون كاش)
    const guilds = await getUserGuilds(session.accessToken, true);
    const target = guilds.find((g) => g.id === guildId);
    if (!target) {
      console.error(`[guildAccess] المستخدم غير عضو في السيرفر ${guildId}`);
      redirect("/dashboard");
    }

    await ensureDb();
    const config = await GuildConfig.findOne({ guildId });
    const settings = resolveDashboardSettings(config);

    let memberRoleIds: string[] = [];
    const member = await getGuildMember(guildId, userId);
    if (member) memberRoleIds = member.roles;

    const level = resolveGuildAccessLevel({
      isOwner: target.owner,
      isAdministrator: hasAdminPermission(target.permissions),
      allowAdministrators: settings.allowAdministrators !== false,
      userId,
      memberRoleIds,
      dashboardRoles: settings.roles
    });

    if (level === "none") {
      console.error(
        `[guildAccess] لا صلاحية للوحة: owner=${target.owner} admin=${hasAdminPermission(target.permissions)} roles=${memberRoleIds.join(",")}`
      );
      redirect("/dashboard");
    }

    // نجاح — خزّن في الكاش
    accessCache.set(cacheKey, { expiresAt: Date.now() + ACCESS_CACHE_TTL });
  } catch (err) {
    console.error("[guildAccess] خطأ أثناء الفحص:", err);
    redirect("/dashboard");
  }

  return session;
}

export async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) redirect("/");
  if ((session as any)?.error === "RefreshFailed") redirect("/login");
  const userId = (session.user as any)?.id;
  if (userId && isSnowflakeId(userId)) {
    await checkDashboardWhitelist(userId);
  }
  return session;
}

export async function requireDashboardAccess() {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) redirect("/");
  if ((session as any)?.error === "RefreshFailed") redirect("/login");
  const userId = (session.user as any)?.id;
  if (!userId || !isSnowflakeId(userId)) redirect("/");
  await checkDashboardWhitelist(userId);
  return session;
}