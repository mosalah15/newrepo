import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CopyPlus, FileWarning, FolderSearch, RefreshCw, X } from "lucide-react";
import { Locale } from "../types/app";
import { formatBytes } from "../utils/formatters";

export interface DuplicateFilePromptData {
  fileName: string;
  savePath: string;
  existingSizeBytes: number;
  suggestedFileName: string;
  suggestedSavePath: string;
  isTorrent?: boolean;
}

interface DuplicateFileModalProps {
  locale: Locale;
  prompt: DuplicateFilePromptData | null;
  onCancel: () => void;
  onAutoRename: () => void;
  onOverwrite: () => void;
}

export const DuplicateFileModal: React.FC<DuplicateFileModalProps> = ({
  locale,
  prompt,
  onCancel,
  onAutoRename,
  onOverwrite,
}) => {
  useEffect(() => {
    if (!prompt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prompt, onCancel]);

  if (!prompt) return null;

  const isAr = locale === "ar";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ type: "spring", stiffness: 440, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
            <div className="flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-semibold">
                {isAr ? "تنبيه: الملف موجود مسبقاً" : "File Already Exists"}
              </h3>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <p className="text-[var(--fl-text)] leading-relaxed">
              {isAr
                ? "يوجد ملف أو مجلد بنفس الاسم في مسار الحفظ بالفعل. كيف تريد المتابعة؟"
                : "A file or folder with the same name already exists in the destination. How would you like to proceed?"}
            </p>

            <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
                  {prompt.fileName}
                </span>
                {prompt.existingSizeBytes > 0 && (
                  <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
                    {formatBytes(prompt.existingSizeBytes)}
                  </span>
                )}
              </div>
              <div className="text-[10.5px] font-mono-tabular text-[var(--fl-sub)] truncate" dir="ltr">
                {prompt.savePath}
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[var(--fl-accent)]/25 bg-[var(--fl-accent-soft)] px-3 py-2 text-[11px] text-[var(--fl-text)]">
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0 mt-0.5" />
              <span className="min-w-0 leading-relaxed">
                {isAr ? "عند اختيار حفظ بنسخة جديدة سيُحفظ باسم: " : "Auto-rename will save as: "}
                <strong className="font-mono-tabular" dir="auto">
                  {prompt.suggestedFileName}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--fl-stroke)]">
              {window.electronRealm?.openContainingFolder ? (
                <button
                  type="button"
                  onClick={() => {
                    window.electronRealm?.openContainingFolder?.(prompt.savePath).catch(() => {});
                  }}
                  className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer transition"
                >
                  <FolderSearch className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                  <span>{isAr ? "عرض الموجود" : "Show Existing"}</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="fl-focus px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={onOverwrite}
                  className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 font-semibold cursor-pointer transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? "استبدال القديم" : "Overwrite"}</span>
                </button>
                <button
                  type="button"
                  onClick={onAutoRename}
                  className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white font-semibold cursor-pointer transition"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  <span>{isAr ? "حفظ بنسخة جديدة" : "Save Copy"}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
