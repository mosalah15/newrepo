import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Chrome, Compass, ExternalLink, FolderOpen, Globe, Magnet, Pause, Play, ShieldBan, Wifi, WifiOff, X } from "lucide-react";
import { UI_COPY } from "../i18n/translations";
import { Locale } from "../types/app";
import { InfoHint } from "./InfoHint";

interface BrowsersModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
  wsConnected: boolean;
  localPort10007Active: boolean;
  bridgePort?: number | null;
  interceptionPaused: boolean;
  onToggleInterceptionPaused: () => void;
  onOneClickExcludeSite: (domain: string) => void;
}

export const BrowsersModal: React.FC<BrowsersModalProps> = ({
  locale,
  isOpen,
  onClose,
  wsConnected,
  localPort10007Active,
  bridgePort,
  interceptionPaused,
  onToggleInterceptionPaused,
  onOneClickExcludeSite,
}) => {
  const t = UI_COPY[locale];
  const [excludeDomain, setExcludeDomain] = useState("");
  const [magnetStatus, setMagnetStatus] = useState<{
    isDefault: boolean;
    currentHandler: string;
    hasUserChoiceLock: boolean;
    needsWindowsDefaultPick?: boolean;
  } | null>(null);
  const [magnetBusy, setMagnetBusy] = useState(false);

  useEffect(() => {
    if (!isOpen || !window.electronRealm?.checkMagnetHandler) return;
    let active = true;
    window.electronRealm
      .checkMagnetHandler()
      .then((res) => {
        if (active && res) setMagnetStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleSetMagnetDefault = async () => {
    if (!window.electronRealm?.registerMagnetHandler) return;
    setMagnetBusy(true);
    try {
      const res = await window.electronRealm.registerMagnetHandler();
      if (res) setMagnetStatus(res);
    } finally {
      setMagnetBusy(false);
    }
  };

  const browsers = [
    {
      name: "Google Chrome / Chromium (Brave, Opera, Vivaldi)",
      version: "Manifest V3 · /browser-extension",
      href: "https://chromewebstore.google.com/",
      icon: <Chrome className="w-5 h-5 text-[var(--fl-accent)]" />,
    },
    {
      name: "Mozilla Firefox",
      version: "WebExtension · /browser-extension",
      href: "https://addons.mozilla.org/",
      icon: <Compass className="w-5 h-5 text-amber-500" />,
    },
    {
      name: "Microsoft Edge",
      version: "Edge Add-ons · Manifest V3",
      href: "https://microsoftedge.microsoft.com/addons/",
      icon: <Globe className="w-5 h-5 text-emerald-500" />,
    },
  ];

  const handleExcludeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = excludeDomain.trim().replace(/^https?:\/\//i, "").split("/")[0];
    if (!cleaned) return;
    onOneClickExcludeSite(cleaned);
    setExcludeDomain("");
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
            className="w-full max-w-2xl rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">{t.browsers}</h2>
                <InfoHint
                  text={
                    locale === "ar"
                      ? "تثبيت إضافة المتصفح لالتقاط روابط التنزيل تلقائياً عبر الجسر المحلي."
                      : "Connect browser extensions to intercept download links via the local WebSocket bridge."
                  }
                  side="bottom"
                  align="start"
                />
              </div>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Live Bridge Status & Interception Toggle */}
              <div className="rounded-xl border border-[var(--fl-stroke)] p-3.5 bg-[var(--fl-card)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {wsConnected ? (
                    <Wifi className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-[var(--fl-text)]">
                    {wsConnected ? t.wsConnected : locale === "ar" ? "جسر الإضافة غير متصل" : "Bridge Disconnected"}
                  </span>
                  <InfoHint
                    text={`ws://127.0.0.1:${bridgePort || 10007}/download (${localPort10007Active || wsConnected ? "Ready" : "Standby"})`}
                    side="bottom"
                    align="start"
                  />
                </div>

                <button
                  type="button"
                  onClick={onToggleInterceptionPaused}
                  className={`fl-focus inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    interceptionPaused
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "bg-amber-600 hover:bg-amber-700 text-white"
                  }`}
                >
                  {interceptionPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>
                    {interceptionPaused
                      ? locale === "ar"
                        ? "استئناف الالتقاط"
                        : "Resume Interception"
                      : locale === "ar"
                      ? "إيقاف مؤقت"
                      : "Pause Interception"}
                  </span>
                </button>
              </div>

              {/* Supported Browsers */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--fl-sub)]">
                    {locale === "ar" ? "إضافات المتصفحات" : "Browser Extensions"}
                  </h3>
                  {window.electronRealm?.openExtensionFolder && (
                    <button
                      type="button"
                      onClick={() => window.electronRealm?.openExtensionFolder?.()}
                      className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                      <span>{locale === "ar" ? "فتح مجلد الإضافة" : "Open Extension Folder"}</span>
                    </button>
                  )}
                </div>
                <div className="divide-y divide-[var(--fl-stroke)] rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                  {browsers.map((b) => (
                    <div key={b.name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {b.icon}
                        <span className="font-medium text-[var(--fl-text)] truncate">{b.name}</span>
                      </div>
                      <a
                        href={b.href}
                        target="_blank"
                        rel="noreferrer"
                        className="fl-focus px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] font-medium text-[var(--fl-text)] whitespace-nowrap transition"
                      >
                        {locale === "ar" ? "المتجر" : "Store"}
                      </a>
                    </div>
                  ))}
                </div>
              </div>

              {/* Magnet & .torrent Protocol Association */}
              <div className="rounded-xl border border-[var(--fl-stroke)] p-4 bg-[var(--fl-card)]/60 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Magnet className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--fl-text)]">
                        {locale === "ar"
                          ? "روابط Magnet وملفات .torrent"
                          : "Magnet Links & .torrent Association"}
                      </div>
                      <div className="text-[11px] text-[var(--fl-sub)]">
                        {magnetStatus?.isDefault
                          ? locale === "ar"
                            ? "FluxGet هو البرنامج الافتراضي لفتح روابط التورنت."
                            : "FluxGet is registered as the default handler."
                          : magnetStatus?.currentHandler
                          ? locale === "ar"
                            ? `مرتبط حالياً بـ: ${magnetStatus.currentHandler} — إضافة المتصفح تلتقط نقرات Magnet تلقائياً عند تشغيل FluxGet.`
                            : `Currently set to ${magnetStatus.currentHandler} — browser extension still routes clicks to FluxGet.`
                          : locale === "ar"
                          ? "اجعل FluxGet يفتح روابط Magnet وملفات .torrent مباشرة بدل أي برنامج آخر."
                          : "Route magnet: links and .torrent files directly into FluxGet."}
                      </div>
                    </div>
                  </div>

                  {window.electronRealm?.registerMagnetHandler && (
                    <div className="flex items-center gap-2 shrink-0">
                      {magnetStatus?.isDefault ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-500 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{locale === "ar" ? "مُفعّل" : "Default"}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={magnetBusy}
                          onClick={handleSetMagnetDefault}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white disabled:opacity-50 cursor-pointer transition"
                        >
                          <Magnet className="w-3.5 h-3.5" />
                          <span>
                            {locale === "ar" ? "تعيين كافتراضي" : "Set as Default"}
                          </span>
                        </button>
                      )}
                      {magnetStatus?.needsWindowsDefaultPick &&
                        window.electronRealm?.openDefaultAppsSettings && (
                          <button
                            type="button"
                            onClick={() => window.electronRealm?.openDefaultAppsSettings?.()}
                            className="fl-focus inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>
                              {locale === "ar" ? "تطبيقات ويندوز الافتراضية" : "Windows Default Apps"}
                            </span>
                          </button>
                        )}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Domain Exclusion */}
              <form
                onSubmit={handleExcludeSubmit}
                className="rounded-xl border border-[var(--fl-stroke)] p-4 bg-[var(--fl-card)]/60 space-y-2.5"
              >
                <div className="text-xs font-semibold text-[var(--fl-text)]">
                  {locale === "ar" ? "استبعاد موقع من اعتراض المتصفح" : "Quick Exclude Domain from Interception"}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={excludeDomain}
                    onChange={(e) => setExcludeDomain(e.target.value)}
                    placeholder="example.com"
                    className="fl-focus flex-1 px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!excludeDomain.trim()}
                    className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] disabled:opacity-50 text-[var(--fl-text)] cursor-pointer transition"
                  >
                    <ShieldBan className="w-3.5 h-3.5 text-rose-500" />
                    <span>{locale === "ar" ? "استبعاد" : "Exclude"}</span>
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
