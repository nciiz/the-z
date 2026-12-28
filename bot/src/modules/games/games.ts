import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ComponentType, GuildTextBasedChannel, Message, User } from "discord.js";
import { DEFAULT_GAMES, GameScore, IGameScore, IGamesConfig, IGuildConfig, MINI_GAMES, SERVER_GAMES } from "@thez/shared";
import { playServerGame } from "./server";
import { logError } from "../../utils/logger";
import { challengeCard, menuCard, winnerCard } from "./cards";
import { THEMES } from "./themes";
import { generateLeaderboardCard } from "../leveling/rankCard";

const WORDS = ["مدرسة", "حديقة", "طائرة", "مكتبة", "برتقال", "سيارة", "مفتاح", "نافذة", "جزيرة", "صحراء", "مهندس", "حاسوب", "شلال", "قطار", "بركان", "عصفور", "مصباح", "سفينة"];
const COLORS: [string, string][] = [["احمر", "#e03131"], ["ازرق", "#1c64f2"], ["اخضر", "#2f9e44"], ["اصفر", "#f5d000"], ["برتقالي", "#f76707"], ["بنفسجي", "#7b2cbf"], ["وردي", "#f06595"], ["بني", "#8d5524"], ["اسود", "#000000"], ["ابيض", "#ffffff"]];
/** كل دول العالم، والأسماء العربية من قاعدة بيانات اللغات في Node */
const regionNames = new Intl.DisplayNames(["ar"], { type: "region" });
export const FLAGS: [string, string][] = "ad ae af ag al am ao ar at au az ba bb bd be bf bg bh bi bj bn bo br bs bt bw by bz ca cd cf cg ch ci cl cm cn co cr cu cv cy cz de dj dk dm do dz ec ee eg er es et fi fj fm fr ga gb gd ge gh gm gn gq gr gt gw gy hn hr ht hu id ie in iq ir is it jm jo jp ke kg kh ki km kn kp kr kw kz la lb lc li lk lr ls lt lu lv ly ma mc md me mg mh mk ml mm mn mr mt mu mv mw mx my mz na ne ng ni nl no np nr nz om pa pe pg ph pk pl ps pt pw py qa ro rs ru rw sa sb sc sd se sg si sk sl sm sn so sr ss st sv sy sz td tg th tj tl tm tn to tr tt tv tz ua ug us uy uz va vc ve vn vu ws ye za zm zw".split(" ").map((code) => [code, regionNames.of(code.toUpperCase())!]);
const ALIASES: Record<string, string[]> = {
  us: ["امريكا"], gb: ["بريطانيا", "انجلترا"], ae: ["الامارات"], ps: ["فلسطين"], mm: ["بورما", "ميانمار"],
  ci: ["ساحل العاج"], cd: ["الكونغو الديمقراطيه"], cg: ["الكونغو"], sz: ["سوازيلاند"], nl: ["هولندا"]
};

/** يقبل الاسم مع "ال" أو بدونها ومع الأسماء الشائعة */
export function sameCountry(input: string, code: string, name: string): boolean {
  const bare = (v: string) => normalize(v).replace(/^ال/, "");
  return [name, ...(ALIASES[code] ?? [])].some((n) => bare(n) === bare(input));
}

const LETTERS: [string, string][] = [["ح", "ج"], ["س", "ش"], ["ص", "ض"], ["ط", "ظ"], ["ر", "ز"], ["ع", "غ"], ["د", "ذ"]];

const active = new Set<string>();
const cooldowns = new Map<string, number>();
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const shuffle = <T>(list: T[]) => list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

/** توحيد الحروف العربية حتى لا يخسر اللاعب بسبب همزة أو تاء مربوطة */
export const normalize = (value: string) =>
  value.trim().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ");

interface Challenge { code?: string; title: string; body: string; answer: string; swatch?: string; image?: string }

function typedChallenge(id: string, words: string[]): Challenge {
  const word = pick(words);
  switch (id) {
    case "split": return { title: "فكك الكلمة: اكتب الحروف وبينها مسافة", body: word, answer: [...word].join(" ") };
    case "merge": return { title: "ادمج الحروف", body: [...word].join(" "), answer: word };
    case "reverse": return { title: "اكتب الكلمة بالعكس", body: word, answer: [...word].reverse().join("") };
    case "correct": {
      const chars = [...word];
      const at = Math.floor(Math.random() * chars.length);
      chars[at] = pick([..."بتثجخدرزسشفقكلمن"].filter((c) => c !== chars[at]));
      return { title: "صحح الكلمة، فيها حرف غلط", body: chars.join(""), answer: word };
    }
    case "letter": {
      const [common, odd] = pick(LETTERS);
      const row = Array(11).fill(common);
      row[Math.floor(Math.random() * row.length)] = odd;
      return { title: "اكتب الحرف المختلف", body: row.join(" "), answer: odd };
    }
    case "colors": {
      const [name, hex] = pick(COLORS);
      return { title: "ما اسم هذا اللون", body: "", answer: name, swatch: hex };
    }
    case "flags": {
      const [code, name] = pick(FLAGS);
      return { title: "علم أي دولة", body: "", code, answer: name, image: `https://flagcdn.com/w640/${code}.png` };
    }
    case "reveal": return { title: "خمن الكلمة، الحروف تنكشف تدريجياً", body: [...word].map(() => "_").join(" "), answer: word };
    default: return { title: "اكتب الكلمة بأسرع وقت", body: word, answer: word };
  }
}

const file = (buffer: Buffer) => ({ files: [new AttachmentBuilder(buffer, { name: "game.png" })] });

/** رسالة واحدة لكل لعبة: تتعدل مكانها، أو تُستبدل إن دفنتها رسائل اللاعبين */
async function finish(game: Message, replace: boolean, payload: { content: string; files?: AttachmentBuilder[] }) {
  if (!replace) return void (await game.edit({ ...payload, components: [], ...(payload.files ? { attachments: [] } : {}), allowedMentions: { parse: [] } }));
  await game.delete().catch(() => null);
  await (game.channel as GuildTextBasedChannel).send({ ...payload, allowedMentions: { parse: [] } });
}

export async function award(game: Message, replace: boolean, settings: IGamesConfig, user: User, startedAt: number) {
  const guildId = game.guild!.id;
  const old = await GameScore.findOne({ guildId, userId: user.id });
  const total = (old?.points ?? 0) + settings.points;
  await GameScore.findOneAndUpdate({ guildId, userId: user.id }, { $set: { points: total, wins: (old?.wins ?? 0) + 1 } }, { upsert: true });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  const card = await winnerCard(settings, user.displayName, user.displayAvatarURL({ extension: "png", size: 256 }), seconds, total);
  await finish(game, replace, { content: `<@${user.id}>`, ...file(card) });
}

async function playTyped(channel: GuildTextBasedChannel, settings: IGamesConfig, id: string) {
  const c = typedChallenge(id, settings.words.length >= 5 ? settings.words : WORDS);
  const sent = await channel.send(file(await challengeCard(settings, c.title, c.body, c)));
  const startedAt = Date.now();
  const timers: NodeJS.Timeout[] = [];
  if (id === "reveal") {
    const chars = [...c.answer];
    const order = shuffle(chars.map((_, i) => i)).slice(0, chars.length - 1);
    const shown = new Set<number>();
    order.forEach((index, step) => timers.push(setTimeout(async () => {
      shown.add(index);
      const body = chars.map((ch, i) => (shown.has(i) ? ch : "_")).join(" ");
      await sent.edit({ ...file(await challengeCard(settings, c.title, body)), attachments: [] }).catch(() => null);
    }, ((step + 1) * settings.seconds * 1000) / (order.length + 1))));
  }
  const found = await channel.awaitMessages({
    filter: (m) => !m.author.bot && (c.code ? sameCountry(m.content, c.code, c.answer) : normalize(m.content) === normalize(c.answer)),
    max: 1, time: settings.seconds * 1000
  });
  timers.forEach(clearTimeout);
  const winner = found.first();
  if (winner) await award(sent, true, settings, winner.author, startedAt);
  else await finish(sent, true, { content: `انتهى الوقت، الجواب: **${c.answer}**` });
}

/** زر: أول ضغطة بعد تحوله للأخضر */
async function playButton(channel: GuildTextBasedChannel, settings: IGamesConfig) {
  const row = (ready: boolean) => new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("game_press").setLabel(ready ? "اضغط الآن" : "استنى").setStyle(ready ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!ready));
  const sent = await channel.send({ ...file(await challengeCard(settings, "أول من يضغط يفوز", "استعد")), components: [row(false)] });
  await new Promise((r) => setTimeout(r, 2000 + Math.random() * 4000));
  await sent.edit({ components: [row(true)] });
  const startedAt = Date.now();
  const press = await sent.awaitMessageComponent({ componentType: ComponentType.Button, time: 10_000 }).catch(() => null);
  if (!press) return void (await sent.edit({ components: [] }));
  await press.update({ components: [] });
  await award(sent, false, settings, press.user, startedAt);
}

/** ترتيب: كل لاعب يضغط الأرقام تصاعدياً، وأول من يكمل يفوز */
async function playSort(channel: GuildTextBasedChannel, settings: IGamesConfig) {
  const numbers = shuffle(Array.from({ length: 90 }, (_, i) => i + 10)).slice(0, 5);
  const order = [...numbers].sort((a, b) => a - b);
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(numbers.map((n) =>
    new ButtonBuilder().setCustomId(`game_sort_${n}`).setLabel(String(n)).setStyle(ButtonStyle.Secondary)));
  const sent = await channel.send({ ...file(await challengeCard(settings, "اضغط الأرقام من الأصغر للأكبر", "ترتيب")), components: [row] });
  const startedAt = Date.now();
  const progress = new Map<string, number>();
  const collector = sent.createMessageComponentCollector({ componentType: ComponentType.Button, time: settings.seconds * 1000 });
  const winner = await new Promise<User | null>((resolve) => {
    collector.on("collect", async (press) => {
      const step = progress.get(press.user.id) ?? 0;
      const right = Number(press.customId.split("_")[2]) === order[step];
      const next = right ? step + 1 : 0;
      progress.set(press.user.id, next);
      if (next === order.length) {
        await press.update({ components: [] }).catch(() => null);
        resolve(press.user);
        collector.stop();
        return;
      }
      await press.reply({ content: right ? `صح، تقدمك ${next} من ${order.length}` : "غلط، ابدأ من أصغر رقم", ephemeral: true }).catch(() => null);
    });
    collector.on("end", () => resolve(null));
  });
  if (winner) await award(sent, false, settings, winner, startedAt);
  else await sent.edit({ content: "انتهى الوقت", components: [] });
}

/** اسم اللعبة في روم الألعاب يبدأ جولة، و"نقاط" تعرض الترتيب */
export async function handleGameMessage(message: Message, config: IGuildConfig): Promise<void> {
  const settings = { ...DEFAULT_GAMES, ...config.games };
  if (!settings.enabled || !message.guild || !settings.channels.includes(message.channelId)) return;
  const channel = message.channel as GuildTextBasedChannel;
  const prefix = settings.prefix || "!";
  if (!message.content.startsWith(prefix)) return;
  const word = normalize(message.content.slice(prefix.length).replace(/<@!?\d+>/g, ""));

  const guild = message.guild;
  if (word === "نقاط" || word.toLowerCase() === "leadergame") {
    const top = ((await GameScore.find({ guildId: guild.id }).lean()) as IGameScore[]).sort((x, y) => y.points - x.points).slice(0, 10);
    if (!top.length) return void (await message.reply("لا توجد نقاط بعد"));
    const entries = await Promise.all(top.map(async (score, i) => {
      const member = await guild.members.fetch(score.userId).catch(() => null);
      return {
        rank: i + 1, level: 0, totalXp: 0,
        username: member?.displayName ?? score.userId,
        avatarUrl: member?.displayAvatarURL({ extension: "png", size: 128 }) ?? null,
        detail: `${score.wins} فوز`, value: `${score.points} نقطة`
      };
    }));
    await message.reply(file(await generateLeaderboardCard(entries, guild.name, "متصدرو الألعاب")));
    return;
  }
  if (word === "العاب") {
    const enabled = (list: readonly { id: string; name: string; about: string }[]) => list.filter((g) => !settings.disabled.includes(g.id));
    const sections = [{ title: "ألعاب السيرفر", games: enabled(SERVER_GAMES) }, { title: "الألعاب المصغرة", games: enabled(MINI_GAMES) }].filter((s) => s.games.length);
    await message.reply(file(await menuCard(settings, sections)));
    return;
  }
  const game = [...MINI_GAMES, ...SERVER_GAMES].find((g) => normalize(g.name) === word);
  if (!game || settings.disabled.includes(game.id) || active.has(channel.id)) return;
  const rule = settings.rules?.[game.id];
  const member = message.member ?? (await guild.members.fetch(message.author.id).catch(() => null));
  if (!member) return;
  const deny = async (reason: string) => {
    const reply = await message.reply(reason).catch(() => null);
    if (reply) setTimeout(() => void reply.delete().catch(() => null), 5000);
  };
  // مدير السيرفر يتجاوز القيود
  if (!member.permissions.has("ManageGuild")) {
    const hasRole = (roles?: string[]) => !roles?.length || roles.some((id) => member.roles.cache.has(id));
    const allowedUser = !!rule?.users.includes(member.id);
    const ruleLimited = !!(rule?.roles.length || rule?.users.length);
    const ruleRole = !!rule?.roles.some((id) => member.roles.cache.has(id));
    // القيد الخاص باللعبة يحل محل الرتب العامة
    if (ruleLimited ? !(allowedUser || ruleRole) : !hasRole(settings.roles)) return; // بدون صلاحية: يتجاهل البوت الرسالة بصمت
    if (rule?.channels.length && !rule.channels.includes(channel.id)) return;
    const key = `${guild.id}:${game.id}`;
    const left = Math.ceil(((cooldowns.get(key) ?? 0) - Date.now()) / 1000);
    if (left > 0) return void (await deny(`انتظر ${left} ثانية قبل تشغيلها من جديد`));
  }
  if (active.has(channel.id)) return;
  if (rule?.cooldown) cooldowns.set(`${guild.id}:${game.id}`, Date.now() + rule.cooldown * 1000);
  // هوية اللعبة، ويمكن تغيير لونها وخلفيتها من لوحة التحكم
  const own: IGamesConfig & { theme: string } = {
    ...settings, theme: game.id,
    accent: rule?.color || THEMES[game.id]?.color || settings.accent,
    background: rule?.background || settings.background, points: rule?.points || settings.points, seconds: rule?.seconds || settings.seconds };
  active.add(channel.id);
  // لا ننتظر الجولة حتى لا تتوقف معالجة الرسالة
  const words = settings.words.length >= 5 ? settings.words : WORDS;
  const invited = message.mentions.users.filter((u) => !u.bot && u.id !== message.author.id).first();
  const run = SERVER_GAMES.some((s) => s.id === game.id)
    ? playServerGame(game.id, { channel, settings: own, host: message.author, invited }, { words, flags: FLAGS, same: sameCountry })
    : game.id === "button" ? playButton(channel, own) : game.id === "sort" ? playSort(channel, own) : playTyped(channel, own, game.id);
  void run.catch((err) => logError("games", err)).finally(() => active.delete(channel.id));
}
