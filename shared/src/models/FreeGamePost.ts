import { Collection } from "../db/collection";

/** رسائل الألعاب المجانية المرسلة، لتعليمها عند انتهاء العرض */
export interface IFreeGamePost {
  _id?: string; guildId: string; channelId: string; messageId: string; key: string;
  imageUrl: string | null; endsAt: string | null; missed: number;
}

export const FreeGamePost = new Collection<IFreeGamePost>("free_game_posts", "guildId", () => ({ missed: 0 }));
