import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, X } from "lucide-react";
import { UI_COPY } from "../i18n/translations";
import { DownloadTask, Locale } from "../types/app";
import { formatBytes } from "../utils/formatters";

interface PropertiesModalProps {
  locale: Locale;
  task: DownloadTask | null;
  onClose: () => void;
  onSaveProperties: (
    taskId: string,
    updates: {
      url: string;
      fileName: string;
      connections: number;
      bandwidthLimitKbps: number;
      referer?: string;
    },
    autoResume: boolean
  ) => void;
}

export const PropertiesModal: React.FC<PropertiesModalProps> = ({
  locale,
  task,
  onClose,
  onSaveProperties,
}) => {
  const t = UI_COPY[locale];
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [connections, setConnections] = useState(16);
  const [bandwidth, setBandwidth] = useState(0);
  const [referer, setReferer] = useState("");

  const lastTaskIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    const nextId = task?._id ?? null;
    if (task && lastTaskIdRef.current !== nextId) {
      setUrl(task.url);
      setFileName(task.fileName);
      setConnections(task.connections);
      setBandwidth(task.bandwidthLimitKbps);
      setReferer(task.referer || "");
    }
    lastTaskIdRef.current = nextId;
  }, [task]);

  const handleSubmit = (autoResume: boolean) => {
    if (!task || !url.trim()) return;
    onSaveProperties(
      task._id,
      {
        url: url.trim(),
        fileName: fileName.trim() || task.fileName,
        connections: Math.max(1, Math.min(32, connections)),
        bandwidthLimitKbps: Math.max(0, bandwidth),
        referer: referer.trim() || undefined,
      },
      autoResume
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {task && (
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
            className="w-full max-w-lg rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <h2 className="text-sm font-semibold">{t.properties}</h2>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {task.status === "error_410" && (
                <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-500 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">HTTP 410 Gone</p>
                    <p>{t.expiredLinkHint}</p>
                  </div>
                </div>
              )}

              <div className="text-xs text-[var(--fl-sub)] font-mono-tabular">
                {locale === "ar" ? "المحفوظ حالياً:" : "Saved segments:"}{" "}
                <span className="font-semibold text-[var(--fl-text)]">
                  {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                  {t.replaceUrl}
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {locale === "ar" ? "اسم الملف" : "File Name"}
                  </label>
                  <input
                    type="text"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Referer</label>
                  <input
                    type="text"
                    value={referer}
                    onChange={(e) => setReferer(e.target.value)}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {t.maxConnections}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={connections}
                    onChange={(e) => setConnections(Number(e.target.value))}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {t.limitBandwidth}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bandwidth}
                    onChange={(e) => setBandwidth(Number(e.target.value))}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>
              </div>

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
                  onClick={() => handleSubmit(false)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--fl-accent)] text-[var(--fl-accent)] hover:bg-[var(--fl-accent-soft)] cursor-pointer transition"
                >
                  {t.ok}
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                >
                  {t.ok} & {t.resume}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
