import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, EmbedBuilder, GuildMember, ModalBuilder, ModalSubmitInteraction, TextInputBuilder, TextInputStyle } from "discord.js";
import { Application, IApplicationForm, IApplicationsConfig, IGuildConfig } from "@thez/shared";
import { ExtendedClient } from "../../client";
import { ComponentRouter } from "../../handlers/componentRouter";
import { getGuildConfig } from "../../utils/guildConfig";
import { logError } from "../../utils/logger";

const PER_PAGE = 5; // حد ديسكورد لحقول النافذة الواحدة
const drafts = new Map<string, { answers: { question: string; answer: string }[]; expires: number }>();

const quiet = (content: string) => ({ content, ephemeral: true });

async function load(client: ExtendedClient, guildId: string, formId: string): Promise<{ settings: IApplicationsConfig; form: IApplicationForm } | null> {
  const config: IGuildConfig = await getGuildConfig(client, guildId);
  const settings = config.applications;
  const form = settings?.forms.find((f) => f.id === formId);
  return settings?.enabled && form && form.open ? { settings, form } : null;
}

/** يعيد سبب المنع أو null إن كان التقديم مسموحاً */
async function blocked(member: GuildMember, form: IApplicationForm): Promise<string | null> {
  if (form.roleId && member.roles.cache.has(form.roleId)) return "أنت تملك هذه الرتبة أصلاً";
  const mine = await Application.find({ guildId: member.guild.id, userId: member.id, formId: form.id }).lean();
  if (mine.some((a: any) => a.status === "pending")) return "طلبك السابق قيد المراجعة";
  const last = Math.max(0, ...mine.map((a: any) => a.createdAt));
  const until = last + form.cooldownHours * 3_600_000;
  return until > Date.now() ? `يمكنك التقديم من جديد <t:${Math.ceil(until / 1000)}:R>` : null;
}

function modal(form: IApplicationForm, page: number) {
  return new ModalBuilder()
    .setCustomId(`apply_modal_${form.id}_${page}`)
    .setTitle(form.name.slice(0, 45))
    .addComponents(form.questions.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((q, i) => {
      const input = new TextInputBuilder()
        .setCustomId(`q${i}`)
        .setLabel(q.label.slice(0, 45))
        .setStyle(q.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
        .setRequired(q.required)
        .setMaxLength(q.long ? 900 : 200);
      // السؤال الأطول من 45 حرفاً يظهر كاملاً داخل الخانة
      if (q.label.length > 45) input.setPlaceholder(q.label.slice(0, 100));
      return new ActionRowBuilder<TextInputBuilder>().addComponents(input);
    }));
}

async function open(interaction: ButtonInteraction, client: ExtendedClient, formId: string, page: number) {
  const data = await load(client, interaction.guildId!, formId);
  if (!data) return void (await interaction.reply(quiet("التقديم مغلق حالياً")));
  if (page === 0) {
    const reason = await blocked(interaction.member as GuildMember, data.form);
    if (reason) return void (await interaction.reply(quiet(reason)));
  }
  await interaction.showModal(modal(data.form, page));
}

async function submit(interaction: ModalSubmitInteraction, client: ExtendedClient) {
  const [, , formId, pageRaw] = interaction.customId.split("_");
  const page = Number(pageRaw);
  const data = await load(client, interaction.guildId!, formId);
  if (!data) return void (await interaction.reply(quiet("التقديم مغلق حالياً")));
  const { form, settings } = data;

  const key = `${interaction.guildId}:${interaction.user.id}:${formId}`;
  const draft = page === 0 ? { answers: [], expires: 0 } : drafts.get(key);
  if (!draft || (page > 0 && draft.expires < Date.now())) return void (await interaction.reply(quiet("انتهت المهلة، ابدأ التقديم من جديد")));
  form.questions.slice(page * PER_PAGE, (page + 1) * PER_PAGE).forEach((q, i) => {
    draft.answers[page * PER_PAGE + i] = { question: q.label, answer: interaction.fields.getTextInputValue(`q${i}`).trim() || "-" };
  });

  if ((page + 1) * PER_PAGE < form.questions.length) {
    draft.expires = Date.now() + 15 * 60_000;
    drafts.set(key, draft);
    const next = new ButtonBuilder().setCustomId(`apply_next_${formId}_${page + 1}`).setLabel("متابعة الأسئلة").setStyle(ButtonStyle.Primary);
    return void (await interaction.reply({ ...quiet(`أكملت ${page + 1} من ${Math.ceil(form.questions.length / PER_PAGE)}`), components: [new ActionRowBuilder<ButtonBuilder>().addComponents(next)] }));
  }
  drafts.delete(key);
  await interaction.deferReply({ ephemeral: true });
  const reason = await blocked(interaction.member as GuildMember, form);
  if (reason) return void (await interaction.editReply(reason));

  const channel = await client.channels.fetch(settings.reviewChannelId).catch(() => null);
  if (!channel?.isTextBased() || !("send" in channel) || !("guildId" in channel) || channel.guildId !== interaction.guildId) {
    return void (await interaction.editReply("تعذر إرسال طلبك، أبلغ الإدارة أن روم المراجعة غير مضبوط"));
  }
  const code = `${Date.now().toString(36)}${interaction.user.id.slice(-4)}`;
  await Application.create({ guildId: interaction.guildId!, code, userId: interaction.user.id, formId, formName: form.name, answers: draft.answers, status: "pending", createdAt: Date.now() });

  // حد الامبد 6000 حرف: نوزع المساحة على الإجابات
  const room = Math.min(1024, Math.floor(4500 / form.questions.length));
  const embed = new EmbedBuilder()
    .setColor(0xd9981e)
    .setTitle(`طلب تقديم: ${form.name}`.slice(0, 256))
    .setDescription(`المتقدم: <@${interaction.user.id}>\nانضم للسيرفر: <t:${Math.floor(((interaction.member as GuildMember).joinedTimestamp ?? Date.now()) / 1000)}:R>`)
    .setThumbnail(interaction.user.displayAvatarURL())
    .addFields(draft.answers.map((a, i) => ({ name: `${i + 1}. ${a.question}`.slice(0, 256), value: a.answer.slice(0, room) })))
    .setTimestamp();
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`apply_review_accept_${code}`).setLabel("مقبول").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`apply_review_reject_${code}`).setLabel("مرفوض").setStyle(ButtonStyle.Danger));
  try {
    await channel.send({ embeds: [embed], components: [row] });
  } catch (err) {
    await Application.deleteOne({ guildId: interaction.guildId!, code });
    logError("applications/send", err);
    return void (await interaction.editReply("تعذر إرسال طلبك، أبلغ الإدارة أن البوت لا يستطيع الكتابة في روم المراجعة"));
  }
  await interaction.editReply("وصل طلبك للإدارة، ستصلك النتيجة على الخاص");
}

async function canReview(interaction: ButtonInteraction | ModalSubmitInteraction, client: ExtendedClient) {
  const settings = (await getGuildConfig(client, interaction.guildId!)).applications;
  const member = interaction.member as GuildMember;
  return member.permissions.has("ManageGuild") || !!settings?.reviewerRoleIds.some((id) => member.roles.cache.has(id));
}

async function review(interaction: ButtonInteraction, client: ExtendedClient) {
  const [, , action, code] = interaction.customId.split("_");
  if (!(await canReview(interaction, client))) return void (await interaction.reply(quiet("ما عندك صلاحية مراجعة الطلبات")));
  if (action === "accept") return decide(interaction, client, code, true);
  const input = new TextInputBuilder().setCustomId("reason").setLabel("سبب الرفض (اختياري)").setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500);
  await interaction.showModal(new ModalBuilder().setCustomId(`apply_decide_${code}`).setTitle("رفض الطلب").addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input)));
}

async function decide(interaction: ButtonInteraction | ModalSubmitInteraction, client: ExtendedClient, code: string, accept: boolean, reason = "") {
  const guild = interaction.guild!;
  const application = await Application.findOne({ guildId: guild.id, code });
  if (!application || application.status !== "pending") return void (await interaction.reply(quiet("تمت مراجعة هذا الطلب من قبل")));
  await Application.findOneAndUpdate({ guildId: guild.id, code }, { $set: { status: accept ? "accepted" : "rejected", reviewerId: interaction.user.id, reason } });

  const settings = (await getGuildConfig(client, guild.id)).applications;
  const form = settings?.forms.find((f) => f.id === application.formId);
  const notes: string[] = [];
  const member = await guild.members.fetch(application.userId).catch(() => null);
  if (accept && form?.roleId) {
    const added = member ? await member.roles.add(form.roleId).then(() => true).catch(() => false) : false;
    if (!added) notes.push("تعذر إعطاء الرتبة، تأكد من ترتيب رتبة البوت");
  }
  const custom = accept ? form?.acceptMessage : form?.rejectMessage;
  const dm = new EmbedBuilder()
    .setColor(accept ? 0x23a55a : 0xda373c)
    .setTitle(accept ? "تم قبول طلبك" : "تم رفض طلبك")
    .setDescription([custom || `${accept ? "قُبل" : "رُفض"} تقديمك على **${application.formName}** في **${guild.name}**`, reason ? `السبب: ${reason}` : ""].filter(Boolean).join("\n\n"));
  const user = await client.users.fetch(application.userId).catch(() => null);
  if (!(await user?.send({ embeds: [dm] }).then(() => true).catch(() => false))) notes.push("خاص العضو مغلق فلم تصله الرسالة");

  const old = interaction.message?.embeds[0];
  if (old) {
    const embed = EmbedBuilder.from(old).setColor(accept ? 0x23a55a : 0xda373c)
      .setFooter({ text: `${accept ? "قبله" : "رفضه"} ${interaction.user.username}${reason ? ` | ${reason}` : ""}`.slice(0, 2000) });
    if (interaction.isButton()) await interaction.update({ embeds: [embed], components: [] });
    else if (interaction.isFromMessage()) await interaction.update({ embeds: [embed], components: [] });
  }
  if (notes.length) await interaction.followUp(quiet(notes.join("\n")));
}

export function registerApplicationComponents(router: ComponentRouter): void {
  router.registerButton("apply_start_", (i, c) => open(i, c, i.customId.split("_")[2], 0));
  router.registerButton("apply_next_", (i, c) => open(i, c, i.customId.split("_")[2], Number(i.customId.split("_")[3])));
  router.registerButton("apply_review_", review);
  router.registerSelect("apply_select", async (i, c) => {
    await open(i as never, c, (i as { values: string[] } & typeof i).values[0], 0);
    // إعادة ضبط القائمة حتى يقدر العضو يختار نفس الخيار من جديد
    await i.message.edit({ components: i.message.components }).catch(() => null);
  });
  router.registerModal("apply_modal_", submit);
  router.registerModal("apply_decide_", async (i, c) => {
    if (!(await canReview(i, c))) return void (await i.reply(quiet("ما عندك صلاحية مراجعة الطلبات")));
    await decide(i, c, i.customId.split("_")[2], false, i.fields.getTextInputValue("reason").trim());
  });
}
