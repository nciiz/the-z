"use client";

import { useState, useTransition } from "react";
import { toggleFeature } from "./toggle";

export default function FeatureSwitch({ guildId, name, label, initial }: { guildId: string; name: string; label: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <span className="flex items-center gap-2">
      {failed && <span className="text-xs text-red-500">تعذر الحفظ</span>}
      <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={pending} className="tgl" data-on={on}
        onClick={() => start(async () => { const ok = await toggleFeature(guildId, name, !on).catch(() => false); if (ok) setOn(!on); setFailed(!ok); })}>
        <span />
      </button>
    </span>
  );
}
