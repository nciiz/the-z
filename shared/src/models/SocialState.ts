import { Collection } from "../db/collection";

/** آخر بث أو فيديو أُرسل لكل اشتراك */
export interface ISocialState { _id?: string; guildId: string; key: string; lastIds: string[] }

export const SocialState = new Collection<ISocialState>("social_states", "guildId", () => ({ lastIds: [] }));
