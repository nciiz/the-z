import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ComponentType, GuildTextBasedChannel, Message, User } from "discord.js";
import { GameScore, IGamesConfig } from "@thez/shared";
import { playersCard, pixelFlag } from "./scene";
import { spinWheel } from "./wheel";

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const image = (buffer: Buffer) => ({ files: [new AttachmentBuilder(buffer, { name: "game.png" })], attachments: [] });
const button = (id: string, label: string, style = ButtonStyle.Secondary, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label.slice(0, 80)).setStyle(style).setDisabled(disabled);
const grid = (buttons: ButtonBuilder[], size = 5) => {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < buttons.length; i += size) rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(buttons.slice(i, i + size)));
  return rows;
};
const quiet = (content: string) => ({ content, ephemeral: true });

interface Ctx { channel: GuildTextBasedChannel; settings: IGamesConfig; host: User; invited?: User; board?: Message }

/** كل مراحل اللعبة على رسالة واحدة */
async function show(ctx: Ctx, options: string | { content?: string; files?: AttachmentBuilder[]; attachments?: never[]; components?: ActionRowBuilder<ButtonBuilder>[] }): Promise<Message> {
  const next = typeof options === "string" ? { content: options } : options;
  const payload = { content: "", components: [], ...next, allowedMentions: { parse: [] as never[] } };
  ctx.board = ctx.board ? await ctx.board.edit(payload) : await ctx.channel.send(payload);
  return ctx.board;
}

/** مهلة حتى يقرأ اللاعبون النتيجة قبل أن تتغير الرسالة */
async function announce(ctx: Ctx, content: string) {
  await show(ctx, content);
  await wait(3500);
}

async function reward(ctx: Ctx, winners: User[]) {
  const guildId = ctx.channel.guild.id;
  for (const user of winners) {
    const old = await GameScore.findOne({ guildId, userId: user.id });
    await GameScore.findOneAndUpdate({ guildId, userId: user.id }, { $set: { points: (old?.points ?? 0) + ctx.settings.points, wins: (old?.wins ?? 0) + 1 } }, { upsert: true });
  }
  await show(ctx, {
    content: winners.length ? `الفائز: ${winners.map((u) => `<@${u.id}>`).join(" ")}` : "انتهت اللعبة بدون فائز",
    ...(winners.length ? image(await playersCard(ctx.settings, "الفائز", winners)) : {})
  });
}

/** لوبي موحد: انضمام وانسحاب وصورة تتحدث */
async function lobby(ctx: Ctx, title: string, min: number, max: number): Promise<User[] | null> {
  const players = new Map<string, User>([[ctx.host.id, ctx.host]]);
  const seconds = ctx.settings.lobbySeconds ?? 30;
  const card = () => playersCard(ctx.settings, `${title} (${players.size}/${max})`, [...players.values()]);
  const sent = await show(ctx, {
    content: ctx.invited ? `<@${ctx.invited.id}> عندك تحدي` : `تبدأ <t:${Math.floor(Date.now() / 1000) + seconds}:R>`,
    ...image(await card()), components: grid([button("join", "انضمام", ButtonStyle.Success), button("leave", "انسحاب")])
  });
  await new Promise<void>((resolve) => {
    const collector = sent.createMessageComponentCollector({ componentType: ComponentType.Button, time: seconds * 1000 });
    collector.on("collect", async (press) => {
      try {
        const id = press.user.id;
        if (press.customId === "leave") {
          if (!players.delete(id)) return void (await press.reply(quiet("أنت مو منضم")));
        } else {
          if (players.has(id)) return void (await press.reply(quiet("أنت منضم")));
          if (players.size >= max || (ctx.invited && id !== ctx.invited.id)) return void (await press.reply(quiet("ما في مكان إلك بهاي الجولة")));
          players.set(id, press.user);
        }
        await press.deferUpdate();
        await sent.edit(image(await card()));
        if (max === 2 && players.size === 2) collector.stop();
      } catch { /* ضغطة منتهية */ }
    });
    collector.on("end", () => resolve());
  });
  await sent.edit({ components: [] });
  if (players.size >= min) return [...players.values()];
  await show(ctx, `العدد غير كافٍ، المطلوب ${min} على الأقل`);
  return null;
}

/** ينتظر ضغطة من لاعب محدد */
async function choose(message: Message, userId: string, seconds: number): Promise<ButtonInteraction | null> {
  return message.awaitMessageComponent({
    componentType: ComponentType.Button, time: seconds * 1000,
    filter: (i) => {
      if (i.user.id === userId) return true;
      void i.reply(quiet("مو دورك")).catch(() => null);
      return false;
    }
  }).catch(() => null);
}

/** يجمع اختياراً سرياً أو علنياً من كل لاعب حي */
async function gather(message: Message, voters: string[], seconds: number, reply: (value: string) => string) {
  const picks = new Map<string, string>();
  await new Promise<void>((resolve) => {
    const collector = message.createMessageComponentCollector({ componentType: ComponentType.Button, time: seconds * 1000 });
    collector.on("collect", async (press) => {
      if (!voters.includes(press.user.id)) return void (await press.reply(quiet("أنت خارج الجولة")).catch(() => null));
      picks.set(press.user.id, press.customId);
      await press.reply(quiet(reply(press.customId))).catch(() => null);
      if (picks.size === voters.length) collector.stop();
    });
    collector.on("end", () => resolve());
  });
  await message.edit({ components: [] }).catch(() => null);
  return picks;
}

/** روليت (الفائز بالعجلة يقصي) وعجلة الموت (العجلة تقصي) */
async function wheel(ctx: Ctx, players: User[], chooses: boolean) {
  const out = new Set<string>();
  const alive = () => players.filter((p) => !out.has(p.id));
  while (alive().length > 1) {
    const spinning = alive();
    const chosen = pick(spinning);
    const loading = await show(ctx, "العجلة تتجهز");
    const spin = await spinWheel(ctx.settings, chooses ? "روليت" : "عجلة الموت", spinning.map((p) => p.displayName), spinning.indexOf(chosen));
    const sent = await loading.edit({ content: "العجلة تلف", attachments: [], files: [new AttachmentBuilder(spin.buffer, { name: "wheel.gif" })] });
    await wait(spin.duration + 1200);
    await sent.edit({ content: `وقفت العجلة على <@${chosen.id}>` });
    let victim = chosen;
    if (chooses && alive().length > 2) {
      const others = alive().filter((p) => p.id !== chosen.id);
      await sent.edit({ content: `<@${chosen.id}> اختر من تقصي`, components: grid(others.map((p) => button(p.id, p.displayName, ButtonStyle.Danger))) });
      const press = await choose(sent, chosen.id, ctx.settings.seconds);
      await press?.deferUpdate().catch(() => null);
      victim = others.find((p) => p.id === press?.customId) ?? pick(others);
    }
    out.add(victim.id);
    await sent.edit({ content: `خرج <@${victim.id}>`, components: [], ...image(await playersCard(ctx.settings, "المتبقون", players, out)) });
    await wait(2000);
  }
  await reward(ctx, alive());
}

async function chairs(ctx: Ctx, players: User[]) {
  const out = new Set<string>();
  let alive = [...players];
  while (alive.length > 1) {
    const sent = await show(ctx, { content: "الموسيقى شغالة، استعدوا", ...image(await playersCard(ctx.settings, "كراسي", players, out)) });
    await wait(2500 + Math.random() * 4000);
    const seats = alive.length - 1;
    await sent.edit({ content: "اجلس الآن", components: grid(Array.from({ length: seats }, (_, i) => button(`c${i}`, `كرسي ${i + 1}`, ButtonStyle.Primary))) });
    const taken = new Map<string, string>();
    await new Promise<void>((resolve) => {
      const collector = sent.createMessageComponentCollector({ componentType: ComponentType.Button, time: 8000 });
      collector.on("collect", async (press) => {
        const id = press.user.id;
        if (!alive.some((p) => p.id === id) || [...taken.values()].includes(id) || taken.has(press.customId)) {
          return void (await press.reply(quiet("ما بتقدر تجلس هون")).catch(() => null));
        }
        taken.set(press.customId, id);
        await press.reply(quiet("جلست")).catch(() => null);
        if (taken.size === seats) collector.stop();
      });
      collector.on("end", () => resolve());
    });
    const sitting = new Set(taken.values());
    if (!sitting.size) { await sent.edit({ content: "ما حدا جلس", components: [] }); break; }
    alive.filter((p) => !sitting.has(p.id)).forEach((p) => out.add(p.id));
    alive = alive.filter((p) => sitting.has(p.id));
    await sent.edit({ content: "انتهت الجولة", components: [], ...image(await playersCard(ctx.settings, "المتبقون", players, out)) });
  }
  await reward(ctx, alive.length === 1 ? alive : []);
}

async function hide(ctx: Ctx, players: User[]) {
  const PLACES = ["الخزانة", "تحت السرير", "المطبخ", "الحديقة", "السطح", "المخزن", "خلف الستارة", "الكراج", "المكتبة", "الحمام"];
  const out = new Set<string>();
  let alive = [...players];
  for (let round = 0; alive.length > 1 && round < 15; round++) {
    const sent = await show(ctx, {
      content: `اختبئوا، معكم ${ctx.settings.seconds} ثانية`, ...image(await playersCard(ctx.settings, "لعبة الاختباء", players, out)),
      components: grid(PLACES.map((name, i) => button(`h${i}`, name)))
    });
    const picks = await gather(sent, alive.map((p) => p.id), ctx.settings.seconds, (v) => `اختبأت في: ${PLACES[Number(v.slice(1))]}`);
    // يفتش مكانين، ومن لم يختبئ يُكشف
    const searched = [...Array(PLACES.length).keys()].sort(() => Math.random() - 0.5).slice(0, 3).map((i) => `h${i}`);
    const found = alive.filter((p) => !picks.has(p.id) || searched.includes(picks.get(p.id)!));
    if (found.length === alive.length) { await announce(ctx, "انكشف الجميع، تُعاد الجولة"); continue; }
    found.forEach((p) => out.add(p.id));
    alive = alive.filter((p) => !out.has(p.id));
    await announce(ctx, `تم تفتيش: ${searched.map((v) => PLACES[Number(v.slice(1))]).join("، ")}\n${found.length ? `انكشف: ${found.map((p) => `<@${p.id}>`).join(" ")}` : "ما انكشف حدا"}`);
  }
  await reward(ctx, alive.length === 1 ? alive : []);
}

async function xo(ctx: Ctx, [a, b]: User[]) {
  const board: string[] = Array(9).fill("");
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const view = (over = false) => grid(board.map((v, i) => button(`x${i}`, v || "-", v === "X" ? ButtonStyle.Primary : v === "O" ? ButtonStyle.Danger : ButtonStyle.Secondary, over || !!v)), 3);
  const sent = await show(ctx, { content: "XO", ...image(await playersCard(ctx.settings, "XO", [a, b], undefined, a.id)), components: view() });
  for (let turn = 0; turn < 9; turn++) {
    const player = turn % 2 ? b : a;
    const mark = turn % 2 ? "O" : "X";
    await sent.edit({ content: `دور <@${player.id}> (${mark})`, ...image(await playersCard(ctx.settings, "XO", [a, b], undefined, player.id)), components: view() });
    const press = await choose(sent, player.id, ctx.settings.seconds);
    if (!press) { await sent.edit({ content: "انتهى الوقت", components: view(true) }); return reward(ctx, [turn % 2 ? a : b]); }
    await press.deferUpdate();
    board[Number(press.customId.slice(1))] = mark;
    if (lines.some((line) => line.every((i) => board[i] === mark))) { await sent.edit({ components: view(true) }); return reward(ctx, [player]); }
  }
  await sent.edit({ content: "تعادل", components: view(true) });
}

async function rps(ctx: Ctx, [a, b]: User[]) {
  const NAMES: Record<string, string> = { rock: "حجرة", paper: "ورقة", scissors: "مقص" };
  const beats: Record<string, string> = { rock: "scissors", paper: "rock", scissors: "paper" };
  for (let round = 0; round < 3; round++) {
    const sent = await show(ctx, { content: "اختاروا بالسر", ...image(await playersCard(ctx.settings, "حجرة ورقة مقص", [a, b])), components: grid(Object.entries(NAMES).map(([id, label]) => button(id, label))) });
    const picks = await gather(sent, [a.id, b.id], ctx.settings.seconds, (v) => `اخترت ${NAMES[v]}`);
    const x = picks.get(a.id), y = picks.get(b.id);
    if (!x || !y) return reward(ctx, x ? [a] : y ? [b] : []);
    await announce(ctx, `<@${a.id}>: ${NAMES[x]} | <@${b.id}>: ${NAMES[y]}`);
    if (x !== y) return reward(ctx, [beats[x] === y ? a : b]);
  }
  await show(ctx, "تعادل");
}

async function dice(ctx: Ctx, players: User[]) {
  const rolls = new Map<string, number>();
  const sent = await show(ctx, { content: "كل لاعب يرمي النرد", ...image(await playersCard(ctx.settings, "نرد", players)), components: grid([button("roll", "ارمِ النرد", ButtonStyle.Primary)]) });
  const picks = await gather(sent, players.map((p) => p.id), ctx.settings.seconds, () => "تم رمي النرد");
  for (const id of picks.keys()) rolls.set(id, 2 + Math.floor(Math.random() * 6) + Math.floor(Math.random() * 6));
  if (!rolls.size) return reward(ctx, []);
  const best = Math.max(...rolls.values());
  await announce(ctx, players.filter((p) => rolls.has(p.id)).map((p) => `<@${p.id}>: **${rolls.get(p.id)}**`).join("\n"));
  await reward(ctx, players.filter((p) => rolls.get(p.id) === best));
}

async function mafia(ctx: Ctx, players: User[]) {
  const shuffled = [...players].sort(() => Math.random() - 0.5);
  const roles = new Map<string, "مافيا" | "طبيب" | "مواطن">(shuffled.map((p, i) => [p.id, i < Math.max(1, Math.floor(players.length / 4)) ? "مافيا" : "مواطن"]));
  roles.set(shuffled[shuffled.length - 1].id, "طبيب");
  const out = new Set<string>();
  const alive = () => players.filter((p) => !out.has(p.id));
  const bad = () => alive().filter((p) => roles.get(p.id) === "مافيا");
  const targets = () => grid(alive().map((p) => button(p.id, p.displayName)));

  for (let round = 1; round <= 15 && bad().length > 0 && bad().length < alive().length - bad().length; round++) {
    const night = await show(ctx, {
      content: `الليلة ${round}: اضغط لتعرف دورك وتنفذ فعلك`, ...image(await playersCard(ctx.settings, "المدينة نائمة", players, out)),
      components: grid([button("act", "دوري", ButtonStyle.Primary)])
    });
    let kill: string | undefined, save: string | undefined;
    const acted = new Set<string>();
    const collector = night.createMessageComponentCollector({ componentType: ComponentType.Button, time: (ctx.settings.seconds + 10) * 1000 });
    collector.on("collect", async (press) => {
      try {
        const id = press.user.id;
        const role = roles.get(id);
        if (!role || out.has(id)) return void (await press.reply(quiet("أنت خارج اللعبة")));
        if (role === "مواطن") return void (await press.reply(quiet("أنت مواطن، انتظر الصباح")));
        if (acted.has(id)) return void (await press.reply(quiet("نفذت فعلك")));
        const menu = await press.reply({ ...quiet(role === "مافيا" ? "أنت مافيا، اختر الضحية" : "أنت الطبيب، اختر من تحمي"), components: targets(), fetchReply: true });
        const choice = await choose(menu, id, ctx.settings.seconds);
        if (!choice) return;
        acted.add(id);
        if (role === "مافيا") kill = choice.customId; else save = choice.customId;
        await choice.update({ content: "تم", components: [] });
      } catch { /* تفاعل منتهي */ }
    });
    await new Promise((resolve) => collector.once("end", resolve));
    await night.edit({ components: [] });
    if (kill && kill !== save) out.add(kill);
    await announce(ctx, kill && kill !== save ? `أصبح الصباح وخرج <@${kill}>` : "أصبح الصباح ولم يتأذَ أحد");
    if (!bad().length || bad().length >= alive().length - bad().length) break;

    const day = await show(ctx, { content: "صوتوا على المشتبه به", ...image(await playersCard(ctx.settings, "التصويت", players, out)), components: targets() });
    const votes = await gather(day, alive().map((p) => p.id), ctx.settings.seconds + 30, () => "تم تسجيل صوتك");
    const count = new Map<string, number>();
    for (const v of votes.values()) count.set(v, (count.get(v) ?? 0) + 1);
    const [first, second] = [...count].sort((x, y) => y[1] - x[1]);
    if (first && first[1] !== second?.[1]) {
      out.add(first[0]);
      await announce(ctx, `خرج <@${first[0]}> وكان ${roles.get(first[0])}`);
    } else await announce(ctx, "تعادلت الأصوات");
  }
  const mafiaWon = bad().length > 0;
  await announce(ctx, mafiaWon ? "فازت المافيا" : "فاز أهل المدينة");
  await reward(ctx, players.filter((p) => (roles.get(p.id) === "مافيا") === mafiaWon));
}

async function country(ctx: Ctx, flags: [string, string][], same: (input: string, code: string, name: string) => boolean) {
  const [code, name] = pick(flags);
  const sent = await show(ctx, { content: "خمن الدولة، العلم يتضح تدريجياً", ...image(await pixelFlag(code, 6)) });
  const timers = [12, 28].map((blocks, i) => setTimeout(async () => {
    await sent.edit(image(await pixelFlag(code, blocks))).catch(() => null);
  }, ((i + 1) * ctx.settings.seconds * 1000) / 3));
  const found = await ctx.channel.awaitMessages({ filter: (m) => !m.author.bot && same(m.content, code, name), max: 1, time: ctx.settings.seconds * 1000 });
  timers.forEach(clearTimeout);
  const winner = found.first()?.author;
  if (!winner) return void (await show(ctx, `انتهى الوقت، الدولة: **${name}**`));
  await reward(ctx, [winner]);
}

async function word(ctx: Ctx, words: string[]) {
  const answer = pick(words);
  const open = new Set<string>();
  const wrong: string[] = [];
  const view = () => `خمن الكلمة: اكتب حرفاً أو الكلمة كاملة\n**${[...answer].map((c) => (open.has(c) ? c : "_")).join(" ")}**\nالمحاولات المتبقية: ${6 - wrong.length}${wrong.length ? `\nحروف خاطئة: ${wrong.join(" ")}` : ""}`;
  await show(ctx, view());
  const end = Date.now() + ctx.settings.seconds * 6000;
  while (wrong.length < 6 && Date.now() < end) {
    const found = await ctx.channel.awaitMessages({ filter: (m) => !m.author.bot && ([...m.content.trim()].length === 1 || m.content.trim() === answer), max: 1, time: end - Date.now() });
    const message = found.first();
    if (!message) break;
    const guess = message.content.trim();
    if (guess === answer) return reward(ctx, [message.author]);
    if (answer.includes(guess)) open.add(guess); else if (!wrong.includes(guess)) wrong.push(guess);
    if ([...answer].every((c) => open.has(c))) return reward(ctx, [message.author]);
    await show(ctx, view());
  }
  await show(ctx, `انتهت اللعبة، الكلمة: **${answer}**`);
}

export async function playServerGame(id: string, ctx: Ctx, data: { words: string[]; flags: [string, string][]; same: (input: string, code: string, name: string) => boolean }): Promise<void> {
  if (id === "country") return country(ctx, data.flags, data.same);
  if (id === "word") return word(ctx, data.words);
  const [title, min, max] = ({
    roulette: ["روليت", 3, 20], wheel: ["عجلة الموت", 2, 20], chairs: ["كراسي", 3, 15], hide: ["لعبة الاختباء", 2, 20],
    mafia: ["مافيا", 4, 20], xo: ["XO", 2, 2], rps: ["حجرة ورقة مقص", 2, 2], dice: ["نرد", 2, 10]
  } as Record<string, [string, number, number]>)[id];
  const players = await lobby(ctx, title, min, max);
  if (!players) return;
  const games: Record<string, () => Promise<unknown>> = {
    roulette: () => wheel(ctx, players, true), wheel: () => wheel(ctx, players, false), chairs: () => chairs(ctx, players),
    hide: () => hide(ctx, players), mafia: () => mafia(ctx, players), xo: () => xo(ctx, players), rps: () => rps(ctx, players), dice: () => dice(ctx, players)
  };
  await games[id]();
}
