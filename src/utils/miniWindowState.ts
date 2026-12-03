import { classifyFileCategory, buildTaskSavePath } from "../db/realmDatabase";
import type { AppSettings, DownloadTask } from "../types/app";

export type MiniWindowPhase = "start" | "progress" | "complete";

export interface MiniPromptStartItem {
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

export interface UnifiedMiniPopupPayload {
  phase: MiniWindowPhase;
  explicit?: boolean;
  promptSeq?: number;
  startItem?: MiniPromptStartItem | null;
  focusedTaskId?: string | null;
  tasks?: DownloadTask[];
  completeTask?: DownloadTask | null;
}

export function selectMiniProgressTasks(
  tasks: DownloadTask[],
  focusedTaskId: string | null
): DownloadTask[] {
  return tasks.filter(
    (t) =>
      t.status === "downloading" ||
      t.status === "merging" ||
      (focusedTaskId !== null &&
        t._id === focusedTaskId &&
        (t.status === "queued" || t.status === "paused"))
  );
}

export function computeMiniWindowDimensions(opts: {
  phase: MiniWindowPhase;
  minimized: boolean;
  torrentFileCount?: number;
  activeListCount?: number;
  confirmingCancel?: boolean;
  hasError?: boolean;
}): { width: number; height: number } {
  const isTorrentPicker = opts.phase === "start" && (opts.torrentFileCount || 0) > 0;
  const width = isTorrentPicker ? 420 : 388;
  if (opts.minimized) {
    return { width, height: 44 };
  }
  if (opts.phase === "start") {
    return { width, height: isTorrentPicker ? 540 : 390 };
  }
  if (opts.phase === "complete") {
    return { width, height: 268 };
  }
  const baseProgress = (opts.activeListCount || 0) > 1 ? 286 : 252;
  return {
    width,
    height: baseProgress + (opts.confirmingCancel ? 48 : 0) + (opts.hasError ? 36 : 0),
  };
}

/**
 * Prevents background progress-sync ticks from clobbering the Start or Complete view
 * inside the single unified mini window.
 */
export function shouldApplySyncedMiniPayload(
  currentPhase: MiniWindowPhase | null,
  incoming: UnifiedMiniPopupPayload,
  isExplicitOpen: boolean
): boolean {
  if (isExplicitOpen || !currentPhase) return true;
  if (incoming.phase === "progress" && currentPhase !== "progress") {
    return false;
  }
  return true;
}

export function normalizeUnifiedMiniPayload(
  kind: "mini" | "start" | "complete" | "progress",
  raw: unknown
): UnifiedMiniPopupPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.phase === "start" || obj.phase === "progress" || obj.phase === "complete") {
    return obj as unknown as UnifiedMiniPopupPayload;
  }
  if (kind === "start") {
    return { phase: "start", startItem: raw as MiniPromptStartItem };
  }
  if (kind === "complete") {
    return { phase: "complete", completeTask: raw as DownloadTask };
  }
  if (kind === "progress") {
    return {
      phase: "progress",
      focusedTaskId: (obj.focusedTaskId as string | null) ?? null,
      tasks: Array.isArray(obj.tasks) ? (obj.tasks as DownloadTask[]) : [],
    };
  }
  return null;
}

export function buildPreparingTaskForMiniWindow(
  confirmed: MiniPromptStartItem & {
    fileName: string;
    totalBytes: number;
    acceptRanges?: boolean;
  },
  settings: AppSettings
): DownloadTask {
  const category = confirmed.isTorrent
    ? "Other"
    : classifyFileCategory(confirmed.fileName, confirmed.mimeType);
  const savePath = buildTaskSavePath(
    settings.downloadDir,
    category,
    confirmed.fileName,
    settings.organizeByCategory ?? true
  );
  const now = Date.now();
  return {
    _id: `preparing-${now}`,
    fileName: confirmed.fileName,
    url: confirmed.url,
    category,
    status: "downloading",
    totalBytes: confirmed.totalBytes || 0,
    downloadedBytes: 0,
    speedBps: 0,
    etaSeconds: 0,
    connections: settings.maxConnections || 8,
    bandwidthLimitKbps: 0,
    lastTryAt: now,
    createdAt: now,
    savePath,
    tempPath: settings.tempDir,
    referer: confirmed.referer,
    cookiesJson: confirmed.cookiesJson,
    headersJson: confirmed.headersJson,
    segmentsJson: "[]",
    isHls: Boolean(confirmed.isHls),
    convertToMp4: Boolean(confirmed.isHls && settings.autoConvertMp4),
    mode: "real",
    acceptRanges: confirmed.acceptRanges,
    isTorrent: Boolean(confirmed.isTorrent),
    formatId: confirmed.formatId,
    isAudioOnly: confirmed.isAudioOnly,
  };
}
