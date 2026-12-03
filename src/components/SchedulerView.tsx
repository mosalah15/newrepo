import React, { useState } from "react";
import { Clock, Plus, Trash2 } from "lucide-react";
import { Locale, ScheduleJob } from "../types/app";
import { InfoHint } from "./InfoHint";

interface SchedulerViewProps {
  locale: Locale;
  jobs: ScheduleJob[];
  onCreateJob: (job: Omit<ScheduleJob, "_id" | "createdAt">) => void;
  onToggleJob: (job: ScheduleJob) => void;
  onDeleteJob: (id: string) => void;
}

export const SchedulerView: React.FC<SchedulerViewProps> = ({
  locale,
  jobs,
  onCreateJob,
  onToggleJob,
  onDeleteJob,
}) => {
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("02:00");
  const [stopTime, setStopTime] = useState("06:00");
  const [capKbps, setCapKbps] = useState("0");
  const [repeat, setRepeat] = useState<"once" | "daily" | "weekdays">("daily");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateJob({
      name: name.trim(),
      startTime,
      stopTime,
      bandwidthCapKbps: Math.max(0, parseInt(capKbps, 10) || 0),
      repeat,
      enabled: true,
      taskIdsJson: "[]",
    });
    setName("");
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 text-[var(--fl-text)]">
      <div className="max-w-4xl space-y-6">
        <div className="pb-3 border-b border-[var(--fl-stroke)] flex items-center gap-2">
          <h2 className="text-base font-bold text-[var(--fl-text)]">
            {locale === "ar" ? "مجدول التنزيلات الزمني" : "Download Scheduler"}
          </h2>
          <InfoHint
            text={
              locale === "ar"
                ? "جدولة بدء وإيقاف التنزيلات وتخصيص سقف السرعة حسب الوقت."
                : "Schedule automatic start/stop windows and time-based bandwidth caps."
            }
            side="bottom"
            align="start"
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-6 gap-3 p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "اسم الجدول" : "Schedule Name"}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={locale === "ar" ? "تنزيل ليلي" : "Night Batch"}
              className="fl-focus w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "البدء" : "Start"}
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="fl-focus w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "الإيقاف" : "Stop"}
            </label>
            <input
              type="time"
              value={stopTime}
              onChange={(e) => setStopTime(e.target.value)}
              className="fl-focus w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "السرعة (KB/s)" : "Cap (KB/s)"}
            </label>
            <input
              type="number"
              min={0}
              value={capKbps}
              onChange={(e) => setCapKbps(e.target.value)}
              className="fl-focus w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <button
            type="submit"
            className="fl-focus inline-flex items-center justify-center gap-1.5 px-3 py-1.5 h-8 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition active:scale-[.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{locale === "ar" ? "إضافة" : "Add"}</span>
          </button>

          <div className="sm:col-span-6 flex items-center gap-4 text-xs text-[var(--fl-sub)] pt-1">
            <span>{locale === "ar" ? "التكرار:" : "Repeat:"}</span>
            {(["once", "daily", "weekdays"] as const).map((opt) => (
              <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="repeat"
                  checked={repeat === opt}
                  onChange={() => setRepeat(opt)}
                  className="accent-[var(--fl-accent)]"
                />
                <span>
                  {opt === "once"
                    ? locale === "ar"
                      ? "مرة واحدة"
                      : "Once"
                    : opt === "daily"
                    ? locale === "ar"
                      ? "يومياً"
                      : "Daily"
                    : locale === "ar"
                    ? "أيام العمل"
                    : "Weekdays"}
                </span>
              </label>
            ))}
          </div>
        </form>

        <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 divide-y divide-[var(--fl-stroke)]">
          {jobs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--fl-sub)]">
              {locale === "ar" ? "لا توجد مهام مجدولة حالياً." : "No scheduled jobs configured yet."}
            </div>
          ) : (
            jobs.map((job) => (
              <div key={job._id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                  <div>
                    <div className="font-semibold text-[var(--fl-text)]">{job.name}</div>
                    <div className="text-[11px] font-mono-tabular text-[var(--fl-sub)]">
                      {job.startTime} → {job.stopTime} ·{" "}
                      {job.bandwidthCapKbps === 0 ? "Unlimited" : `${job.bandwidthCapKbps} KB/s`} · {job.repeat}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleJob(job)}
                    className={`fl-focus px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                      job.enabled
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-sub)]"
                    }`}
                  >
                    {job.enabled ? (locale === "ar" ? "مفعّل" : "Enabled") : locale === "ar" ? "معطّل" : "Disabled"}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteJob(job._id)}
                    className="fl-focus p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
