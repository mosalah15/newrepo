import React, { useState } from "react";
import { Plus, ShieldBan, Trash2 } from "lucide-react";
import { ExclusionRule, Locale } from "../types/app";
import { InfoHint } from "./InfoHint";

interface ExclusionsViewProps {
  locale: Locale;
  rules: ExclusionRule[];
  onAddRule: (ruleType: "domain" | "extension", pattern: string) => void;
  onToggleRule: (rule: ExclusionRule) => void;
  onDeleteRule: (id: string) => void;
}

export const ExclusionsView: React.FC<ExclusionsViewProps> = ({
  locale,
  rules,
  onAddRule,
  onToggleRule,
  onDeleteRule,
}) => {
  const [ruleType, setRuleType] = useState<"domain" | "extension">("domain");
  const [pattern, setPattern] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pattern.trim()) return;
    let normalized = pattern.trim().toLowerCase();
    if (ruleType === "extension" && !normalized.startsWith(".")) {
      normalized = `.${normalized}`;
    }
    onAddRule(ruleType, normalized);
    setPattern("");
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 text-[var(--fl-text)]">
      <div className="max-w-4xl space-y-6">
        <div className="pb-3 border-b border-[var(--fl-stroke)] flex items-center gap-2">
          <h2 className="text-base font-bold text-[var(--fl-text)]">
            {locale === "ar" ? "قواعد الاستبعاد" : "Exclusion Rules"}
          </h2>
          <InfoHint
            text={
              locale === "ar"
                ? "استبعاد مواقع أو امتدادات محددة لمنع التقاط الملفات غير المقصودة مثل .dat أو .json من المتصفح."
                : "Exclude specific domains or extensions to prevent unwanted browser interception like .dat or .json."
            }
            side="bottom"
            align="start"
          />
        </div>

        {/* Add Rule Form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-2.5 p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]"
        >
          <select
            value={ruleType}
            onChange={(e) => setRuleType(e.target.value as "domain" | "extension")}
            className="fl-focus px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
          >
            <option value="domain">{locale === "ar" ? "نطاق موقع (Domain)" : "Domain"}</option>
            <option value="extension">{locale === "ar" ? "امتداد ملف (Extension)" : "Extension"}</option>
          </select>

          <input
            type="text"
            required
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder={ruleType === "domain" ? "reddit.com" : ".dat"}
            className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
          />

          <button
            type="submit"
            className="fl-focus inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition active:scale-[.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{locale === "ar" ? "إضافة قاعدة" : "Add Rule"}</span>
          </button>
        </form>

        {/* Rules List */}
        <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 divide-y divide-[var(--fl-stroke)]">
          {rules.map((rule) => (
            <div key={rule._id} className="flex items-center justify-between px-4 py-3 text-xs">
              <div className="flex items-center gap-3">
                <ShieldBan className="w-4 h-4 text-rose-500 shrink-0" />
                <div>
                  <span className="font-mono-tabular font-semibold text-[var(--fl-text)]">{rule.pattern}</span>
                  <span className="ms-2 text-[11px] text-[var(--fl-sub)]">
                    · {rule.ruleType === "domain" ? (locale === "ar" ? "نطاق" : "Domain") : locale === "ar" ? "امتداد" : "Extension"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleRule(rule)}
                  className={`fl-focus px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                    rule.enabled
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-sub)]"
                  }`}
                >
                  {rule.enabled ? (locale === "ar" ? "نشط" : "Active") : locale === "ar" ? "معطل" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRule(rule._id)}
                  className="fl-focus p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
