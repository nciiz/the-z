import { Collection } from "../db/collection";

export interface IStreakUser {
  _id?: string;
  guildId: string;
  userId: string;
  count: number;
  best: number;
  shieldsUsed: number;
  lastDay: string;
  lastAt: number;
  reminded: boolean;
}

export const StreakUser = new Collection<IStreakUser>("streak_users", "guildId", () => ({
  count: 0, best: 0, shieldsUsed: 0, lastDay: "", lastAt: 0, reminded: false
}));
