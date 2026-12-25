"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button className="p-2 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-color)]">
        <div className="h-5 w-5" />
      </button>
    );
  }

  return (
    <button
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="p-2 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-color)] hover:border-[var(--accent-primary)] transition-colors"
      title={theme === "dark" ? "تبديل للوضع الفاتح" : "تبديل للوضع الداكن"}
    >
      {theme === "dark" ? (
        <Sun className="h-5 w-5 text-[var(--text-primary)]" />
      ) : (
        <Moon className="h-5 w-5 text-[var(--text-primary)]" />
      )}
    </button>
  );
}
