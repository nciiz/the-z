"use server";

import { GuildConfig, IApplicationsConfig } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";
import { botHeaders, getGuildChannels } from "@/lib/discord";

export async function saveApplications(guildId: string, input: IApplicationsConfig, publish: boolean): Promise<{ ok: boolean; message: string; value?: IApplicationsConfig }> {
  await requireGuildAdmin(guildId);
  const fail = (message: string) => ({ ok: false, message });
  const isId = (v: string) => /^\d{17,20}$/.test(v);
  const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  if (input.forms.length > 10) return fail("الحد الأقصى 10 تقديمات");

  const forms = input.forms.map((f) => ({
    id: /^[a-z0-9]{4,20}$/.test(f.id) ? f.id : Math.random().toString(36).slice(2, 10),
    name: text(f.name, 80), description: text(f.description, 300), open: !!f.open,
    roleId: isId(f.roleId) ? f.roleId : "",
    acceptMessage: text(f.acceptMessage, 1000), rejectMessage: text(f.rejectMessage, 1000),
    cooldownHours: Math.min(Math.max(Math.floor(f.cooldownHours) || 0, 0), 8760),
    questions: f.questions.map((q) => ({ label: text(q.label, 100), long: !!q.long, required: !!q.required })).filter((q) => q.label).slice(0, 15)
  }));
  if (forms.some((f) => !f.name || !f.questions.length)) return fail("كل تقديم يحتاج اسماً وسؤالاً واحداً على الأقل");
  if (input.image && !input.image.startsWith("https://")) return fail("رابط الصورة يجب أن يبدأ بـ https");

  // الرومات يجب أن تكون من هذا السيرفر
  const own = new Set((await getGuildChannels(guildId)).map((c) => c.id));
  if (input.enabled && !own.has(input.reviewChannelId)) return fail("اختر روم مراجعة الطلبات");

  await ensureDb();
  const before: any = (await GuildConfig.findOne({ guildId }).lean())?.applications;
  const value: IApplicationsConfig = {
    enabled: !!input.enabled, forms,
    panelChannelId: own.has(input.panelChannelId) ? input.panelChannelId : "",
    reviewChannelId: own.has(input.reviewChannelId) ? input.reviewChannelId : "",
    reviewerRoleIds: input.reviewerRoleIds.filter(isId),
    title: text(input.title, 256) || "التقديم", description: text(input.description, 2000),
    color: /^#[0-9a-f]{6}$/i.test(input.color) ? input.color : "#0f766e",
    image: text(input.image, 500),
    style: ["menu", "buttons", "both"].includes(input.style ?? "") ? input.style : "menu",
    placeholder: text(input.placeholder, 100), footer: text(input.footer, 500),
    showIcon: input.showIcon !== false, showDetails: input.showDetails !== false,
    panelMessageId: before?.panelChannelId === input.panelChannelId ? before?.panelMessageId ?? "" : ""
  };
  const store = () => GuildConfig.findOneAndUpdate({ guildId }, { $set: { applications: value } }, { upsert: true });
  await store();
  if (!publish) return { ok: true, message: "تم الحفظ", value };

  const open = forms.filter((f) => f.open);
  if (!value.enabled || !value.panelChannelId || !open.length) return { ok: false, value, message: "تم الحفظ، لكن النشر يحتاج تفعيل الميزة وروم اللوحة وتقديماً مفتوحاً" };
  const buttons = open.map((f) => ({ type: 2, style: 1, label: f.name, custom_id: `apply_start_${f.id}` }));
  // اسم السيرفر وأيقونته في رأس اللوحة
  const guildRes = await fetch(`https://discord.com/api/v10/guilds/${guildId}`, { headers: botHeaders(), cache: "no-store" });
  const guild = guildRes.ok ? ((await guildRes.json()) as { name: string; icon: string | null }) : null;
  const icon = guild?.icon ? `https://cdn.discordapp.com/icons/${guildId}/${guild.icon}.png?size=256` : undefined;

  const details = (f: (typeof open)[number]) => [
    f.description,
    value.showDetails ? [
      `الأسئلة: ${f.questions.length}`,
      f.roleId ? `الرتبة: <@&${f.roleId}>` : "",
      f.cooldownHours ? `إعادة التقديم بعد: ${f.cooldownHours} ساعة` : ""
    ].filter(Boolean).join("  |  ") : ""
  ].filter(Boolean).join("\n") || "\u200b";

  const components: object[] = [];
  if (value.style !== "buttons") {
    components.push({ type: 1, components: [{
      type: 3, custom_id: "apply_select", placeholder: value.placeholder || "اختر التقديم المناسب لك",
      options: open.map((f) => ({ label: f.name.slice(0, 100), value: f.id, description: (f.description || `${f.questions.length} أسئلة`).replace(/\n/g, " ").slice(0, 100) }))
    }] });
  }
  if (value.style !== "menu") {
    for (let i = 0; i < buttons.length; i += 5) components.push({ type: 1, components: buttons.slice(i, i + 5) });
  }
  const body = {
    embeds: [{
      ...(guild && value.showIcon ? { author: { name: guild.name, ...(icon ? { icon_url: icon } : {}) } } : {}),
      title: value.title, color: parseInt(value.color.slice(1), 16),
      description: value.description,
      fields: open.map((f) => ({ name: f.name, value: details(f).slice(0, 450) })),
      ...(icon && value.showIcon ? { thumbnail: { url: icon } } : {}),
      ...(value.image ? { image: { url: value.image } } : {}),
      ...(value.footer ? { footer: { text: value.footer } } : {})
    }],
    components
  };
  const send = (method: string, path: string) => fetch(`https://discord.com/api/v10/channels/${value.panelChannelId}/messages${path}`, {
    method, headers: { ...botHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store"
  });
  // نعدل اللوحة المنشورة إن وُجدت وإلا نرسل جديدة
  let res = value.panelMessageId ? await send("PATCH", `/${value.panelMessageId}`) : await send("POST", "");
  if (res.status === 404 && value.panelMessageId) res = await send("POST", "");
  if (!res.ok) return { ok: false, value, message: `تم الحفظ، لكن ديسكورد رفض نشر اللوحة (${res.status}) فتأكد من صلاحيات البوت في الروم` };
  value.panelMessageId = ((await res.json()) as { id: string }).id;
  await store();
  return { ok: true, message: "تم الحفظ ونشر اللوحة", value };
}
