import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { DownloadTask, Locale } from "../types/app";
import { formatBytes } from "../utils/formatters";

interface DeleteTaskModalProps {
  locale: Locale;
  task: DownloadTask | null;
  onClose: () => void;
  onConfirmDelete: (task: DownloadTask, deleteFromDisk: boolean) => void;
}

export const DeleteTaskModal: React.FC<DeleteTaskModalProps> = ({
  locale,
  task,
  onClose,
  onConfirmDelete,
}) => {
  const [deleteFromDisk, setDeleteFromDisk] = useState(false);

  useEffect(() => {
    setDeleteFromDisk(false);
  }, [task?._id]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const isAr = locale === "ar";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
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
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-semibold">
                {isAr ? "تأكيد حذف المهمة" : "Confirm Delete Task"}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <p className="text-[var(--fl-text)] leading-relaxed">
              {isAr
                ? "هل أنت متأكد من حذف هذا التنزيل من القائمة؟"
                : "Are you sure you want to remove this download from the list?"}
            </p>

            <div className="rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
                  {task.fileName}
                </span>
                {task.totalBytes > 0 && (
                  <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
                    {formatBytes(task.totalBytes)}
                  </span>
                )}
              </div>
              <div className="text-[10.5px] font-mono-tabular text-[var(--fl-sub)] truncate" dir="ltr">
                {task.savePath}
              </div>
            </div>

            <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/10 transition-colors cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deleteFromDisk}
                onChange={(e) => setDeleteFromDisk(e.target.checked)}
                className="rounded accent-rose-500 cursor-pointer"
              />
              <span className="text-[11.5px] font-medium text-[var(--fl-text)]">
                {isAr
                  ? "حذف الملف المحمّل من الجهاز أيضاً"
                  : "Also delete downloaded file from disk"}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--fl-stroke)]">
              <button
                type="button"
                onClick={onClose}
                className="fl-focus px-3.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => onConfirmDelete(task, deleteFromDisk)}
                className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? "حذف" : "Delete"}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
