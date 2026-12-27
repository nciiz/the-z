import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ComponentType, GuildTextBasedChannel, Message, User } from "discord.js";
import { DEFAULT_GAMES, GameScore, IGameScore, IGamesConfig, IGuildConfig, MINI_GAMES } from "@thez/shared";
import { logError } from "../../utils/logger";
import { challengeCard, winnerCard } from "./cards";

const WORDS = ["مدرسة", "حديقة", "طائرة", "مكتبة", "برتقال", "سيارة", "مفتاح", "نافذة", "جزيرة", "صحراء", "مهندس", "حاسوب", "شلال", "قطار", "بركان", "عصفور", "مصباح", "سفينة"];
const COLORS: [string, string][] = [["احمر", "#e03131"], ["ازرق", "#1c64f2"], ["اخضر", "#2f9e44"], ["اصفر", "#f5d000"], ["برتقالي", "#f76707"], ["بنفسجي", "#7b2cbf"], ["وردي", "#f06595"], ["بني", "#8d5524"], ["اسود", "#000000"], ["ابيض", "#ffffff"]];
const FLAGS: [string, string][] = [["jo", "الاردن"], ["sa", "السعودية"], ["eg", "مصر"], ["ps", "فلسطين"], ["iq", "العراق"], ["sy", "سوريا"], ["lb", "لبنان"], ["ae", "الامارات"], ["kw", "الكويت"], ["qa", "قطر"], ["ma", "المغرب"], ["dz", "الجزائر"], ["tn", "تونس"], ["tr", "تركيا"], ["jp", "اليابان"], ["br", "البرازيل"], ["fr", "فرنسا"], ["de", "المانيا"], ["it", "ايطاليا"], ["ca", "كندا"]];
const LETTERS: [string, string][] = [["ح", "ج"], ["س", "ش"], ["ص", "ض"], ["ط", "ظ"], ["ر", "ز"], ["ع", "غ"], ["د", "ذ"]];

const active = new Set<string>();
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const shuffle = <T>(list: T[]) => list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

/** توحيد الحروف العربية حتى لا يخسر اللاعب بسبب همزة أو تاء مربوطة */
const normalize = (value: string) =>
  value.trim().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ");

interface Challenge { title: string; body: string; answer: string; swatch?: string; image?: string }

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
      return { title: "علم أي دولة", body: "", answer: name, image: `https://flagcdn.com/w640/${code}.png` };
    }
    case "reveal": return { title: "خمن الكلمة، الحروف تنكشف تدريجياً", body: [...word].map(() => "_").join(" "), answer: word };
    default: return { title: "اكتب الكلمة بأسرع وقت", body: word, answer: word };
  }
}

const file = (buffer: Buffer) => ({ files: [new AttachmentBuilder(buffer, { name: "game.png" })] });

async function award(channel: GuildTextBasedChannel, settings: IGamesConfig, user: User, startedAt: number) {
  const guildId = channel.guild.id;
  const old = await GameScore.findOne({ guildId, userId: user.id });
  const total = (old?.points ?? 0) + settings.points;
  await GameScore.findOneAndUpdate({ guildId, userId: user.id }, { $set: { points: total, wins: (old?.wins ?? 0) + 1 } }, { upsert: true });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  await channel.send({ content: `<@${user.id}>`, ...file(await winnerCard(settings, user.displayName, user.displayAvatarURL({ extension: "png", size: 256 }), seconds, total)), allowedMentions: { parse: [] } });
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
    filter: (m) => !m.author.bot && normalize(m.content) === normalize(c.answer),
    max: 1, time: settings.seconds * 1000
  });
  timers.forEach(clearTimeout);
  const winner = found.first();
  if (winner) await award(channel, settings, winner.author, startedAt);
  else await channel.send(`انتهى الوقت، الجواب: **${c.answer}**`);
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
  await award(channel, settings, press.user, startedAt);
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
  if (winner) await award(channel, settings, winner, startedAt);
  else await sent.edit({ content: "انتهى الوقت", components: [] });
}

/** اسم اللعبة في روم الألعاب يبدأ جولة، و"نقاط" تعرض الترتيب */
export async function handleGameMessage(message: Message, config: IGuildConfig): Promise<void> {
  const settings = { ...DEFAULT_GAMES, ...config.games };
  if (!settings.enabled || !message.guild || !settings.channels.includes(message.channelId)) return;
  const channel = message.channel as GuildTextBasedChannel;
  const word = normalize(message.content);

  if (word === "نقاط") {
    const top = ((await GameScore.find({ guildId: message.guild.id }).lean()) as IGameScore[]).sort((a, b) => b.points - a.points).slice(0, 10);
    await message.reply({ content: top.length ? top.map((s, i) => `${i + 1}. <@${s.userId}>: **${s.points}** نقطة`).join("\n") : "لا توجد نقاط بعد", allowedMentions: { parse: [] } });
    return;
  }
  const game = MINI_GAMES.find((g) => normalize(g.name) === word);
  if (!game || settings.disabled.includes(game.id) || active.has(channel.id)) return;
  active.add(channel.id);
  // لا ننتظر الجولة حتى لا تتوقف معالجة الرسالة
  const run = game.id === "button" ? playButton(channel, settings) : game.id === "sort" ? playSort(channel, settings) : playTyped(channel, settings, game.id);
  void run.catch((err) => logError("games", err)).finally(() => active.delete(channel.id));
}
