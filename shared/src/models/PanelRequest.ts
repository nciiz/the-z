import { Collection } from "../db/collection";

/** طلب من لوحة التحكم لينشر البوت لوحة في روم */
export interface IPanelRequest {
  _id?: string; guildId: string; type: "tickets" | "colors"; channelId: string;
  status: "pending" | "done" | "failed"; error?: string; createdAt: number;
}

export const PanelRequest = new Collection<IPanelRequest>("panel_requests", "guildId", () => ({ status: "pending" }));
