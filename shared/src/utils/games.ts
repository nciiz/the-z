export const MINI_GAMES = [
  { id: "button", name: "زر" }, { id: "type", name: "اسرع" }, { id: "split", name: "فكك" }, { id: "merge", name: "ادمج" },
  { id: "flags", name: "اعلام" }, { id: "reverse", name: "اعكس" }, { id: "letter", name: "حرف" }, { id: "correct", name: "صحح" },
  { id: "sort", name: "ترتيب" }, { id: "colors", name: "الوان" }, { id: "reveal", name: "اكشف" }
] as const;

export interface IGamesConfig {
  enabled: boolean; channels: string[]; disabled: string[]; seconds: number; points: number;
  background: string; accent: string; words: string[];
}

export const DEFAULT_GAMES: IGamesConfig = {
  enabled: false, channels: [], disabled: [], seconds: 20, points: 1, background: "", accent: "#4263d6", words: []
};
