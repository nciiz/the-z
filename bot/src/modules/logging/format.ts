import { EmbedBuilder } from "discord.js";

/** توحيد شكل السجلات: عناوين وحقول عربية بلا إيموجي ولون حسب نوع الحدث */
const TITLES: Record<string, string> = {
  "Channel Created": "إنشاء روم", "Channel Deleted": "حذف روم", "Channel Updated": "تعديل روم",
  "Invite Created": "إنشاء دعوة", "Invite Deleted": "حذف دعوة",
  "Member Banned": "حظر عضو", "Member Unbanned": "فك حظر", "Member Joined": "انضمام عضو", "Member Left": "مغادرة عضو", "Member Updated": "تعديل عضو",
  "Message Deleted": "حذف رسالة", "Message Edited": "تعديل رسالة", "Messages Bulk Deleted": "حذف رسائل جماعي",
  "Role Created": "إنشاء رتبة", "Role Deleted": "حذف رتبة", "Role Updated": "تعديل رتبة",
  "Server Updated": "تعديل السيرفر", "Voice State Updated": "نشاط صوتي", "Auto-Mod Violation": "مخالفة الإشراف التلقائي"
};

const WORDS: Record<string, string> = {
  "Account Age": "عمر الحساب", "Account Created": "تاريخ إنشاء الحساب", Attachments: "المرفقات", "Audit Reason": "سبب السجل",
  Author: "الكاتب", "Banned By": "حظره", Category: "التصنيف", Channel: "الروم", Code: "الرمز", Color: "اللون", "Created By": "أنشأه",
  Creator: "المنشئ", "Deleted By": "حذفه", Expires: "ينتهي", "Joined Server": "انضم للسيرفر", "Left At": "وقت المغادرة",
  "Max Age": "مدة الصلاحية", "Max Uses": "أقصى استخدام", "Message Content": "محتوى الرسالة", "Message Link": "رابط الرسالة",
  "Messages Deleted": "عدد المحذوف", Moderator: "المشرف", "New Account": "حساب جديد", "New Content": "بعد التعديل",
  "Old Content": "قبل التعديل", Permissions: "الصلاحيات", Position: "الترتيب", Punishment: "العقوبة", Reason: "السبب",
  Role: "الرتبة", "Roles Had": "الرتب السابقة", Roles: "الرتب", "Sample Messages": "عينة من الرسائل",
  "Server Members": "عدد الأعضاء", Server: "السيرفر", Time: "الوقت", "Timeout Duration": "مدة التقييد", Type: "النوع",
  "Unbanned By": "فك الحظر", "Updated By": "عدّله", "User Created": "تاريخ إنشاء الحساب", User: "العضو", Uses: "مرات الاستخدام",
  "Violation Type": "نوع المخالفة"
};

/** بدايات أسطر التغييرات */
const LINES: [RegExp, string][] = ([
  ["Name", "الاسم"], ["Topic", "الوصف"], ["Slowmode", "الوضع البطيء"], ["Parent", "التصنيف"], ["Nickname", "الاسم المستعار"],
  ["Roles Added", "رتب مضافة"], ["Roles Removed", "رتب محذوفة"], ["Color", "اللون"], ["Hoisted", "ظاهرة منفصلة"],
  ["Mentionable", "قابلة للمنشن"], ["Permissions Added", "صلاحيات مضافة"], ["Permissions Removed", "صلاحيات محذوفة"],
  ["Joined", "دخل"], ["Left", "خرج"], ["Moved", "انتقل"]
] as const).map(([en, ar]) => [new RegExp(`^${en}:`, "gm"), `${ar}:`]);

export const LOG_KEY_NAMES: Record<string, string> = {
  moderation: "الإشراف", members: "الأعضاء", messages: "الرسائل", voice: "الصوت", server: "السيرفر", roles: "الرتب",
  channels: "الرومات", invites: "الدعوات", suggestions: "الاقتراحات", leveling: "المستويات", jail: "السجن",
  reactionroles: "رتب التفاعل", gifblock: "حظر GIF", tickets: "التذاكر", streak: "الستريك", files: "الملفات"
};

const translate = (text: string) => LINES.reduce((out, [pattern, ar]) => out.replace(pattern, ar), text);

export function localizeLogEmbed(embed: EmbedBuilder, key: string): void {
  const raw = embed.data.title?.replace(/^[^\p{L}]+/u, "");
  if (raw) embed.setTitle(TITLES[raw] ?? raw);
  if (embed.data.description) embed.setDescription(translate(embed.data.description));
  for (const field of embed.data.fields ?? []) {
    field.name = WORDS[field.name] ?? field.name;
    field.value = translate(field.value).slice(0, 1024);
  }
  const red = /Deleted|Banned|Left|Violation/.test(raw ?? "") && !/Unbanned/.test(raw ?? "");
  const green = /Created|Joined|Unbanned/.test(raw ?? "");
  if (raw && TITLES[raw]) embed.setColor(red ? 0xda373c : green ? 0x23a55a : 0x4263d6);
  embed.setFooter({ text: LOG_KEY_NAMES[key] ?? "السجلات" });
}
