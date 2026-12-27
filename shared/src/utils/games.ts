export const MINI_GAMES = [
  { id: "button", name: "زر", about: "أول من يضغط بعد تغير اللون" }, { id: "type", name: "اسرع", about: "اكتب الكلمة قبل الكل" }, { id: "split", name: "فكك", about: "فرق حروف الكلمة" }, { id: "merge", name: "ادمج", about: "ركب الكلمة من حروفها" },
  { id: "flags", name: "اعلام", about: "اعرف العلم من كل دول العالم" }, { id: "reverse", name: "اعكس", about: "اكتب الكلمة بالمقلوب" }, { id: "letter", name: "حرف", about: "اكتشف الحرف المختلف" }, { id: "correct", name: "صحح", about: "صلح الحرف الغلط" },
  { id: "sort", name: "ترتيب", about: "رتب الأرقام تصاعدياً" }, { id: "colors", name: "الوان", about: "سم اللون" }, { id: "reveal", name: "اكشف", about: "خمن قبل أن تنكشف الحروف" }
] as const;

export const SERVER_GAMES = [
  { id: "roulette", name: "روليت", about: "من تختاره العجلة يقصي لاعباً (3 فأكثر)" }, { id: "xo", name: "اكس", about: "XO بين لاعبين" },
  { id: "mafia", name: "مافيا", about: "ليل وتصويت (4 فأكثر)" }, { id: "chairs", name: "كراسي", about: "الكراسي أقل من اللاعبين (3 فأكثر)" },
  { id: "rps", name: "حجرة", about: "حجرة ورقة مقص" }, { id: "dice", name: "نرد", about: "أعلى رمية تفوز" },
  { id: "wheel", name: "عجلة", about: "عجلة الموت تقصي حتى يبقى واحد" }, { id: "hide", name: "اختباء", about: "اختر مخبأً قبل التفتيش" },
  { id: "country", name: "خمن الدولة", about: "علم يتضح تدريجياً" }, { id: "word", name: "خمن الكلمة", about: "خمن الحروف قبل نفاد المحاولات" }
] as const;

/** قيود خاصة بلعبة: القائمة الفارغة تعني بدون قيد، والصفر يعني القيمة العامة */
export interface IGameRule { roles: string[]; users: string[]; channels: string[]; cooldown: number; points: number; seconds: number; color?: string; background?: string }

export interface IGamesConfig {
  roles?: string[]; rules?: Record<string, IGameRule>;
  prefix?: string; lobbySeconds?: number; enabled: boolean; channels: string[]; disabled: string[]; seconds: number; points: number;
  background: string; accent: string; words: string[];
}

export const DEFAULT_GAMES: IGamesConfig = {
  prefix: "!", lobbySeconds: 30, enabled: false, channels: [], disabled: [], seconds: 20, points: 1, background: "", accent: "#4263d6", words: []
};
