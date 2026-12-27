export const MINI_GAMES = [
  { id: "button", name: "زر", about: "أول من يضغط بعد تغير اللون" }, { id: "type", name: "اسرع", about: "اكتب الكلمة قبل الكل" }, { id: "split", name: "فكك", about: "فرق حروف الكلمة" }, { id: "merge", name: "ادمج", about: "ركب الكلمة من حروفها" },
  { id: "flags", name: "اعلام", about: "اعرف العلم من كل دول العالم" }, { id: "reverse", name: "اعكس", about: "اكتب الكلمة بالمقلوب" }, { id: "letter", name: "حرف", about: "اكتشف الحرف المختلف" }, { id: "correct", name: "صحح", about: "صلح الحرف الغلط" },
  { id: "sort", name: "ترتيب", about: "رتب الأرقام تصاعدياً" }, { id: "colors", name: "الوان", about: "سم اللون" }, { id: "reveal", name: "اكشف", about: "خمن قبل أن تنكشف الحروف" }
] as const;

export interface IGamesConfig {
  prefix?: string; lobbySeconds?: number; enabled: boolean; channels: string[]; disabled: string[]; seconds: number; points: number;
  background: string; accent: string; words: string[];
}

export const DEFAULT_GAMES: IGamesConfig = {
  prefix: "!", lobbySeconds: 30, enabled: false, channels: [], disabled: [], seconds: 20, points: 1, background: "", accent: "#4263d6", words: []
};
