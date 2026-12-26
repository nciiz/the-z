"use client";

import { useState, useTransition } from "react";
import { requestTicketClose } from "./close";

export default function CloseButton({ guildId, channelId, requested }: { guildId: string; channelId: string; requested: boolean }) {
  const [sent, setSent] = useState(requested);
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-secondary" disabled={sent || pending}
      onClick={() => start(async () => { await requestTicketClose(guildId, channelId); setSent(true); })}>
      {sent ? "بانتظار البوت" : "إغلاق"}
    </button>
  );
}
