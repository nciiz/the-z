"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { DiscordChannel, DiscordRole } from "@/lib/discord";
import Toggle from "@/components/form/Toggle";
import ChannelSelect from "@/components/form/ChannelSelect";
import RoleSelect from "@/components/form/RoleSelect";
import SaveButton from "@/components/form/SaveButton";
import { saveFreeGamesConfig, sendCurrentFreeGames, FreeGamesConfigInput } from "./actions";

export default function FreeGamesForm({
  guildId,
  initial,
  channels,
  roles
}: {
  guildId: string;
  initial: FreeGamesConfigInput;
  channels: DiscordChannel[];
  roles: DiscordRole[];
}) {
  const [state, setState] = useState<FreeGamesConfigInput>(initial);
  const [sendState, setSendState] = useState<{ pending: boolean; message: string; error: boolean }>({
    pending: false,
    message: "",
    error: false
  });

  const set = (patch: Partial<FreeGamesConfigInput>) =>
    setState((current) => ({ ...current, ...patch }));

  const runSendNow = async () => {
    setSendState({ pending: true, message: "", error: false });
    try {
      const result = await sendCurrentFreeGames(guildId);
      setSendState({
        pending: false,
        error: false,
        message: `تم إرسال ${result.sent} من أحدث العروض (إجمالي النشط حالياً: ${result.active}).`
      });
    } catch (err) {
      setSendState({
        pending: false,
        error: true,
        message: err instanceof Error ? err.message : "تعذر إرسال العروض الحالية."
      });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="card flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">إعدادات الألعاب المجانية</h2>
          <Toggle
            checked={state.enabled}
            onChange={(v) => set({ enabled: v })}
            label={state.enabled ? "مفعّل" : "معطّل"}
          />
        </div>

        <ChannelSelect
          label="قناة الإرسال"
          channels={channels}
          types={[0, 5]}
          value={state.channelId}
          onChange={(v) => set({ channelId: v })}
        />

        <RoleSelect
          label="رتبة يتم منشنها مع كل إشعار (اختياري)"
          roles={roles}
          value={state.mentionRoleId}
          onChange={(v) => set({ mentionRoleId: v })}
          placeholder="بدون منشن"
        />

        <div>
          <label className="label">أقل سعر أصلي للعبة (بالدولار)</label>
          <input
            type="number"
            min={0}
            max={10000}
            step={1}
            className="input max-w-xs"
            value={state.minWorthUsd}
            onChange={(e) => set({ minWorthUsd: Number(e.target.value) })}
          />
          <p className="mt-1 text-xs text-slate-500">
            القيمة 0 تعني بدون حد أدنى. يتم تجاهل العروض التي تقل قيمتها الأصلية عن هذا الرقم.
          </p>
        </div>

        {state.channelId && !channels.some((channel) => channel.id === state.channelId) && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#8a6546]/40 bg-[#8a6546]/10 p-3 text-sm"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <span>
              القناة المحفوظة غير متاحة للبوت. اختر قناة موجودة واحفظ الإعدادات حتى تعمل الإشعارات.
            </span>
          </div>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">
          يتم الفحص تلقائياً كل 10 دقائق من مصادر حقيقية (GamerPower و CheapShark و Epic Games Store
          الرسمي و Steam الرسمي) لألعاب PC المدفوعة التي أصبحت مجانية بخصم 100% — ألعاب فقط،
          وتُستبعد الحزم والإضافات والألبومات والتجارب. رسالة كل عرض هي Embed باسم اللعبة وشرحها
          وصورتها مع زر «إضافة اللعبة للمكتبة» وزر «مشاهدة إعلان اللعبة» إن وُجد، وبدون إيموجيات.
        </p>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="text-lg font-bold">إرسال العروض النشطة الآن</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          يجلب العروض الحقيقية النشطة حالياً ويرسل أحدث 5 منها إلى القناة المحددة (احفظ الإعدادات
          أولاً). تُسجَّل بقية العروض النشطة كمرصودة حتى لا تتكرر تلقائياً.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            onClick={runSendNow}
            disabled={sendState.pending || !state.channelId}
            className="btn-primary"
          >
            {sendState.pending ? "جاري الإرسال..." : "إرسال العروض النشطة"}
          </button>
          {sendState.message && (
            <span
              className={`text-sm font-medium ${
                sendState.error ? "text-[#c77b69]" : "text-[var(--accent-secondary)]"
              }`}
            >
              {sendState.message}
            </span>
          )}
        </div>
      </section>

      <SaveButton onSave={() => saveFreeGamesConfig(guildId, state)} />
    </div>
  );
}
