import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileOutput,
  Folder,
  FolderSearch,
  FolderTree,
  Gauge,
  Loader2,
  Magnet,
  Minimize2,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  Square,
  X,
} from "lucide-react";
import { buildTaskSavePath, classifyFileCategory } from "../db/realmDatabase";
import { probeRemoteUrl } from "../engine/downloadEngine";
import { CATEGORY_LABELS } from "../i18n/translations";
import { AppSettings, DownloadTask, Locale, TorrentFileEntry } from "../types/app";
import {
  extractReadableUrlFilename,
  formatBytes,
  formatEta,
  formatSpeed,
  isHashOrGenericFilename,
  parseSegmentsSafely,
} from "../utils/formatters";
import { base64ToArrayBuffer, parseTorrentBuffer } from "../utils/torrentParser";
import { TorrentFileTreePicker } from "./TorrentFileTree";
import { CAT_ICON } from "./fluent/FluentNav";
import { ST_COLOR } from "./fluent/FluentTransfers";

export interface IncomingPromptItem {
  url: string;
  fileName?: string;
  referer?: string;
  mimeType?: string;
  totalBytes?: number;
  cookiesJson?: string;
  headersJson?: string;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  formatId?: string;
  isAudioOnly?: boolean;
  isHls?: boolean;
}

export interface UnifiedMiniWindowShellProps {
  standalone?: boolean;
  locale: Locale;
  phase?: "start" | "progress" | "complete";
  title: string;
  minimized: boolean;
  onToggleMinimize: () => void;
  onClose: () => void;
  closeTitle?: string;
  leading?: React.ReactNode;
  minimizedPreview?: string;
  headerExtra?: React.ReactNode;
  subHeader?: React.ReactNode;
  widthClass?: string;
  children: React.ReactNode;
}

export const UnifiedMiniWindowShell: React.FC<UnifiedMiniWindowShellProps> = ({
  standalone = false,
  locale,
  phase,
  title,
  minimized,
  onToggleMinimize,
  onClose,
  closeTitle,
  leading,
  minimizedPreview,
  headerExtra,
  subHeader,
  widthClass = "w-[388px]",
  children,
}) => {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const lastResizeSigRef = useRef("");

  useEffect(() => {
    if (!standalone) return;
    const targetW = widthClass.includes("420") ? 420 : 388;
    if (minimized) {
      const sig = `${targetW}x44`;
      if (lastResizeSigRef.current !== sig) {
        lastResizeSigRef.current = sig;
        window.electronRealm?.resizePopupDialog?.("mini", targetW, 44, true).catch(() => {});
      }
      return;
    }

    const el = shellRef.current;
    if (!el) return;

    const syncSize = () => {
      const measuredH = Math.ceil(el.getBoundingClientRect().height);
      if (!Number.isFinite(measuredH) || measuredH <= 0) return;
      const clampedH = Math.max(44, Math.min(620, measuredH));
      const sig = `${targetW}x${clampedH}`;
      if (lastResizeSigRef.current === sig) return;
      lastResizeSigRef.current = sig;
      window.electronRealm?.resizePopupDialog?.("mini", targetW, clampedH, true).catch(() => {});
    };

    syncSize();
    const rafId = window.requestAnimationFrame(syncSize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(syncSize);
      ro.observe(el);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [standalone, minimized, phase, widthClass]);

  const inner = (
    <>
      <div
        data-tauri-drag-region={standalone ? true : undefined}
        onMouseDown={
          standalone
            ? (e) => {
                if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
                  window.electronRealm?.startDragging?.();
                }
              }
            : undefined
        }
        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--fl-card)] border-b border-[var(--fl-stroke)] shrink-0 ${
          standalone ? "cursor-move select-none" : ""
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 pointer-events-none">
          {leading}
          <span className="text-xs font-semibold truncate" dir="auto">
            {title}
          </span>
          {minimized && minimizedPreview && (
            <span className="text-[11px] text-[var(--fl-sub)] truncate max-w-[140px]" dir="auto">
              {minimizedPreview}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {headerExtra}
          <button
            type="button"
            onClick={onToggleMinimize}
            title={
              minimized
                ? locale === "ar"
                  ? "توسيع"
                  : "Expand"
                : locale === "ar"
                ? "تصغير"
                : "Minimize"
            }
            aria-label={
              minimized
                ? locale === "ar"
                  ? "توسيع"
                  : "Expand"
                : locale === "ar"
                ? "تصغير"
                : "Minimize"
            }
            className="fl-focus p-1 rounded-md text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
          >
            {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title={closeTitle || (locale === "ar" ? "إغلاق" : "Close")}
            aria-label={closeTitle || (locale === "ar" ? "إغلاق" : "Close")}
            className="fl-focus p-1 rounded-md text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!minimized && subHeader}

      {!minimized && (
        <div
          className={`${
            standalone ? "min-h-0 overflow-y-auto max-h-[576px]" : "flex-1 min-h-0 overflow-y-auto"
          } p-3.5 space-y-2.5 text-xs`}
        >
          {children}
        </div>
      )}
    </>
  );

  if (standalone) {
    return (
      <div
        ref={shellRef}
        data-testid="unified-mini-window"
        data-phase={phase}
        className="fl-root mx-root mx-modal-surface fl-acrylic fl-glass-shell w-full max-h-screen flex flex-col rounded-xl border border-[var(--fl-stroke)] text-[var(--fl-text)] overflow-hidden"
      >
        {inner}
      </div>
    );
  }

  return (
    <motion.div
      data-testid="unified-mini-window"
      data-phase={phase}
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.96 }}
      transition={{ duration: 0.18 }}
      className={`${widthClass} max-w-full pointer-events-auto rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden flex flex-col`}
    >
      {inner}
    </motion.div>
  );
};

interface IdmStartDialogProps {
  locale: Locale;
  item: IncomingPromptItem | null;
  settings: AppSettings;
  standalone?: boolean;
  onClose: () => void;
  onConfirm: (
    params: IncomingPromptItem & {
      fileName: string;
      totalBytes: number;
      mode: "real" | "simulated";
      acceptRanges?: boolean;
    },
    startImmediately: boolean
  ) => void;
}

export const IdmStartDialog: React.FC<IdmStartDialogProps> = ({
  locale,
  item,
  settings,
  standalone = false,
  onClose,
  onConfirm,
}) => {
  const [fileName, setFileName] = useState("");
  const [probedSize, setProbedSize] = useState(0);
  const [acceptRanges, setAcceptRanges] = useState(false);
  const [probedMime, setProbedMime] = useState<string | undefined>(undefined);
  const [probing, setProbing] = useState(false);
  const [mode, setMode] = useState<"real" | "simulated">("real");

  const [torrentFiles, setTorrentFiles] = useState<TorrentFileEntry[]>([]);
  const [selectedFileIndexes, setSelectedFileIndexes] = useState<number[]>([]);
  const [torrentBase64, setTorrentBase64] = useState<string | undefined>(undefined);
  const [torrentInfoHash, setTorrentInfoHash] = useState<string | undefined>(undefined);
  const [torrentTrackersJson, setTorrentTrackersJson] = useState<string | undefined>(undefined);
  const [loadingTorrentMeta, setLoadingTorrentMeta] = useState(false);
  const [torrentMetaError, setTorrentMetaError] = useState("");

  const userEditedNameRef = useRef(false);

  const [minimized, setMinimized] = useState(false);
  const minimizedRef = useRef(false);
  useEffect(() => {
    if (!standalone) return;
    if (!minimized && !minimizedRef.current) return;
    minimizedRef.current = minimized;
    const fullW = torrentFiles.length > 0 ? 420 : 388;
    const fullH = torrentFiles.length > 0 ? 540 : 390;
    window.electronRealm
      ?.resizePopupDialog?.("start", fullW, minimized ? 44 : fullH, true)
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimized, standalone]);
  const activeUrlRef = useRef("");

  useEffect(() => {
    if (!item) return;
    activeUrlRef.current = item.url;
    userEditedNameRef.current = false;

    const urlReadable = extractReadableUrlFilename(item.url);
    const derived =
      item.fileName && !isHashOrGenericFilename(item.fileName)
        ? item.fileName
        : urlReadable && !isHashOrGenericFilename(urlReadable)
        ? urlReadable
        : item.fileName || urlReadable || `download_${Date.now()}.bin`;

    setFileName(derived);
    setProbedSize(item.totalBytes || 0);
    setProbedMime(item.mimeType);
    setAcceptRanges(false);
    setMode("real");

    let initialFiles: TorrentFileEntry[] = [];
    if (item.torrentFilesJson) {
      try {
        const parsed = JSON.parse(item.torrentFilesJson);
        if (Array.isArray(parsed)) {
          initialFiles = parsed.map((f: TorrentFileEntry, idx: number) => ({
            ...f,
            index: f.index ?? idx + 1,
          }));
        }
      } catch {
        initialFiles = [];
      }
    }
    setTorrentFiles(initialFiles);

    let initialSelected: number[] = initialFiles.map((f, idx) => f.index ?? idx + 1);
    if (item.torrentSelectedFilesJson) {
      try {
        const parsedSel = JSON.parse(item.torrentSelectedFilesJson);
        if (Array.isArray(parsedSel)) {
          initialSelected = parsedSel.filter((n: unknown) => typeof n === "number");
        }
      } catch {
        // keep all selected
      }
    }
    setSelectedFileIndexes(initialSelected);
    setTorrentBase64(item.torrentBase64);
    setTorrentInfoHash(item.torrentInfoHash);
    setTorrentTrackersJson(item.torrentTrackersJson);
    setLoadingTorrentMeta(false);
    setTorrentMetaError("");
    setMinimized(false);
    minimizedRef.current = false;

    if (standalone) {
      window.electronRealm
        ?.resizePopupDialog?.("start", initialFiles.length > 0 ? 420 : 388, initialFiles.length > 0 ? 540 : 390, true)
        .catch(() => {});
    }

    const isManifestStream =
      Boolean(item.isHls) ||
      Boolean(item.formatId) ||
      /\.(m3u8|mpd)(\?|$)/i.test(item.url);

    const shouldProbe =
      !item.isTorrent &&
      !isManifestStream &&
      /^https?:\/\//i.test(item.url) &&
      (!item.totalBytes ||
        item.totalBytes <= 0 ||
        isHashOrGenericFilename(item.fileName) ||
        isHashOrGenericFilename(derived));

    if (shouldProbe) {
      let active = true;
      setProbing(true);
      probeRemoteUrl(item.url, item.referer, item.cookiesJson, item.headersJson)
        .then((res) => {
          if (!active || !res.ok) return;
          if (
            !userEditedNameRef.current &&
            res.fileName &&
            !isHashOrGenericFilename(res.fileName) &&
            (!item.fileName ||
              isHashOrGenericFilename(item.fileName) ||
              isHashOrGenericFilename(derived) ||
              !/\.[a-z0-9]{1,8}$/i.test(derived))
          ) {
            setFileName(res.fileName);
          }
          if (res.totalBytes > 0) setProbedSize(res.totalBytes);
          if (res.contentType) setProbedMime(res.contentType);
          setAcceptRanges(res.acceptRanges);
          setMode("real");
        })
        .finally(() => {
          if (active) setProbing(false);
        });
      return () => {
        active = false;
      };
    } else {
      setProbing(false);
    }
  }, [item, standalone]);

  const handleBrowseTorrentFiles = async () => {
    if (!item || !window.electronRealm?.fetchTorrentMetadata) return;
    const reqUrl = item.url;
    setLoadingTorrentMeta(true);
    setTorrentMetaError("");
    try {
      const res = await window.electronRealm.fetchTorrentMetadata(reqUrl);
      if (activeUrlRef.current !== reqUrl) return;
      if (!res.ok || !res.torrentBase64) {
        setTorrentMetaError(
          res.error ||
            (locale === "ar"
              ? "تعذر جلب قائمة ملفات التورنت — يمكنك بدء التحميل مباشرة"
              : "Could not fetch torrent file list — you can still start downloading")
        );
        return;
      }

      const buf = base64ToArrayBuffer(res.torrentBase64);
      const parsed = await parseTorrentBuffer(buf, fileName || "torrent");
      if (activeUrlRef.current !== reqUrl) return;

      setTorrentBase64(res.torrentBase64);
      setTorrentInfoHash(parsed.infoHash || torrentInfoHash);
      if (parsed.trackers.length > 0) {
        setTorrentTrackersJson(JSON.stringify(parsed.trackers));
      }
      if (!userEditedNameRef.current && parsed.name && !isHashOrGenericFilename(parsed.name)) {
        setFileName(parsed.name);
      }
      if (parsed.totalSize > 0) {
        setProbedSize(parsed.totalSize);
      }
      setTorrentFiles(parsed.files);
      setSelectedFileIndexes(parsed.files.map((f, idx) => f.index ?? idx + 1));

      if (standalone && parsed.files.length > 0 && !minimizedRef.current) {
        window.electronRealm?.resizePopupDialog?.("start", 420, 540, true).catch(() => {});
      }
    } catch (err) {
      setTorrentMetaError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingTorrentMeta(false);
    }
  };

  if (!item) return null;

  const category = item.isTorrent ? "Other" : classifyFileCategory(fileName || "file.bin", probedMime);
  const savePath = buildTaskSavePath(
    settings.downloadDir,
    category,
    fileName || "file.bin",
    settings.organizeByCategory ?? true
  );
  const CatIcon = item.isTorrent ? Magnet : CAT_ICON[category];
  const noTorrentFilesSelected = torrentFiles.length > 0 && selectedFileIndexes.length === 0;

  const confirmPayload = (startImmediately: boolean) => {
    onConfirm(
      {
        ...item,
        fileName: fileName.trim() || "download.bin",
        totalBytes: probedSize,
        mimeType: probedMime,
        mode,
        acceptRanges,
        torrentInfoHash,
        torrentTrackersJson,
        torrentFilesJson: torrentFiles.length > 0 ? JSON.stringify(torrentFiles) : item.torrentFilesJson,
        torrentSelectedFilesJson:
          torrentFiles.length > 0
            ? selectedFileIndexes.length < torrentFiles.length
              ? JSON.stringify(selectedFileIndexes)
              : undefined
            : item.torrentSelectedFilesJson,
        torrentBase64: torrentBase64 || item.torrentBase64,
      },
      startImmediately
    );
  };

  return (
    <UnifiedMiniWindowShell
      standalone={standalone}
      locale={locale}
      title={locale === "ar" ? "معلومات التنزيل" : "Download File Info"}
      minimized={minimized}
      onToggleMinimize={() => setMinimized((m) => !m)}
      onClose={onClose}
      leading={<CatIcon className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />}
      minimizedPreview={fileName}
      widthClass={torrentFiles.length > 0 ? "w-[420px]" : "w-[388px]"}
      headerExtra={
        probedSize > 0 ? (
          <span className="text-[11px] font-mono-tabular font-semibold text-[var(--fl-sub)]">
            {formatBytes(probedSize)}
          </span>
        ) : undefined
      }
    >
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--fl-sub)]">
        <span className="px-2 py-0.5 rounded bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
          {item.isTorrent ? "BitTorrent" : CATEGORY_LABELS[category][locale]}
        </span>
        <span className={probedSize > 0 && !probing ? "font-mono-tabular" : ""}>
          {probing
            ? locale === "ar"
              ? "جاري الفحص..."
              : "Probing..."
            : probedSize > 0
            ? formatBytes(probedSize)
            : locale === "ar"
            ? "الحجم تلقائي"
            : "Auto size"}
        </span>
      </div>

      <div>
        <label className="block text-[11px] text-[var(--fl-sub)] mb-1">
          {item.isTorrent
            ? locale === "ar"
              ? "اسم التورنت (مجلد الحفظ)"
              : "Torrent Name (Save Folder)"
            : locale === "ar"
            ? "الاسم"
            : "File"}
        </label>
        <input
          type="text"
          value={fileName}
          onChange={(e) => {
            userEditedNameRef.current = true;
            setFileName(e.target.value);
          }}
          className="fl-focus w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] outline-none"
        />
      </div>

      <div
        className="text-[11px] font-mono-tabular text-[var(--fl-sub)] truncate bg-[var(--fl-card)] px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)]"
        dir="ltr"
      >
        {item.url}
      </div>

      <div className="flex items-center gap-2 text-[11px] text-[var(--fl-sub)]">
        <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--fl-accent)]" />
        <span className="truncate font-mono-tabular" dir="ltr">
          {savePath}
        </span>
      </div>

      {item.isTorrent && (
        <div className="space-y-2 pt-1">
          {torrentFiles.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
              <span className="text-[11px] text-[var(--fl-sub)]">
                {locale === "ar"
                  ? "تصفح مجلدات التورنت لاختيار ملفات محددة قبل التحميل"
                  : "Browse torrent contents to select specific files"}
              </span>
              {window.electronRealm?.fetchTorrentMetadata && (
                <button
                  type="button"
                  disabled={loadingTorrentMeta}
                  onClick={handleBrowseTorrentFiles}
                  className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer disabled:opacity-60"
                >
                  {loadingTorrentMeta ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--fl-accent)]" />
                  ) : (
                    <FolderTree className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                  )}
                  <span>
                    {loadingTorrentMeta
                      ? locale === "ar"
                        ? "جاري جلب البيانات..."
                        : "Fetching..."
                      : locale === "ar"
                      ? "تصفح الملفات"
                      : "Browse Files"}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <TorrentFileTreePicker
              locale={locale}
              files={torrentFiles}
              selectedIndexes={selectedFileIndexes}
              onChangeSelected={setSelectedFileIndexes}
              maxHeightClass="max-h-40"
            />
          )}
          {torrentMetaError && (
            <p className="text-[11px] text-rose-500">{torrentMetaError}</p>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[var(--fl-stroke)]">
        <button
          type="button"
          onClick={onClose}
          className="fl-focus px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] cursor-pointer transition"
        >
          {locale === "ar" ? "إلغاء" : "Cancel"}
        </button>
        <button
          type="button"
          disabled={noTorrentFilesSelected}
          onClick={() => confirmPayload(false)}
          className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Clock className="w-3 h-3 text-[var(--fl-sub)]" />
          <span>{locale === "ar" ? "لاحقاً" : "Later"}</span>
        </button>
        <button
          type="button"
          disabled={noTorrentFilesSelected}
          onClick={() => confirmPayload(true)}
          className="fl-focus inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[11px] font-semibold cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="w-3 h-3" />
          <span>{locale === "ar" ? "بدء التحميل" : "Start Download"}</span>
        </button>
      </div>
    </UnifiedMiniWindowShell>
  );
};

interface IdmProgressWindowProps {
  locale: Locale;
  tasks: DownloadTask[];
  focusedTaskId: string | null;
  visible: boolean;
  standalone?: boolean;
  onSelectTask: (id: string) => void;
  onClose: () => void;
  onPauseTask: (task: DownloadTask) => void;
  onResumeTask: (task: DownloadTask) => void;
  onCancelTask: (task: DownloadTask) => void;
  onUpdateSpeedCap: (taskId: string, capKbps: number, connections: number) => void;
}

export const IdmProgressWindow: React.FC<IdmProgressWindowProps> = ({
  locale,
  tasks,
  focusedTaskId,
  visible,
  standalone = false,
  onSelectTask,
  onClose,
  onPauseTask,
  onResumeTask,
  onCancelTask,
  onUpdateSpeedCap,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [capInput, setCapInput] = useState(0);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const lastHeightRef = useRef<number | null>(null);

  const activeTask =
    tasks.find((t) => t._id === focusedTaskId) ||
    tasks.find((t) => t.status === "downloading") ||
    tasks[0] ||
    null;

  useEffect(() => {
    if (activeTask) {
      setCapInput(activeTask.bandwidthLimitKbps);
    }
    setConfirmingCancel(false);
  }, [activeTask?._id, activeTask?.bandwidthLimitKbps]);

  useEffect(() => {
    if (activeTask?.status === "complete") {
      setConfirmingCancel(false);
    }
  }, [activeTask?.status]);

  const activeListCount = activeTask
    ? tasks.filter((t) => t.status === "downloading" || t._id === activeTask._id).length
    : 0;

  useEffect(() => {
    if (!standalone) return;
    const baseHeight = activeListCount > 1 ? 286 : 252;
    const targetHeight = minimized ? 44 : baseHeight + (confirmingCancel ? 48 : 0);
    if (lastHeightRef.current === targetHeight) return;
    lastHeightRef.current = targetHeight;
    window.electronRealm?.resizePopupDialog?.("progress", 388, targetHeight, true).catch(() => {});
  }, [standalone, minimized, activeListCount, confirmingCancel]);

  if (!visible || !activeTask) return null;

  const pct =
    activeTask.totalBytes > 0
      ? Math.min(100, (activeTask.downloadedBytes / activeTask.totalBytes) * 100)
      : 0;
  const running = activeTask.status === "downloading";
  const color = ST_COLOR[activeTask.status];
  const segs = parseSegmentsSafely(activeTask.segmentsJson) as Array<{
    startByte: number;
    endByte: number;
    downloadedBytes: number;
    state: string;
  }>;
  const activeList = tasks.filter((t) => t.status === "downloading" || t._id === activeTask._id);

  return (
    <UnifiedMiniWindowShell
      standalone={standalone}
      locale={locale}
      title={activeTask.fileName}
      minimized={minimized}
      onToggleMinimize={() => setMinimized((m) => !m)}
      onClose={onClose}
      closeTitle={locale === "ar" ? "إخفاء" : "Hide"}
      leading={
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ background: color }}
        />
      }
      headerExtra={
        <span className="text-[11px] font-mono-tabular font-semibold" style={{ color }}>
          {pct.toFixed(0)}%
        </span>
      }
      subHeader={
        activeList.length > 1 ? (
          <div className="flex items-center gap-1 px-3 py-1.5 border-b border-[var(--fl-stroke)] overflow-x-auto bg-[var(--fl-card)]/40 shrink-0">
            {activeList.slice(0, 5).map((item, idx) => (
              <button
                key={item._id}
                type="button"
                onClick={() => onSelectTask(item._id)}
                className={`px-2 py-0.5 rounded text-[10px] font-medium truncate max-w-[110px] cursor-pointer transition ${
                  item._id === activeTask._id
                    ? "bg-[var(--fl-accent)] text-white"
                    : "bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-sub)]"
                }`}
              >
                #{idx + 1} {item.fileName}
              </button>
            ))}
          </div>
        ) : undefined
      }
    >
      <div className="flex items-center justify-between text-[11px] text-[var(--fl-sub)] tabular-nums">
        <span>
          {formatBytes(activeTask.downloadedBytes)} / {formatBytes(activeTask.totalBytes)}
        </span>
        <span className="font-mono-tabular text-[var(--fl-text)] font-medium">
          {running ? formatSpeed(activeTask.speedBps) : activeTask.status}
        </span>
      </div>

      <div className="h-2 rounded-full bg-[var(--fl-stroke)] overflow-hidden">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>

      <div className="flex gap-[2px] h-1.5">
        {segs.slice(0, 32).map((s, idx) => {
          const len = Math.max(1, s.endByte - s.startByte + 1);
          const segPct = Math.min(100, (s.downloadedBytes / len) * 100);
          return (
            <div key={idx} className="flex-1 rounded-xs bg-[var(--fl-stroke)] overflow-hidden">
              <div className="h-full" style={{ width: `${segPct}%`, background: color }} />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[var(--fl-sub)]">
        <span>
          {activeTask.isTorrent
            ? `BitTorrent · ${activeTask.peersCount || 0} ${locale === "ar" ? "أقران" : "peers"}`
            : activeTask.acceptRanges || activeTask.mode === "real"
            ? locale === "ar"
              ? "الاستئناف: مدعوم"
              : "Resume: Yes"
            : locale === "ar"
            ? "وضع التجزئة السريع"
            : "Segmented"}
        </span>
        <span className="tabular-nums">
          {running ? `${locale === "ar" ? "المتبقي:" : "ETA:"} ${formatEta(activeTask.etaSeconds)}` : ""}
        </span>
      </div>

      <div className="space-y-2 pt-2 border-t border-[var(--fl-stroke)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-[var(--fl-sub)]" />
            <input
              type="number"
              min={0}
              disabled={activeTask.status === "complete"}
              value={capInput}
              onChange={(e) => setCapInput(Math.max(0, Number(e.target.value) || 0))}
              onBlur={() => onUpdateSpeedCap(activeTask._id, capInput, activeTask.connections)}
              title={locale === "ar" ? "حد السرعة (KB/s، 0 = مفتوح)" : "Speed limit (KB/s, 0 = unlimited)"}
              className="w-16 px-2 py-1 text-[11px] font-mono-tabular rounded border border-[var(--fl-stroke)] bg-[var(--fl-input)] outline-none disabled:opacity-60"
            />
            <span className="text-[10px] text-[var(--fl-sub)]">KB/s</span>
          </div>

          <div className="flex items-center gap-1.5">
            {activeTask.status === "complete" ? (
              <button
                type="button"
                onClick={onClose}
                className="fl-focus inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[11px] font-semibold cursor-pointer transition"
              >
                <X className="w-3 h-3" />
                <span>{locale === "ar" ? "إغلاق" : "Close"}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => (running ? onPauseTask(activeTask) : onResumeTask(activeTask))}
                  className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer"
                >
                  {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{running ? (locale === "ar" ? "إيقاف" : "Pause") : locale === "ar" ? "استئناف" : "Resume"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(true)}
                  className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 text-rose-500 text-[11px] font-medium cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>{locale === "ar" ? "إلغاء" : "Cancel"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {confirmingCancel && activeTask.status !== "complete" && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[11px]">
            <span className="text-rose-600 dark:text-rose-400 font-medium truncate">
              {locale === "ar"
                ? "تأكيد إلغاء وحذف التنزيل؟"
                : "Cancel & remove this download?"}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmingCancel(false)}
                className="fl-focus px-2 py-0.5 rounded border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] font-medium cursor-pointer"
              >
                {locale === "ar" ? "تراجع" : "Keep"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmingCancel(false);
                  onCancelTask(activeTask);
                  onClose();
                }}
                className="fl-focus px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                {locale === "ar" ? "تأكيد الإلغاء" : "Confirm"}
              </button>
            </div>
          </div>
        )}
      </div>
    </UnifiedMiniWindowShell>
  );
};

interface IdmCompleteDialogProps {
  locale: Locale;
  task: DownloadTask | null;
  standalone?: boolean;
  onClose: () => void;
  onOpenFile: (task: DownloadTask) => void;
  onOpenFolder: (task: DownloadTask) => void;
  onDisableFuturePopups: () => void;
}

export const IdmCompleteDialog: React.FC<IdmCompleteDialogProps> = ({
  locale,
  task,
  standalone = false,
  onClose,
  onOpenFile,
  onOpenFolder,
  onDisableFuturePopups,
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const [minimized, setMinimized] = useState(false);
  const minimizedRef = useRef(false);

  useEffect(() => {
    setDontShowAgain(false);
    setCopiedHash(false);
    setMinimized(false);
    minimizedRef.current = false;
  }, [task?._id]);

  useEffect(() => {
    if (!standalone) return;
    if (!minimized && !minimizedRef.current) return;
    minimizedRef.current = minimized;
    window.electronRealm
      ?.resizePopupDialog?.("complete", 388, minimized ? 44 : 268, true)
      .catch(() => {});
  }, [minimized, standalone]);

  if (!task) return null;

  const handleClose = () => {
    if (dontShowAgain) onDisableFuturePopups();
    onClose();
  };

  const handleCopySha = async () => {
    if (!task.sha256) return;
    await navigator.clipboard.writeText(task.sha256);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  return (
    <UnifiedMiniWindowShell
      standalone={standalone}
      locale={locale}
      title={locale === "ar" ? "اكتمل التنزيل" : "Download Complete"}
      minimized={minimized}
      onToggleMinimize={() => setMinimized((m) => !m)}
      onClose={handleClose}
      leading={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
      minimizedPreview={task.fileName}
      headerExtra={
        <span className="text-[11px] font-mono-tabular font-semibold text-emerald-500">
          100%
        </span>
      }
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
          {task.fileName}
        </span>
        <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
          {formatBytes(task.totalBytes)}
        </span>
      </div>

      <div
        className="px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] text-[11px] font-mono-tabular text-[var(--fl-sub)] truncate"
        dir="ltr"
      >
        {task.savePath}
      </div>

      {task.sha256 && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="font-mono-tabular truncate text-[var(--fl-sub)]" dir="ltr">
              SHA-256: {task.sha256}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopySha}
            className="p-1 rounded hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] shrink-0 cursor-pointer"
            title="Copy SHA-256"
          >
            {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      <label className="inline-flex items-center gap-2 text-[11px] text-[var(--fl-sub)] cursor-pointer">
        <input
          type="checkbox"
          checked={dontShowAgain}
          onChange={(e) => setDontShowAgain(e.target.checked)}
          className="rounded accent-[var(--fl-accent)]"
        />
        <span>{locale === "ar" ? "عدم إظهار هذه النافذة مجدداً" : "Don't show this dialog again"}</span>
      </label>

      <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-[var(--fl-stroke)]">
        <button
          type="button"
          onClick={() => {
            onOpenFolder(task);
            handleClose();
          }}
          className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer transition"
        >
          <FolderSearch className="w-3 h-3 text-[var(--fl-accent)]" />
          <span>{locale === "ar" ? "فتح المجلد" : "Open Folder"}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenFile(task);
            handleClose();
          }}
          className="fl-focus inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[11px] font-semibold cursor-pointer transition"
        >
          <FileOutput className="w-3 h-3" />
          <span>{locale === "ar" ? "فتح" : "Open"}</span>
        </button>
        <button
          type="button"
          onClick={handleClose}
          className="fl-focus px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] cursor-pointer transition"
        >
          {locale === "ar" ? "إغلاق" : "Close"}
        </button>
      </div>
    </UnifiedMiniWindowShell>
  );
};
