import { Collection } from "../db/collection";

export interface IApplication {
  _id?: string; guildId: string; code: string; userId: string; formId: string; formName: string;
  answers: { question: string; answer: string }[];
  status: "pending" | "accepted" | "rejected";
  reviewerId?: string; reason?: string; createdAt: number;
}

export const Application = new Collection<IApplication>("applications", "guildId", () => ({ status: "pending" }));
