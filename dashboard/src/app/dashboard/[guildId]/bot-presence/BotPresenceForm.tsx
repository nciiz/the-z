"use client";

import { useMemo, useState } from "react";
import { Check, LoaderCircle, RotateCcw, Save, X } from "lucide-react";
import Toggle from "@/components/form/Toggle";
import {
  DEFAULT_BOT_PRESENCE_INPUT,
  type BotActivityType,
  type BotStatus,
  type IBotPresenceInput
} from "@thez/shared/client";
import { saveBotPresence } from "./actions";

const ACTIVITY_TYPE_OPTIONS: { value: BotActivityType; label: string }[] = [
  { value: "watching", label: "يشاهد (Watching)" },
  { value: "playing", label: "يلعب (Playing)" },
  { value: "listening", label: "يستمع إلى (Listening)" },
  { value: "streaming", label: "يبث مباشر (Streaming)" },
  { value: "competing", label: "يتنافس في (Competing)" },
  { value: "custom", label: "حالة مخصصة (Custom Status)" }
];

const STATUS_OPTIONS: { value: BotStatus; label: string; dot: string }[] = [
  { value: "online", label: "متصل (Online)", dot: "#3BA55C" },
  { value: "idle", label: "خامل (Idle)", dot: "#FAA61A" },
  { value: "dnd", label: "مشغول / عدم الإزعاج (DND)", dot: "#ED4245" },
  { value: "invisible", label: "غير مرئي (Invisible)", dot: "#747F8D" }
];

const ACTIVITY_PREFIX: Record<BotActivityType, string> = {
  playing: "يلعب",
  streaming: "يبث",
  listening: "يستمع إلى",
  watching: "يشاهد",
  competing: "يتنافس في",
  custom: ""
};

export default function BotPresenceForm({
  guildId,
  initial,
  updatedAt
}: {
  guildId: string;
  initial: IBotPresenceInput;
  updatedAt: string | null;
}) {
  const [state, setState] = useState<IBotPresenceInput>(initial);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(updatedAt);

  const set = (patch: Partial<IBotPresenceInput>) =>
    setState((current) => ({ ...current, ...patch }));

  const statusOption = useMemo(
    () => STATUS_OPTIONS.find((s) => s.value === state.status) ?? STATUS_OPTIONS[0],
    [state.status]
  );

  const previewText = useMemo(() => {
    if (!state.enabled) return "بدون نشاط";
    const text = state.activityText.trim() || "—";
    if (state.activityType === "custom") return text;
    return `${ACTIVITY_PREFIX[state.activityType]} ${text}`;
  }, [state.enabled, state.activityType, state.activityText]);

  const resetDefaults = () => {
    setState({ ...DEFAULT_BOT_PRESENCE_INPUT });
    setFeedback(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await saveBotPresence(guildId, state);
      setLastSavedAt(result.updatedAt);
      setFeedback({
        error: false,
        message: "تم الحفظ — سيظهر التغيير على البوت خلال ثوانٍ."
      });
    } catch (err) {
      setFeedback({
        error: true,
        message: err instanceof Error ? err.message : "تعذر حفظ إعدادات البوت."
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="card flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">النشاط والحالة</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              إعداد مشترك لحساب البوت بالكامل وينطبق على كل السيرفرات.
            </p>
          </div>
          <Toggle
            checked={state.enabled}
            onChange={(v) => set({ enabled: v })}
            label={state.enabled ? "النشاط ظاهر" : "بدون نشاط"}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">حالة البوت</label>
            <select
              className="input"
              value={state.status}
              onChange={(e) => set({ status: e.target.value as BotStatus })}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              «غير مرئي» يُظهر البوت كغير متصل بينما يبقى يعمل ويستجيب للأوامر.
            </p>
          </div>

          <div>
            <label className="label">نوع النشاط</label>
            <select
              className="input"
              disabled={!state.enabled}
              value={state.activityType}
              onChange={(e) => set({ activityType: e.target.value as BotActivityType })}
            >
              {ACTIVITY_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">نص النشاط</label>
          <input
            className="input"
            type="text"
            maxLength={128}
            disabled={!state.enabled}
            placeholder={DEFAULT_BOT_PRESENCE_INPUT.activityText}
            value={state.activityText}
            onChange={(e) => set({ activityText: e.target.value })}
          />
          <div className="mt-1 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {state.activityType === "custom"
                ? "يظهر كنص حالة مخصصة بجانب اسم البوت."
                : "يظهر بجانب اسم البوت بصيغة: «يشاهد ...» أو «يلعب ...» حسب النوع."}
            </span>
            <span className={state.activityText.length >= 128 ? "text-[#c77b69]" : ""}>
              {state.activityText.length}/128
            </span>
          </div>
        </div>

        {state.activityType === "streaming" && state.enabled && (
          <div>
            <label className="label">رابط البث المباشر</label>
            <input
              className="input"
              type="url"
              dir="ltr"
              maxLength={512}
              placeholder="https://www.twitch.tv/..."
              value={state.streamUrl}
              onChange={(e) => set({ streamUrl: e.target.value })}
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              مطلوب لنشاط البث — استخدم رابط Twitch أو YouTube (يبدأ بـ https://).
            </p>
          </div>
        )}

        <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4">
          <p className="mb-2 text-xs font-bold text-[var(--text-secondary)]">معاينة مباشرة</p>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-sm font-bold text-white">
              Z
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <span>The Z</span>
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: statusOption.dot }}
                />
                <span className="text-xs font-normal text-slate-400">{statusOption.label}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span>{previewText}</span>
              </div>
              {state.enabled && state.activityType === "streaming" && state.streamUrl && (
                <div className="mt-1 truncate text-[11px] text-slate-500" dir="ltr">
                  {state.streamUrl}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            {saving ? (
              <>
                <LoaderCircle size={16} className="animate-spin" /> جاري الحفظ...
              </>
            ) : (
              <>
                <Save size={16} /> حفظ التغييرات
              </>
            )}
          </button>
          <button
            type="button"
            onClick={resetDefaults}
            disabled={saving}
            className="btn-secondary inline-flex items-center gap-2"
          >
            <RotateCcw size={16} /> استعادة الافتراضي
          </button>
          {feedback && (
            <span
              className={`flex items-center gap-1 text-sm font-medium ${
                feedback.error ? "text-[#c77b69]" : "text-[var(--accent-secondary)]"
              }`}
            >
              {feedback.error ? <X size={16} /> : <Check size={16} />}
              {feedback.message}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          يُطبَّق التغيير تلقائياً على البوت خلال 10 ثوانٍ تقريباً بدون إعادة تشغيل.
          {lastSavedAt && (
            <>
              {" "}
              آخر حفظ: {new Date(lastSavedAt).toLocaleString("ar-EG")}
            </>
          )}
        </p>
      </section>
    </div>
  );
}
