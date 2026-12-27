import { Collection } from "../db/collection";

export interface IGameScore { _id?: string; guildId: string; userId: string; points: number; wins: number }

export const GameScore = new Collection<IGameScore>("game_scores", "guildId", () => ({ points: 0, wins: 0 }));
