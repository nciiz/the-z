"use client";

import { useState } from "react";
import { Check, LoaderCircle, Save, X } from "lucide-react";

export default function SaveButton({ onSave }: { onSave: () => Promise<void> | void }) {
  const [isPending, setIsPending] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  const handleClick = async () => {
    setIsPending(true);
    try {
      await onSave();
      setStatus("success");
    } catch (err) {
      console.error("SaveButton: save failed", err);
      setStatus("error");
    } finally {
      setIsPending(false);
      setTimeout(() => setStatus("idle"), 2500);
    }
  };

  return (
    <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-4 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3">
      <button onClick={handleClick} disabled={isPending} className="btn-primary">
        {isPending ? <><LoaderCircle size={16} className="animate-spin" /> جاري الحفظ...</> : <><Save size={16} /> حفظ التغييرات</>}
      </button>
      {status === "success" && (
        <span className="flex items-center gap-1 text-sm font-medium text-[var(--accent-secondary)]"><Check size={16} /> تم الحفظ بنجاح</span>
      )}
      {status === "error" && (
        <span className="flex items-center gap-1 text-sm font-medium text-red-500"><X size={16} /> حدث خطأ أثناء الحفظ</span>
      )}
    </div>
  );
}
