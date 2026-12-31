import { ClipboardList, Activity, Archive, Award, BarChart3, Bell, BookOpen, Clock, DoorOpen, Download, FileText, Film, Flame, Gamepad2, Gauge, Gavel, Gift, Hash, HeartPulse, History, ImageOff, KeyRound, LayoutTemplate, Lightbulb, List, Lock, MessageSquare, Mic, Palette, Radio, ScrollText, Settings, ShieldAlert, ShieldCheck, SmilePlus, Star, Terminal, Ticket, TrendingUp, UserCog, Users } from "lucide-react";

export const FEATURE_GROUPS = [
  { title: "الأساسيات", items: [
    { href: "/stats", label: "الإحصائيات", icon: BarChart3, about: "أرقام نشاط السيرفر", key: "" },
    { href: "/members", label: "الأعضاء", icon: Users, about: "البحث عن الأعضاء وإدارتهم", key: "" },
    { href: "/commands", label: "الأوامر", icon: Terminal, about: "تشغيل كل أمر وصلاحياته واختصاره ورده", key: "" },
    { href: "/bot-presence", label: "نشاط البوت", icon: Activity, about: "الحالة والنص الظاهر تحت اسم البوت", key: "" },
    { href: "/notifications", label: "الإشعارات", icon: Bell, about: "تنبيهات البوت لك", key: "" },
  ] },
  { title: "الإشراف والحماية", items: [
    { href: "/actions", label: "الإجراءات", icon: Gavel, about: "التحذيرات والمحظورين والمسجونين وقفل الرومات", key: "" },
    { href: "/automod", label: "الرقابة التلقائية", icon: ShieldCheck, about: "الكلمات الممنوعة والسبام والمنشن", key: "automod" },
    { href: "/antinuke", label: "مكافحة التخريب", icon: ShieldAlert, about: "إيقاف الحذف والحظر الجماعي", key: "antiNuke" },
    { href: "/captcha", label: "التحقق", icon: KeyRound, about: "اختبار للأعضاء الجدد قبل الدخول", key: "captcha" },
    { href: "/jail", label: "السجن", icon: Lock, about: "عزل المخالف برتبة خاصة", key: "jail" },
    { href: "/gifblock", label: "حظر GIF", icon: ImageOff, about: "منع الصور المتحركة حسب القواعد", key: "gifBlock" },
    { href: "/moderation", label: "سجل الإشراف", icon: ScrollText, about: "كل إجراءات المشرفين", key: "" },
  ] },
  { title: "المجتمع", items: [
    { href: "/welcome", label: "الترحيب والمغادرة", icon: DoorOpen, about: "الرسائل والصور والرتبة التلقائية", key: "welcome" },
    { href: "/applications", label: "التقديم", icon: ClipboardList, about: "أسئلة ومراجعة وقبول أو رفض", key: "applications" },
    { href: "/tickets", label: "التذاكر", icon: Ticket, about: "لوحة التذاكر والأقسام والإغلاق", key: "tickets" },
    { href: "/ticket-rating", label: "تقييم التذاكر", icon: Star, about: "رسالة التقييم وروم النتائج", key: "" },
    { href: "/suggestions", label: "الاقتراحات", icon: Lightbulb, about: "روم الاقتراحات والتصويت وصورتها", key: "suggestions" },
    { href: "/starboard", label: "لوحة النجوم", icon: Award, about: "إبراز الرسائل المميزة", key: "starboard" },
    { href: "/leveling", label: "المستويات", icon: TrendingUp, about: "الخبرة والمكافآت", key: "leveling" },
    { href: "/streak", label: "الستريك", icon: Flame, about: "مشاركة يومية بالصور والستيكرات", key: "" },
  ] },
  { title: "الترفيه", items: [
    { href: "/games", label: "الألعاب", icon: Gamepad2, about: "الألعاب وصلاحياتها وتصميمها", key: "games" },
    { href: "/counting", label: "العد", icon: Hash, about: "روم العد التسلسلي", key: "counting" },
    { href: "/movies", label: "الأفلام", icon: Film, about: "اقتراحات ومعلومات الأفلام", key: "movies" },
    { href: "/free-games", label: "الألعاب المجانية", icon: Gift, about: "العروض المؤقتة من المتاجر", key: "freeGames" },
    { href: "/socials", label: "إشعارات المنصات", icon: Radio, about: "Kick و YouTube", key: "" },
    { href: "/islamic", label: "المحتوى الإسلامي", icon: BookOpen, about: "الأذكار والمحتوى المجدول", key: "" },
    { href: "/downloader", label: "تحميل الفيديو", icon: Download, about: "تنزيل المقاطع من الروابط", key: "" },
  ] },
  { title: "الرتب والرومات", items: [
    { href: "/roles", label: "الرتب والألوان", icon: Palette, about: "لوحات الرتب وألوان الأعضاء", key: "" },
    { href: "/reaction-roles", label: "رتب التفاعل", icon: SmilePlus, about: "رتبة عند التفاعل على رسالة", key: "reactionRoles" },
    { href: "/voice", label: "الرومات الصوتية", icon: Mic, about: "الرومات المؤقتة والتواجد الدائم", key: "" },
    { href: "/member-counter", label: "عداد الأعضاء", icon: Gauge, about: "روم يعرض عدد الأعضاء", key: "memberCounter" },
  ] },
  { title: "الرسائل والأتمتة", items: [
    { href: "/autoresponse", label: "الردود التلقائية", icon: MessageSquare, about: "رد على كلمات محددة", key: "" },
    { href: "/schedules", label: "الرسائل المجدولة", icon: Clock, about: "إرسال بوقت محدد", key: "" },
  ] },
  { title: "النظام", items: [
    { href: "/logging", label: "إعداد اللوقات", icon: FileText, about: "روم لكل نوع من الأحداث", key: "logging" },
    { href: "/logs", label: "سجلات السيرفر", icon: List, about: "تصفح الأحداث المسجلة", key: "" },
    { href: "/audit", label: "تغييرات الداشبورد", icon: History, about: "من غير ماذا", key: "" },
    { href: "/access", label: "إدارة الوصول", icon: UserCog, about: "من يدخل لوحة التحكم", key: "" },
    { href: "/backup", label: "النسخ الاحتياطي", icon: Archive, about: "حفظ الإعدادات واسترجاعها", key: "" },
    { href: "/templates", label: "قوالب السيرفر", icon: LayoutTemplate, about: "بناء رومات ورتب من قالب", key: "" },
    { href: "/health", label: "صحة البوت", icon: HeartPulse, about: "فحص الصلاحيات والاتصال", key: "" },
    { href: "/advanced", label: "متقدم", icon: Settings, about: "إعدادات إضافية", key: "" },
  ] },
];
