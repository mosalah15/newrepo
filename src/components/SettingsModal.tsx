import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ArrowUpCircle, Code2, Download, FolderOpen, Network, RotateCcw, X } from "lucide-react";
import { parseEnabledInterfaceIps } from "../engine/downloadEngine";
import { UI_COPY } from "../i18n/translations";
import { AppSettings, AuthMethod, Locale, PostDownloadAction, ProxyType } from "../types/app";
import { APP_VERSION } from "../utils/updater";
import { InfoHint } from "./InfoHint";

interface SettingsModalProps {
  locale: Locale;
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onApplySettings: (updated: AppSettings) => void;
  onExportBackup: () => void;
  onResetDatabase: () => void;
  onOpenNetworks?: () => void;
  onCheckUpdates?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  locale,
  isOpen,
  settings,
  onClose,
  onApplySettings,
  onExportBackup,
  onResetDatabase,
  onOpenNetworks,
  onCheckUpdates,
}) => {
  const t = UI_COPY[locale];
  const [tab, setTab] = useState<"general" | "proxy">("general");
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [maxConnInput, setMaxConnInput] = useState(String(settings.maxConnections));
  const [maxConcInput, setMaxConcInput] = useState(String(settings.maxConcurrentDownloads ?? 2));
  const [confirmReset, setConfirmReset] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraft(settings);
      setMaxConnInput(String(settings.maxConnections));
      setMaxConcInput(String(settings.maxConcurrentDownloads ?? 2));
      setConfirmReset(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, settings]);

  const isNtlmOverloaded =
    draft.proxyEnabled &&
    draft.proxyAuthEnabled &&
    draft.proxyAuthMethod === "NTLM" &&
    draft.maxConnections > 16;

  const handleSave = (closeAfter: boolean) => {
    const parsedConn = Math.max(1, Math.min(32, parseInt(maxConnInput, 10) || draft.maxConnections || 1));
    const parsedConc = Math.max(1, Math.min(10, parseInt(maxConcInput, 10) || draft.maxConcurrentDownloads || 2));
    const finalSettings: AppSettings = {
      ...draft,
      maxConnections: parsedConn,
      maxConcurrentDownloads: parsedConc,
    };
    if (
      finalSettings.proxyEnabled &&
      finalSettings.proxyAuthEnabled &&
      finalSettings.proxyAuthMethod === "NTLM" &&
      finalSettings.maxConnections > 16
    ) {
      finalSettings.maxConnections = 12;
    }
    setMaxConnInput(String(finalSettings.maxConnections));
    setMaxConcInput(String(finalSettings.maxConcurrentDownloads));
    onApplySettings(finalSettings);
    if (closeAfter) onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <h2 className="text-sm font-semibold">{t.options}</h2>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="px-5 pt-4">
              <div className="inline-flex p-0.5 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
                {(["general", "proxy"] as const).map((key) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTab(key)}
                      className={`fl-focus relative px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        active ? "text-[var(--fl-text)] font-semibold" : "text-[var(--fl-sub)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="settings-tab-pill"
                          transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-md bg-[var(--fl-bg)] shadow-xs"
                        />
                      )}
                      <span className="relative">{key === "general" ? t.generalTab : t.proxyTab}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {tab === "general" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        {t.maxConnections}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={maxConnInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMaxConnInput(raw);
                          const num = parseInt(raw, 10);
                          if (!Number.isNaN(num)) {
                            setDraft((prev) => ({
                              ...prev,
                              maxConnections: Math.max(1, Math.min(32, num)),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const clamped = Math.max(
                            1,
                            Math.min(32, parseInt(maxConnInput, 10) || draft.maxConnections || 1)
                          );
                          setMaxConnInput(String(clamped));
                          setDraft((prev) => ({ ...prev, maxConnections: clamped }));
                        }}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        {t.limitBandwidth} ({t.unlimitedHint})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.globalBandwidthLimitKbps}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            globalBandwidthLimitKbps: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                      {t.downloadDir}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft.downloadDir}
                        onChange={(e) => setDraft({ ...draft, downloadDir: e.target.value })}
                        className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        dir="ltr"
                      />
                      {window.electronRealm?.selectDirectory && (
                        <button
                          type="button"
                          onClick={async () => {
                            const picked = await window.electronRealm?.selectDirectory(draft.downloadDir);
                            if (picked) setDraft((d) => ({ ...d, downloadDir: picked }));
                          }}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition shrink-0"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                          <span>{locale === "ar" ? "تصفح" : "Browse"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                      {t.tempDir}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft.tempDir}
                        onChange={(e) => setDraft({ ...draft, tempDir: e.target.value })}
                        className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        dir="ltr"
                      />
                      {window.electronRealm?.selectDirectory && (
                        <button
                          type="button"
                          onClick={async () => {
                            const picked = await window.electronRealm?.selectDirectory(draft.tempDir);
                            if (picked) setDraft((d) => ({ ...d, tempDir: picked }));
                          }}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition shrink-0"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                          <span>{locale === "ar" ? "تصفح" : "Browse"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 pt-1">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <label className="text-xs font-medium text-[var(--fl-text)]">
                          {locale === "ar" ? "التنزيلات المتزامنة (الطابور)" : "Max Concurrent Downloads"}
                        </label>
                        <InfoHint
                          text={
                            locale === "ar"
                              ? "أقصى عدد ملفات تُحمّل في نفس الوقت؛ الباقي ينتظر في الطابور ويبدأ تلقائياً."
                              : "Maximum simultaneous downloads; extra tasks wait in queue and start automatically."
                          }
                          align="start"
                        />
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={maxConcInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMaxConcInput(raw);
                          const num = parseInt(raw, 10);
                          if (!Number.isNaN(num)) {
                            setDraft((prev) => ({
                              ...prev,
                              maxConcurrentDownloads: Math.max(1, Math.min(10, num)),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const clamped = Math.max(
                            1,
                            Math.min(10, parseInt(maxConcInput, 10) || draft.maxConcurrentDownloads || 2)
                          );
                          setMaxConcInput(String(clamped));
                          setDraft((prev) => ({ ...prev, maxConcurrentDownloads: clamped }));
                        }}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <label className="text-xs font-medium text-[var(--fl-text)]">
                          {locale === "ar" ? "إجراء ما بعد الانتهاء" : "Post-Download Action"}
                        </label>
                        <InfoHint
                          text={
                            locale === "ar"
                              ? "إجراء تلقائي يُنفذ عند انتهاء كل التنزيلات في الطابور."
                              : "Automatic action triggered when all queued downloads finish."
                          }
                          align="start"
                        />
                      </div>
                      <select
                        value={draft.postDownloadAction ?? "none"}
                        onChange={(e) =>
                          setDraft({ ...draft, postDownloadAction: e.target.value as PostDownloadAction })
                        }
                        className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      >
                        <option value="none">{locale === "ar" ? "لا شيء" : "None"}</option>
                        <option value="openFolder">{locale === "ar" ? "فتح مجلد التنزيلات" : "Open Folder"}</option>
                        <option value="sleep">{locale === "ar" ? "وضع السكون (Sleep)" : "Sleep Computer"}</option>
                        <option value="shutdown">{locale === "ar" ? "إيقاف التشغيل (Shutdown)" : "Shutdown Computer"}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="flex flex-col gap-2 pb-1">
                      <label className="inline-flex items-center gap-2 text-xs text-[var(--fl-sub)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.organizeByCategory ?? true}
                          onChange={(e) => setDraft({ ...draft, organizeByCategory: e.target.checked })}
                          className="rounded accent-[var(--fl-accent)]"
                        />
                        <span>
                          {locale === "ar"
                            ? "تقسيم التنزيلات في مجلدات حسب النوع"
                            : "Organize downloads into folders by type"}
                        </span>
                      </label>

                      <label className="inline-flex items-center gap-2 text-xs text-[var(--fl-sub)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.autoConvertMp4}
                          onChange={(e) => setDraft({ ...draft, autoConvertMp4: e.target.checked })}
                          className="rounded accent-[var(--fl-accent)]"
                        />
                        <span>
                          {locale === "ar"
                            ? "تحويل مقاطع HLS .ts → .mp4 تلقائياً"
                            : "Auto-convert HLS .ts → .mp4"}
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Automation & IDM Mini Notifications */}
                  <div className="pt-3 border-t border-[var(--fl-stroke)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[var(--fl-sub)]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.schedulerEnabled ?? true}
                        onChange={(e) => setDraft({ ...draft, schedulerEnabled: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تشغيل المجدول الزمني في الخلفية" : "Auto-run Scheduler"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.clipboardMonitorEnabled)}
                        onChange={(e) => setDraft({ ...draft, clipboardMonitorEnabled: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "مراقبة الحافظة للروابط" : "Clipboard Link Monitor"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showIdmStartDialog ?? true}
                        onChange={(e) => setDraft({ ...draft, showIdmStartDialog: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "نافذة تأكيد بدء التنزيل (IDM)" : "Start File Info popup"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showIdmProgressDialog ?? true}
                        onChange={(e) => setDraft({ ...draft, showIdmProgressDialog: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "نافذة المتابعة المصغرة (IDM)" : "Mini Progress window"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={draft.showIdmCompleteDialog ?? true}
                        onChange={(e) => setDraft({ ...draft, showIdmCompleteDialog: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تنبيه اكتمال التنزيل (IDM)" : "Download Complete popup"}</span>
                    </label>
                  </div>

                  {/* Multi-WAN Network Bonding */}
                  {onOpenNetworks && (
                    <div className="pt-3 border-t border-[var(--fl-stroke)]">
                      <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <Network className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                          <span className="text-xs font-medium text-[var(--fl-text)] truncate">
                            {locale === "ar" ? "دمج الشبكات (Multi-WAN)" : "Multi-Network Bonding"}
                          </span>
                          <InfoHint
                            text={
                              locale === "ar"
                                ? "دمج اتصالات الواي فاي وUSB Tethering والإيثرنت معاً لتوزيع أجزاء التنزيل وزيادة السرعة."
                                : "Combine Wi-Fi, USB Tethering, and Ethernet links to distribute download segments."
                            }
                            align="start"
                          />
                          {draft.multiWanEnabled && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] shrink-0">
                              {parseEnabledInterfaceIps(draft).length}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenNetworks();
                          }}
                          className="fl-focus shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                        >
                          {locale === "ar" ? "اختيار الشبكات" : "Select Networks"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Backup, Reset & Developer Options */}
                  <div className="pt-3 border-t border-[var(--fl-stroke)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--fl-text)]">
                        {locale === "ar" ? "النسخ الاحتياطي والبيانات" : "Data & Backup"}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onExportBackup}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                          <span>{locale === "ar" ? "تصدير نسخة احتياطية" : "Export Backup"}</span>
                        </button>

                        {!confirmReset ? (
                          <button
                            type="button"
                            onClick={() => setConfirmReset(true)}
                            className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 text-rose-500 cursor-pointer transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{locale === "ar" ? "إعادة ضبط القاعدة" : "Reset DB"}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onResetDatabase();
                              setConfirmReset(false);
                            }}
                            className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{locale === "ar" ? "تأكيد إعادة الضبط" : "Confirm Reset"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 cursor-pointer">
                      <div className="flex items-center gap-2 min-w-0">
                        <Code2 className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                        <span className="text-xs font-medium text-[var(--fl-text)] truncate">
                          {locale === "ar" ? "خيارات المطور (Developer options)" : "Developer options"}
                        </span>
                        <InfoHint
                          text={
                            locale === "ar"
                              ? "إظهار واجهة قاعدة البيانات المحلية ومحرك Tauri v2 والكود المصدري في القائمة الجانبية."
                              : "Show Local Store, Tauri v2 desktop packaging & source inspector in the sidebar."
                          }
                          align="start"
                        />
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.developerMode)}
                        onChange={(e) => setDraft({ ...draft, developerMode: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)] shrink-0"
                      />
                    </label>

                    {onCheckUpdates && (
                      <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <ArrowUpCircle className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[var(--fl-text)] truncate">
                              {locale === "ar" ? "إصدار البرنامج والتحديثات" : "Application Version & Updates"}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-[var(--fl-sub)]" dir="ltr">
                              FluxGet v{APP_VERSION}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onCheckUpdates();
                          }}
                          className="fl-focus shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                        >
                          {locale === "ar" ? "التحقق من التحديثات" : "Check for Updates"}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fl-text)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.proxyEnabled}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            proxyEnabled: e.target.checked,
                            proxyType: e.target.checked && draft.proxyType === "None" ? "HTTP" : draft.proxyType,
                          })
                        }
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تفعيل الوكيل (Proxy)" : "Enable Proxy"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs text-[var(--fl-sub)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.systemProxyPac}
                        onChange={(e) => setDraft({ ...draft, systemProxyPac: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "قراءة وكيل النظام وملفات PAC" : "Use System Proxy / PAC"}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Proxy Type</label>
                      <select
                        value={draft.proxyType}
                        onChange={(e) => setDraft({ ...draft, proxyType: e.target.value as ProxyType })}
                        className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      >
                        <option value="None">None</option>
                        <option value="HTTP">HTTP</option>
                        <option value="SOCKS5">SOCKS5</option>
                        <option value="PAC">PAC Auto-Config</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Host</label>
                      <input
                        type="text"
                        value={draft.proxyHost}
                        onChange={(e) => setDraft({ ...draft, proxyHost: e.target.value })}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Port</label>
                      <input
                        type="number"
                        value={draft.proxyPort}
                        onChange={(e) => setDraft({ ...draft, proxyPort: Number(e.target.value) || 8080 })}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  </div>

                  {(draft.systemProxyPac || draft.proxyType === "PAC") && (
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">PAC Script URL</label>
                      <input
                        type="url"
                        value={draft.pacUrl}
                        onChange={(e) => setDraft({ ...draft, pacUrl: e.target.value })}
                        placeholder="http://wpad.corp.local/wpad.dat"
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  )}

                  <div className="pt-2 border-t border-[var(--fl-stroke)] space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fl-text)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.proxyAuthEnabled}
                          onChange={(e) => setDraft({ ...draft, proxyAuthEnabled: e.target.checked })}
                          className="rounded accent-[var(--fl-accent)]"
                        />
                        <span>Authentication</span>
                      </label>

                      <select
                        value={draft.proxyAuthMethod}
                        onChange={(e) => setDraft({ ...draft, proxyAuthMethod: e.target.value as AuthMethod })}
                        className="fl-focus px-3 py-1.5 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      >
                        <option value="Basic">Basic</option>
                        <option value="Digest">Digest</option>
                        <option value="NTLM">NTLM (DOMAIN\user)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Username</label>
                        <input
                          type="text"
                          value={draft.proxyUsername}
                          onChange={(e) => setDraft({ ...draft, proxyUsername: e.target.value })}
                          placeholder="DOMAIN\user"
                          className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Password</label>
                        <input
                          type="password"
                          value={draft.proxyPassword}
                          onChange={(e) => setDraft({ ...draft, proxyPassword: e.target.value })}
                          placeholder="••••••••"
                          className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        />
                      </div>
                    </div>

                    {isNtlmOverloaded && (
                      <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-600 dark:text-amber-300 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{t.ntlmWarning}</span>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--fl-stroke)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="fl-focus px-4 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--fl-accent)] text-[var(--fl-accent)] hover:bg-[var(--fl-accent-soft)] cursor-pointer transition"
                >
                  {t.apply}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                >
                  {t.ok}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
