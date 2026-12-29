"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Ticket,
  Mic,
  MessageSquare,
  Bot,
  Shield,
  User,
  Users,
  Zap,
  ShieldAlert,
  Lock,
  FileText,
  Settings,
  UserX,
  Database,
  ScrollText,
  BarChart3,
  History,
  Hash,
  ListOrdered,
  Smile,
  Star,
  Activity,
  CalendarClock,
  LayoutTemplate,
  BookOpen,
  Image,
  Lightbulb,
  KeyRound,
  Film,
  Gift,
  Download,
  Bell,
  Radio,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: any;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "نظرة عامة",
    items: [
      { href: "", label: "نظرة عامة", icon: LayoutDashboard },
      { href: "/stats", label: "لوحة الإحصائيات", icon: BarChart3 },
      { href: "/members", label: "إدارة الأعضاء", icon: Users },
      { href: "/notifications", label: "الإشعارات", icon: Bell }
    ]
  },
  {
    title: "التفاعل والمحتوى",
    items: [
      { href: "/welcome", label: "الترحيب والمغادرة", icon: MessageSquare },
      { href: "/autoresponse", label: "الردود التلقائية", icon: Bot },
      { href: "/schedules", label: "الرسائل المجدولة", icon: CalendarClock },
      { href: "/islamic", label: "الأذكار والمحتوى الإسلامي", icon: BookOpen },
      { href: "/suggestions", label: "الاقتراحات", icon: Lightbulb },
      { href: "/starboard", label: "الستار بورد", icon: Star },
      { href: "/movies", label: "الأفلام", icon: Film },
      { href: "/free-games", label: "الألعاب المجانية", icon: Gift },
      { href: "/downloader", label: "تحميل الفيديو", icon: Download },
      { href: "/leveling", label: "المستويات والخبرة", icon: Zap }
    ]
  },
  {
    title: "الرتب والرومات",
    items: [
      { href: "/roles", label: "الرولات والألوان", icon: User },
      { href: "/reaction-roles", label: "رولات الرياكشن", icon: Smile },
      { href: "/voice", label: "الرومات الصوتية", icon: Mic },
      { href: "/member-counter", label: "عداد الأعضاء", icon: Hash },
      { href: "/counting", label: "لعبة العد", icon: ListOrdered },
      { href: "/tickets", label: "نظام التذاكر", icon: Ticket }
    ]
  },
  {
    title: "الحماية والإشراف",
    items: [
      { href: "/automod", label: "الرقابة التلقائية", icon: Shield },
      { href: "/antinuke", label: "مكافحة الغزو", icon: ShieldAlert },
      { href: "/ticket-rating", label: "تقييم التذاكر", icon: Zap },
      { href: "/games", label: "الألعاب", icon: Zap },
      { href: "/socials", label: "إشعارات المنصات", icon: Zap },
      { href: "/streak", label: "الستريك", icon: Zap },
      { href: "/actions", label: "الإجراءات", icon: Zap },
      { href: "/jail", label: "نظام السجن", icon: UserX },
      { href: "/captcha", label: "نظام التحقق", icon: Lock },
      { href: "/gifblock", label: "حظر GIFs", icon: Image },
      { href: "/moderation", label: "سجل الإشراف", icon: ScrollText }
    ]
  },
  {
    title: "النظام",
    items: [
      { href: "/logging", label: "السجلات", icon: FileText },
      { href: "/logs", label: "سجلات السيرفر", icon: History },
      { href: "/audit", label: "تغييرات الداشبورد", icon: History },
      { href: "/backup", label: "النسخ الاحتياطي", icon: Database },
      { href: "/templates", label: "قوالب السيرفر", icon: LayoutTemplate },
      { href: "/commands", label: "إدارة الأوامر", icon: Settings },
      { href: "/advanced", label: "متقدم", icon: Settings },
      { href: "/bot-presence", label: "نشاط البوت", icon: Radio },
      { href: "/health", label: "صحة السيرفر", icon: Activity },
      { href: "/access", label: "إدارة الوصول", icon: KeyRound }
    ]
  }
];

export default function Sidebar({ guildId }: { guildId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/${guildId}`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const term = query.trim();
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.label.includes(term)) }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn-secondary mb-3 w-full lg:hidden">
        {open ? "إخفاء القائمة" : "القائمة"}
      </button>
      <nav className={`${open ? "block" : "hidden lg:block"} lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto`}>
        <input className="input mb-4" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث عن إعداد" aria-label="ابحث في القائمة" />
        {groups.length === 0 && <p className="px-3 text-sm text-[var(--text-muted)]">لا يوجد قسم بهذا الاسم</p>}
        {groups.map((group) => (
          <div key={group.title} className="mb-4">
            <p className="px-3 pb-1 text-xs text-[var(--text-muted)]">{group.title}</p>
            {group.items.map((item) => {
              const href = `${base}${item.href}`;
              const active = pathname === href;
              const Icon = item.icon;
              return (
                <Link key={item.href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${active
                    ? "bg-[var(--accent-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"}`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </>
  );
}
