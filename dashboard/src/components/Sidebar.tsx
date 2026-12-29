"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { FEATURE_GROUPS } from "@/lib/features";

export default function Sidebar({ guildId }: { guildId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/${guildId}`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const term = query.trim();
  const groups = [{ title: "", items: [{ href: "", label: "الرئيسية", icon: LayoutGrid }] }, ...FEATURE_GROUPS].map((g) => ({ ...g, items: g.items.filter((i) => i.label.includes(term)) }))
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
            {group.title && <p className="px-3 pb-1 text-xs text-[var(--text-muted)]">{group.title}</p>}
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
