import React, { useEffect, useRef, useState } from "react";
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
import { MiniWindowPhase } from "../utils/miniWindowState";
import { base64ToArrayBuffer, parseTorrentBuffer } from "../utils/torrentParser";
import { IncomingPromptItem, UnifiedMiniWindowShell } from "./IdmDialogs";
import { TorrentFileTreePicker } from "./TorrentFileTree";
import { CAT_ICON } from "./fluent/FluentNav";
import { ST_COLOR } from "./fluent/FluentTransfers";

export interface UnifiedMiniWindowProps {
  locale: Locale;
  phase: MiniWindowPhase;
  settings: AppSettings;
  standalone?: boolean;
  startItem?: IncomingPromptItem | null;
  tasks?: DownloadTask[];
  focusedTaskId?: string | null;
  completeTask?: DownloadTask | null;
  onClose: () => void;
  onConfirmStart: (
    params: IncomingPromptItem & {
      fileName: string;
      totalBytes: number;
      mode: "real" | "simulated";
      acceptRanges?: boolean;
    },
    startImmediately: boolean
  ) => void;
  onSelectTask: (id: string) => void;
  onPauseTask: (task: DownloadTask) => void;
  onResumeTask: (task: DownloadTask) => void;
  onCancelTask: (task: DownloadTask) => void;
  onUpdateSpeedCap: (taskId: string, capKbps: number, connections: number) => void;
  onOpenFile: (task: DownloadTask) => void;
  onOpenFolder: (task: DownloadTask) => void;
  onDisableFuturePopups: () => void;
}

export const UnifiedMiniWindow: React.FC<UnifiedMiniWindowProps> = ({
  locale,
  phase,
  settings,
  standalone = false,
  startItem = null,
  tasks = [],
  focusedTaskId = null,
  completeTask = null,
  onClose,
  onConfirmStart,
  onSelectTask,
  onPauseTask,
  onResumeTask,
  onCancelTask,
  onUpdateSpeedCap,
  onOpenFile,
  onOpenFolder,
  onDisableFuturePopups,
}) => {
  const [minimized, setMinimized] = useState(false);

  // ---- Start phase state ----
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
  const activeUrlRef = useRef("");

  // ---- Progress phase state ----
  const [capInput, setCapInput] = useState(0);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  // ---- Complete phase state ----
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  // Populate Start phase fields whenever startItem changes
  useEffect(() => {
    if (phase !== "start" || !startItem) return;
    activeUrlRef.current = startItem.url;
    userEditedNameRef.current = false;

    const urlReadable = extractReadableUrlFilename(startItem.url);
    const derived =
      startItem.fileName && !isHashOrGenericFilename(startItem.fileName)
        ? startItem.fileName
        : urlReadable && !isHashOrGenericFilename(urlReadable)
        ? urlReadable
        : startItem.fileName || urlReadable || `download_${Date.now()}.bin`;

    setFileName(derived);
    setProbedSize(startItem.totalBytes || 0);
    setProbedMime(startItem.mimeType);
    setAcceptRanges(false);
    setMode("real");

    let initialFiles: TorrentFileEntry[] = [];
    if (startItem.torrentFilesJson) {
      try {
        const parsed = JSON.parse(startItem.torrentFilesJson);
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
    if (startItem.torrentSelectedFilesJson) {
      try {
        const parsedSel = JSON.parse(startItem.torrentSelectedFilesJson);
        if (Array.isArray(parsedSel)) {
          initialSelected = parsedSel.filter((n: unknown) => typeof n === "number");
        }
      } catch {
        // keep all selected
      }
    }
    setSelectedFileIndexes(initialSelected);
    setTorrentBase64(startItem.torrentBase64);
    setTorrentInfoHash(startItem.torrentInfoHash);
    setTorrentTrackersJson(startItem.torrentTrackersJson);
    setLoadingTorrentMeta(false);
    setTorrentMetaError("");
    setConfirmingCancel(false);
    setMinimized(false);

    const isManifestStream =
      Boolean(startItem.isHls) ||
      Boolean(startItem.formatId) ||
      /\.(m3u8|mpd)(?:$|[?#])/i.test(startItem.url);

    const shouldProbe =
      !startItem.isTorrent &&
      !isManifestStream &&
      /^https?:\/\//i.test(startItem.url) &&
      (!startItem.totalBytes ||
        startItem.totalBytes <= 0 ||
        isHashOrGenericFilename(startItem.fileName) ||
        isHashOrGenericFilename(derived));

    if (shouldProbe) {
      let active = true;
      setProbing(true);
      probeRemoteUrl(startItem.url, startItem.referer, startItem.cookiesJson, startItem.headersJson)
        .then((res) => {
          if (!active || !res.ok) return;
          if (
            !userEditedNameRef.current &&
            res.fileName &&
            !isHashOrGenericFilename(res.fileName) &&
            (!startItem.fileName ||
              isHashOrGenericFilename(startItem.fileName) ||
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
  }, [phase, startItem]);

  // Reset complete state cleanly when entering complete phase
  useEffect(() => {
    if (phase === "complete") {
      setDontShowAgain(false);
      setCopiedHash(false);
      setMinimized(false);
    }
  }, [phase, completeTask?._id]);

  // Expand cleanly on phase transition so content transitions stay immediately readable
  useEffect(() => {
    if (phase === "progress") {
      setMinimized(false);
    }
  }, [phase]);

  const activeTask =
    tasks.find((t) => t._id === focusedTaskId) ||
    tasks.find((t) => t.status === "downloading" || t.status === "merging") ||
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

  const activeList = activeTask
    ? tasks.filter(
        (t) =>
          t.status === "downloading" ||
          t.status === "merging" ||
          t._id === activeTask._id
      )
    : [];

  const handleBrowseTorrentFiles = async () => {
    if (!startItem || !window.electronRealm?.fetchTorrentMetadata) return;
    const reqUrl = startItem.url;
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
    } catch (err) {
      setTorrentMetaError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingTorrentMeta(false);
    }
  };

  if (phase === "start" && !startItem) return null;
  if (phase === "progress" && !activeTask) return null;
  if (phase === "complete" && !completeTask) return null;

  // Derived metadata for active phase header
  const category =
    startItem?.isTorrent
      ? "Other"
      : classifyFileCategory(fileName || "file.bin", probedMime);
  const savePath = startItem
    ? buildTaskSavePath(
        settings.downloadDir,
        category,
        fileName || "file.bin",
        settings.organizeByCategory ?? true
      )
    : "";
  const CatIcon = startItem?.isTorrent ? Magnet : CAT_ICON[category];
  const noTorrentFilesSelected = torrentFiles.length > 0 && selectedFileIndexes.length === 0;

  const confirmPayload = (startImmediately: boolean) => {
    if (!startItem) return;
    onConfirmStart(
      {
        ...startItem,
        fileName: fileName.trim() || "download.bin",
        totalBytes: probedSize,
        mimeType: probedMime,
        mode,
        acceptRanges,
        torrentInfoHash,
        torrentTrackersJson,
        torrentFilesJson: torrentFiles.length > 0 ? JSON.stringify(torrentFiles) : startItem.torrentFilesJson,
        torrentSelectedFilesJson:
          torrentFiles.length > 0
            ? selectedFileIndexes.length < torrentFiles.length
              ? JSON.stringify(selectedFileIndexes)
              : undefined
            : startItem.torrentSelectedFilesJson,
        torrentBase64: torrentBase64 || startItem.torrentBase64,
      },
      startImmediately
    );
  };

  const pct =
    activeTask && activeTask.totalBytes > 0
      ? Math.min(100, (activeTask.downloadedBytes / activeTask.totalBytes) * 100)
      : 0;
  const running = activeTask?.status === "downloading";
  const statusColor = activeTask ? ST_COLOR[activeTask.status] : "var(--fl-accent)";
  const segs = activeTask
    ? (parseSegmentsSafely(activeTask.segmentsJson) as Array<{
        startByte: number;
        endByte: number;
        downloadedBytes: number;
        state: string;
      }>)
    : [];

  const handleCompleteClose = () => {
    if (dontShowAgain) onDisableFuturePopups();
    onClose();
  };

  const handleCopySha = async () => {
    if (!completeTask?.sha256) return;
    await navigator.clipboard.writeText(completeTask.sha256);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  const headerTitle =
    phase === "start"
      ? locale === "ar"
        ? "معلومات التنزيل"
        : "Download File Info"
      : phase === "complete"
      ? locale === "ar"
        ? "اكتمل التنزيل"
        : "Download Complete"
      : activeTask?.fileName || (locale === "ar" ? "جاري التنزيل" : "Downloading");

  const headerLeading =
    phase === "start" ? (
      <CatIcon className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
    ) : phase === "complete" ? (
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
    ) : (
      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: statusColor }} />
    );

  const headerExtra =
    phase === "start" ? (
      probedSize > 0 ? (
        <span className="text-[11px] font-mono-tabular font-semibold text-[var(--fl-sub)]">
          {formatBytes(probedSize)}
        </span>
      ) : undefined
    ) : phase === "complete" ? (
      <span className="text-[11px] font-mono-tabular font-semibold text-emerald-500">100%</span>
    ) : (
      <span className="text-[11px] font-mono-tabular font-semibold" style={{ color: statusColor }}>
        {pct.toFixed(0)}%
      </span>
    );

  const minimizedPreview =
    phase === "start" ? fileName : phase === "complete" ? completeTask?.fileName : undefined;

  const subHeader =
    phase === "progress" && activeTask && activeList.length > 1 ? (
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
    ) : undefined;

  return (
    <UnifiedMiniWindowShell
      standalone={standalone}
      locale={locale}
      phase={phase}
      title={headerTitle}
      minimized={minimized}
      onToggleMinimize={() => setMinimized((m) => !m)}
      onClose={phase === "complete" ? handleCompleteClose : onClose}
      closeTitle={
        phase === "progress"
          ? locale === "ar"
            ? "إخفاء"
            : "Hide"
          : locale === "ar"
          ? "إغلاق"
          : "Close"
      }
      leading={headerLeading}
      minimizedPreview={minimizedPreview}
      headerExtra={headerExtra}
      subHeader={subHeader}
      widthClass={phase === "start" && torrentFiles.length > 0 ? "w-[420px]" : "w-[388px]"}
    >
      {phase === "start" && startItem && (
        <div key={`phase-start-${startItem.url}`} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--fl-sub)]">
              <span className="px-2 py-0.5 rounded bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
                {startItem.isTorrent ? "BitTorrent" : CATEGORY_LABELS[category][locale]}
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
                {startItem.isTorrent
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
              {startItem.url}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--fl-sub)]">
              <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--fl-accent)]" />
              <span className="truncate font-mono-tabular" dir="ltr">
                {savePath}
              </span>
            </div>

            {startItem.isTorrent && (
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
                {torrentMetaError && <p className="text-[11px] text-rose-500">{torrentMetaError}</p>}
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
        </div>
      )}

      {phase === "progress" && activeTask && (
        <div key="phase-progress" className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--fl-sub)] tabular-nums">
              <span dir="ltr">
                {formatBytes(activeTask.downloadedBytes)} / {formatBytes(activeTask.totalBytes)}
              </span>
              <span className="font-mono-tabular text-[var(--fl-text)] font-medium">
                {running ? formatSpeed(activeTask.speedBps) : activeTask.status}
              </span>
            </div>

            <div className="h-2 rounded-full bg-[var(--fl-stroke)] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{ width: `${pct}%`, background: statusColor }}
              />
            </div>

            <div className="flex gap-[2px] h-1.5">
              {segs.slice(0, 32).map((s, idx) => {
                const len = Math.max(1, s.endByte - s.startByte + 1);
                const segPct = Math.min(100, (s.downloadedBytes / len) * 100);
                return (
                  <div key={idx} className="flex-1 rounded-xs bg-[var(--fl-stroke)] overflow-hidden">
                    <div className="h-full" style={{ width: `${segPct}%`, background: statusColor }} />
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
                    {locale === "ar" ? "تأكيد إلغاء وحذف التنزيل؟" : "Cancel & remove this download?"}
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
        </div>
      )}

      {phase === "complete" && completeTask && (
        <div key={`phase-complete-${completeTask._id}`} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
                {completeTask.fileName}
              </span>
              <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
                {formatBytes(completeTask.totalBytes)}
              </span>
            </div>

            <div
              className="px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] text-[11px] font-mono-tabular text-[var(--fl-sub)] truncate"
              dir="ltr"
            >
              {completeTask.savePath}
            </div>

            {completeTask.sha256 && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="font-mono-tabular truncate text-[var(--fl-sub)]" dir="ltr">
                    SHA-256: {completeTask.sha256}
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
                  onOpenFolder(completeTask);
                  handleCompleteClose();
                }}
                className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer transition"
              >
                <FolderSearch className="w-3 h-3 text-[var(--fl-accent)]" />
                <span>{locale === "ar" ? "فتح المجلد" : "Open Folder"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenFile(completeTask);
                  handleCompleteClose();
                }}
                className="fl-focus inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[11px] font-semibold cursor-pointer transition"
              >
                <FileOutput className="w-3 h-3" />
                <span>{locale === "ar" ? "فتح" : "Open"}</span>
              </button>
              <button
                type="button"
                onClick={handleCompleteClose}
                className="fl-focus px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] cursor-pointer transition"
              >
                {locale === "ar" ? "إغلاق" : "Close"}
              </button>
            </div>
        </div>
      )}
    </UnifiedMiniWindowShell>
  );
};
