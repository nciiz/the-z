"use server";

import { Ticket } from "@thez/shared";
import { ensureDb } from "@/lib/db";
import { requireGuildAdmin } from "@/lib/guildAccess";

export async function requestTicketClose(guildId: string, channelId: string) {
  const session: any = await requireGuildAdmin(guildId);
  await ensureDb();
  await Ticket.findOneAndUpdate({ guildId, channelId, status: "open" }, { $set: { closeRequestedBy: session.user.id } });
}
