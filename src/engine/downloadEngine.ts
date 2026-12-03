import { buildInitialSegments, realmDb } from "../db/realmDatabase";
import { AppSettings, DownloadTask, InterfaceTrafficStat, NetworkInterfaceInfo, SegmentProgress } from "../types/app";

interface ActiveRunner {
  taskId: string;
  aborted: boolean;
  realBuffers: Map<number, Uint8Array>;
  unsubTorrent?: () => void;
  unsubNative?: () => void;
}

const activeRunners = new Map<string, ActiveRunner>();
const completedBlobs = new Map<string, Blob>();

const MAX_STREAM_CHUNK_BYTES = 6 * 1024 * 1024;
const BROWSER_RAM_REAL_LIMIT_BYTES = 80 * 1024 * 1024;

export function parseEnabledInterfaceIps(settings: AppSettings): string[] {
  if (!settings.enabledInterfaceIpsJson) return [];
  try {
    const parsed = JSON.parse(settings.enabledInterfaceIpsJson);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export async function fetchNetworkInterfaces(): Promise<NetworkInterfaceInfo[]> {
  try {
    if (typeof window !== "undefined" && window.electronRealm?.getNetworkInterfaces) {
      const list = await window.electronRealm.getNetworkInterfaces();
      return Array.isArray(list) ? list : [];
    }
    const res = await fetch("/api/network-interfaces");
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.interfaces) ? data.interfaces : [];
  } catch {
    return [];
  }
}

async function resolveActiveSelectedInterfaces(settings: AppSettings): Promise<NetworkInterfaceInfo[]> {
  if (!settings.multiWanEnabled) return [];
  const selectedIps = new Set(parseEnabledInterfaceIps(settings));
  if (selectedIps.size === 0) return [];
  const available = await fetchNetworkInterfaces();
  return available.filter((iface) => selectedIps.has(iface.address));
}

async function computeBlobSha256(blob: Blob): Promise<string | undefined> {
  try {
    if (typeof crypto === "undefined" || !crypto.subtle) return undefined;
    const buf = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return undefined;
  }
}

async function fetchRangeSubChunk(params: {
  url: string;
  start: number;
  end: number;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
  localAddress?: string;
}): Promise<{ ok: boolean; status: number; bytes?: Uint8Array; error?: string }> {
  const res = await fetch("/api/stream-range", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const json = await res.json();
      if (json?.error) errText = String(json.error);
    } catch {
      // ignore non-json error body
    }
    return { ok: false, status: res.status, error: errText };
  }
  return {
    ok: true,
    status: res.status,
    bytes: new Uint8Array(await res.arrayBuffer()),
  };
}

async function fetchFullStream(params: {
  url: string;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
}): Promise<{ ok: boolean; status: number; bytes?: Uint8Array; error?: string }> {
  const res = await fetch("/api/stream-full", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const json = await res.json();
      if (json?.error) errText = String(json.error);
    } catch {
      // ignore non-json error body
    }
    return { ok: false, status: res.status, error: errText };
  }
  return {
    ok: true,
    status: res.status,
    bytes: new Uint8Array(await res.arrayBuffer()),
  };
}

export function getCompletedBlob(taskId: string): Blob | undefined {
  return completedBlobs.get(taskId);
}

export function triggerDiskSave(task: DownloadTask) {
  if (typeof window !== "undefined" && window.electronRealm?.openDownloadedFile && task.savePath) {
    window.electronRealm.openDownloadedFile(task.savePath);
    return;
  }
  const blob = completedBlobs.get(task._id);
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = task.isHls && task.convertToMp4
    ? task.fileName.replace(/\.ts$/i, ".mp4")
    : task.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function probeRemoteUrl(
  url: string,
  referer?: string,
  cookiesJson?: string,
  headersJson?: string
): Promise<{
  ok: boolean;
  status: number;
  finalUrl?: string;
  totalBytes: number;
  acceptRanges: boolean;
  contentType: string;
  fileName: string;
  error?: string;
}> {
  try {
    if (typeof window !== "undefined" && window.electronRealm?.probeUrl) {
      return await window.electronRealm.probeUrl({ url, referer, cookiesJson, headersJson });
    }
    const res = await fetch("/api/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, referer, cookiesJson, headersJson }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      status: 0,
      totalBytes: 0,
      acceptRanges: false,
      contentType: "application/octet-stream",
      fileName: url.split("/").pop()?.split("?")[0] || "download.bin",
      error: err instanceof Error ? err.message : "Probe unreachable",
    };
  }
}

export function rebalanceSegmentsForConnections(
  task: DownloadTask,
  newConnections: number
): SegmentProgress[] {
  const clamped = Math.max(1, Math.min(32, newConnections));
  let segments: SegmentProgress[] = [];
  try {
    segments = JSON.parse(task.segmentsJson);
  } catch {
    segments = [];
  }
  if (!segments.length) {
    const ratio = task.totalBytes > 0 ? task.downloadedBytes / task.totalBytes : 0;
    return buildInitialSegments(task.totalBytes, clamped, ratio);
  }
  if (segments.length === clamped) return segments;

  const ratio = task.totalBytes > 0 ? task.downloadedBytes / task.totalBytes : 0;
  return buildInitialSegments(task.totalBytes, clamped, ratio);
}

export function stopDownloadTask(taskId: string) {
  const runner = activeRunners.get(taskId);
  if (runner) {
    runner.aborted = true;
    runner.unsubTorrent?.();
    runner.unsubNative?.();
    activeRunners.delete(taskId);
  }
  if (typeof window !== "undefined") {
    window.electronRealm?.cancelNativeDownload?.(taskId).catch(() => {});
    window.electronRealm?.stopTorrentDownload?.(taskId).catch(() => {});
  }
}

export async function pauseDownloadTask(task: DownloadTask) {
  const runner = activeRunners.get(task._id);
  if (runner) {
    runner.aborted = true;
    runner.unsubTorrent?.();
    runner.unsubNative?.();
    activeRunners.delete(task._id);
  }
  if (typeof window !== "undefined") {
    await window.electronRealm?.pauseNativeDownload?.(task._id).catch(() => {});
    window.electronRealm?.stopTorrentDownload?.(task._id).catch(() => {});
  }
  const latestAll = await realmDb.objects<DownloadTask>("DownloadTask");
  const latest = latestAll.find((t) => t._id === task._id);
  const baseTask =
    latest && (latest.downloadedBytes || 0) >= (task.downloadedBytes || 0) ? latest : task;
  const segs: SegmentProgress[] = JSON.parse(baseTask.segmentsJson || "[]").map((s: SegmentProgress) => ({
    ...s,
    state: s.state === "done" ? "done" : "paused",
  }));
  await realmDb.upsert("DownloadTask", {
    ...baseTask,
    status: "paused",
    speedBps: 0,
    startedBySchedule: false,
    lastTryAt: Date.now(),
    segmentsJson: JSON.stringify(segs),
  });
}

export async function startOrResumeDownloadTask(
  initialTask: DownloadTask,
  getLatestSettings: () => AppSettings,
  onNtlmAutoThrottle?: (taskId: string) => void
) {
  if (activeRunners.has(initialTask._id)) return;

  const settings = getLatestSettings();
  let effectiveConnections = Math.max(1, Math.min(32, initialTask.connections));

  // Auto-throttle threads when NTLM proxy auth is active
  if (
    settings.proxyEnabled &&
    settings.proxyAuthEnabled &&
    settings.proxyAuthMethod === "NTLM" &&
    effectiveConnections > 16
  ) {
    effectiveConnections = 12;
    onNtlmAutoThrottle?.(initialTask._id);
  }

  const rebalanced = rebalanceSegmentsForConnections(initialTask, effectiveConnections);
  const workingTask: DownloadTask = {
    ...initialTask,
    connections: effectiveConnections,
    status: "downloading",
    mode: "real",
    errorMessage: undefined,
    lastTryAt: Date.now(),
    segmentsJson: JSON.stringify(rebalanced),
  };

  await realmDb.upsert("DownloadTask", workingTask);

  // 1. BitTorrent / Magnet handler
  if (workingTask.isTorrent) {
    if (
      typeof window !== "undefined" &&
      window.electronRealm?.startTorrentDownload &&
      window.electronRealm?.onTorrentProgress
    ) {
      const parentDir =
        workingTask.savePath.replace(/[\\/][^\\/]+$/, "") || settings.downloadDir;
      let selectedFileIndexes: number[] | undefined;
      if (workingTask.torrentSelectedFilesJson) {
        try {
          const parsed = JSON.parse(workingTask.torrentSelectedFilesJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            selectedFileIndexes = parsed.filter((n): n is number => typeof n === "number" && n > 0);
          }
        } catch {
          selectedFileIndexes = undefined;
        }
      }
      const started = await window.electronRealm.startTorrentDownload({
        taskId: workingTask._id,
        sourceUri: workingTask.url,
        saveDir: workingTask.savePath,
        parentDir,
        torrentName: workingTask.fileName,
        torrentBase64: workingTask.torrentBase64,
        bandwidthLimitKbps: workingTask.bandwidthLimitKbps,
        selectedFileIndexes,
      });
      if (started.ok && started.engine === "aria2c") {
        runElectronTorrentTracker(workingTask);
        return;
      }
      await realmDb.upsert("DownloadTask", {
        ...workingTask,
        status: "paused",
        speedBps: 0,
        errorMessage: started.error || "BitTorrent engine unavailable",
      });
      return;
    }

    await realmDb.upsert("DownloadTask", {
      ...workingTask,
      status: "paused",
      speedBps: 0,
      errorMessage:
        settings.language === "ar"
          ? "تنزيل التورنت المباشر متاح في نسخة سطح المكتب (Windows)"
          : "BitTorrent downloads require the Windows desktop app",
    });
    return;
  }

  const activeInterfaces = await resolveActiveSelectedInterfaces(settings);

  // 2. Electron Native Direct-to-Disk Downloader (Zero Renderer Buffer RAM)
  if (
    typeof window !== "undefined" &&
    window.electronRealm?.startNativeDownload &&
    window.electronRealm?.onNativeDownloadProgress
  ) {
    await runElectronNativeDownload(workingTask, settings, activeInterfaces);
    return;
  }

  // 3. Web Sandbox Mode: Probe first, then download real HTTP bytes via /api/stream-range
  await runWebRealDownload(workingTask, getLatestSettings, activeInterfaces);
}

async function runElectronNativeDownload(
  task: DownloadTask,
  settings: AppSettings,
  boundInterfaces: NetworkInterfaceInfo[]
) {
  if (!window.electronRealm?.startNativeDownload || !window.electronRealm?.onNativeDownloadProgress) {
    return;
  }

  const runner: ActiveRunner = {
    taskId: task._id,
    aborted: false,
    realBuffers: new Map(),
  };

  let existingSegments: SegmentProgress[] = [];
  try {
    existingSegments = JSON.parse(task.segmentsJson || "[]");
  } catch {
    existingSegments = [];
  }

  let updating = false;
  type NativeEv = Parameters<
    Parameters<
      NonNullable<NonNullable<typeof window.electronRealm>["onNativeDownloadProgress"]>
    >[0]
  >[0];
  let queuedProgress: NativeEv | null = null;
  let terminalEvent: NativeEv | null = null;

  const processNativeEvent = async (ev: NativeEv) => {
    if (runner.aborted) return;

    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;

    if (ev.done) {
      runner.aborted = true;
      runner.unsubNative?.();
      activeRunners.delete(task._id);
      const finalSegs: SegmentProgress[] = (
        ev.segments || JSON.parse(latest.segmentsJson || "[]")
      ).map((s: SegmentProgress) => ({
        ...s,
        downloadedBytes: s.endByte - s.startByte + 1,
        state: "done" as const,
      }));
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "complete",
        savePath: ev.savePath || latest.savePath,
        fileName: ev.fileName || latest.fileName,
        totalBytes: ev.totalBytes ?? latest.totalBytes,
        downloadedBytes: ev.downloadedBytes ?? ev.totalBytes ?? latest.totalBytes,
        speedBps: 0,
        etaSeconds: 0,
        sha256: ev.sha256 || latest.sha256,
        segmentsJson: JSON.stringify(finalSegs),
        interfaceStatsJson:
          ev.interfaceStats && ev.interfaceStats.length > 0
            ? JSON.stringify(ev.interfaceStats.map((s) => ({ ...s, speedBps: 0 })))
            : latest.interfaceStatsJson,
        lastTryAt: Date.now(),
      });
      return;
    }

    if (ev.errorCode === 410 || ev.error) {
      runner.aborted = true;
      runner.unsubNative?.();
      activeRunners.delete(task._id);
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: ev.errorCode === 410 ? "error_410" : "paused",
        speedBps: 0,
        errorMessage: ev.error || "Download failed",
        lastTryAt: Date.now(),
      });
      return;
    }

    await realmDb.upsert("DownloadTask", {
      ...latest,
      downloadedBytes: ev.downloadedBytes ?? latest.downloadedBytes,
      totalBytes: ev.totalBytes && ev.totalBytes > 0 ? ev.totalBytes : latest.totalBytes,
      acceptRanges: ev.acceptRanges ?? latest.acceptRanges,
      speedBps: ev.speedBps ?? 0,
      etaSeconds: ev.etaSeconds ?? 0,
      segmentsJson: ev.segments ? JSON.stringify(ev.segments) : latest.segmentsJson,
      interfaceStatsJson:
        ev.interfaceStats && ev.interfaceStats.length > 0
          ? JSON.stringify(ev.interfaceStats)
          : latest.interfaceStatsJson,
      lastTryAt: Date.now(),
    });
  };

  const unsub = window.electronRealm.onNativeDownloadProgress((ev) => {
    if (ev.taskId !== task._id || runner.aborted) return;
    const isTerminal = Boolean(ev.done || ev.errorCode === 410 || ev.error);
    if (updating) {
      if (isTerminal) {
        terminalEvent = ev;
        queuedProgress = null;
      } else if (!terminalEvent) {
        queuedProgress = ev;
      }
      return;
    }
    updating = true;
    void (async () => {
      try {
        await processNativeEvent(ev);
        while ((terminalEvent || queuedProgress) && !runner.aborted) {
          const nextEv = terminalEvent ?? queuedProgress!;
          if (terminalEvent) {
            terminalEvent = null;
            queuedProgress = null;
          } else {
            queuedProgress = null;
          }
          await processNativeEvent(nextEv);
        }
      } finally {
        updating = false;
      }
    })();
  });

  runner.unsubNative = unsub;
  activeRunners.set(task._id, runner);

  const res = await window.electronRealm.startNativeDownload({
    taskId: task._id,
    url: task.url,
    fileName: task.fileName,
    savePath: task.savePath,
    tempDir: settings.tempDir,
    connections: task.connections,
    bandwidthLimitKbps: task.bandwidthLimitKbps,
    globalBandwidthLimitKbps: settings.globalBandwidthLimitKbps,
    totalBytes: task.totalBytes,
    referer: task.referer,
    cookiesJson: task.cookiesJson,
    headersJson: task.headersJson,
    formatId: task.formatId,
    isAudioOnly: task.isAudioOnly,
    isHls: task.isHls,
    convertToMp4: task.convertToMp4,
    segments: existingSegments,
    boundInterfaceIps: boundInterfaces.map((i) => i.address),
    allowOverwrite: task.allowOverwrite,
  });

  if (!res.ok) {
    runner.aborted = true;
    runner.unsubNative?.();
    activeRunners.delete(task._id);
    await realmDb.upsert("DownloadTask", {
      ...task,
      status: "paused",
      speedBps: 0,
      errorMessage: res.error || "Failed to start native download",
      lastTryAt: Date.now(),
    });
  }
}

function runElectronTorrentTracker(task: DownloadTask) {
  if (!window.electronRealm?.onTorrentProgress) return;
  const runner: ActiveRunner = {
    taskId: task._id,
    aborted: false,
    realBuffers: new Map(),
  };

  let updatingTorrent = false;
  type TorrentEv = Parameters<
    Parameters<
      NonNullable<NonNullable<typeof window.electronRealm>["onTorrentProgress"]>
    >[0]
  >[0];
  let queuedTorrent: TorrentEv | null = null;
  let terminalTorrent: TorrentEv | null = null;

  const processTorrentEvent = async (ev: TorrentEv) => {
    if (runner.aborted) return;
    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;

    if (ev.done) {
      runner.aborted = true;
      runner.unsubTorrent?.();
      activeRunners.delete(task._id);
      const segs: SegmentProgress[] = JSON.parse(latest.segmentsJson || "[]").map((s: SegmentProgress) => ({
        ...s,
        downloadedBytes: s.endByte - s.startByte + 1,
        state: "done" as const,
      }));
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "complete",
        downloadedBytes: latest.totalBytes,
        speedBps: 0,
        etaSeconds: 0,
        sha256: ev.sha256 || latest.sha256,
        segmentsJson: JSON.stringify(segs),
        lastTryAt: Date.now(),
      });
      return;
    }

    if (ev.error) {
      runner.aborted = true;
      runner.unsubTorrent?.();
      activeRunners.delete(task._id);
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "paused",
        speedBps: 0,
        errorMessage: ev.error,
        lastTryAt: Date.now(),
      });
      return;
    }

    const total = ev.totalBytes > 0 ? ev.totalBytes : latest.totalBytes;
    const ratio = total > 0 ? Math.min(1, ev.downloadedBytes / total) : 0;
    const segs = buildInitialSegments(total, latest.connections, ratio);
    const remaining = Math.max(0, total - ev.downloadedBytes);
    await realmDb.upsert("DownloadTask", {
      ...latest,
      totalBytes: total,
      downloadedBytes: Math.min(total, ev.downloadedBytes),
      speedBps: ev.speedBps,
      peersCount: ev.peersCount,
      etaSeconds: ev.speedBps > 0 ? Math.ceil(remaining / ev.speedBps) : 0,
      segmentsJson: JSON.stringify(segs),
      lastTryAt: Date.now(),
    });
  };

  const unsub = window.electronRealm.onTorrentProgress((ev) => {
    if (ev.taskId !== task._id || runner.aborted) return;
    const isTerminal = Boolean(ev.done || ev.error);
    if (updatingTorrent) {
      if (isTerminal) {
        terminalTorrent = ev;
        queuedTorrent = null;
      } else if (!terminalTorrent) {
        queuedTorrent = ev;
      }
      return;
    }
    updatingTorrent = true;
    void (async () => {
      try {
        await processTorrentEvent(ev);
        while ((terminalTorrent || queuedTorrent) && !runner.aborted) {
          const nextEv = terminalTorrent ?? queuedTorrent!;
          if (terminalTorrent) {
            terminalTorrent = null;
            queuedTorrent = null;
          } else {
            queuedTorrent = null;
          }
          await processTorrentEvent(nextEv);
        }
      } finally {
        updatingTorrent = false;
      }
    })();
  });

  runner.unsubTorrent = unsub;
  activeRunners.set(task._id, runner);
}

async function runWebHlsDownload(
  initialTask: DownloadTask,
  runner: ActiveRunner
) {
  const manifestRes = await fetch("/api/hls-manifest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: initialTask.url,
      referer: initialTask.referer,
      cookiesJson: initialTask.cookiesJson,
      headersJson: initialTask.headersJson,
    }),
  });
  const manifest = await manifestRes.json();
  if (runner.aborted) return;
  if (!manifest?.ok || !Array.isArray(manifest.segments) || manifest.segments.length === 0) {
    throw new Error(manifest?.error || "No HLS segments found in playlist");
  }

  const allUrls: string[] = manifest.initSegment
    ? [manifest.initSegment, ...manifest.segments]
    : [...manifest.segments];

  const totalCount = allUrls.length;
  const segBuffers = new Array<Uint8Array | undefined>(totalCount);
  const segProgress: SegmentProgress[] = allUrls.map((_, idx) => ({
    index: idx,
    startByte: idx * 1000,
    endByte: (idx + 1) * 1000 - 1,
    downloadedBytes: 0,
    state: "idle",
  }));

  let task: DownloadTask = {
    ...initialTask,
    totalBytes: totalCount * 1000,
    downloadedBytes: 0,
    segmentsJson: JSON.stringify(segProgress.slice(0, 32)),
  };
  await realmDb.upsert("DownloadTask", task);

  let nextIdx = 0;
  let totalRealBytes = 0;
  let completedCount = 0;

  const worker = async () => {
    while (!runner.aborted && nextIdx < totalCount) {
      const idx = nextIdx++;
      segProgress[idx].state = "active";
      const t0 = performance.now();
      const res = await fetchFullStream({
        url: allUrls[idx],
        referer: task.referer,
        cookiesJson: task.cookiesJson,
        headersJson: task.headersJson,
      });
      if (runner.aborted) return;
      if (!res.ok || !res.bytes) {
        throw new Error(res.error || `Segment ${idx + 1} failed (HTTP ${res.status})`);
      }

      segBuffers[idx] = res.bytes;
      totalRealBytes += res.bytes.byteLength;
      if (totalRealBytes > BROWSER_RAM_REAL_LIMIT_BYTES) {
        throw new Error("HLS stream exceeds 80 MB browser limit; use desktop app for large streams");
      }

      completedCount++;
      segProgress[idx].downloadedBytes = 1000;
      segProgress[idx].state = "done";

      const elapsed = Math.max(0.05, (performance.now() - t0) / 1000);
      const speedBps = Math.round(res.bytes.byteLength / elapsed);
      const estTotal = Math.round((totalRealBytes / completedCount) * totalCount);
      const remainingBytes = Math.max(0, estTotal - totalRealBytes);

      const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
      const latest = allTasks.find((t) => t._id === task._id) || task;
      await realmDb.upsert("DownloadTask", {
        ...latest,
        totalBytes: estTotal,
        downloadedBytes: totalRealBytes,
        speedBps,
        etaSeconds: speedBps > 0 ? Math.ceil(remainingBytes / speedBps) : 0,
        segmentsJson: JSON.stringify(segProgress.slice(0, 32)),
        lastTryAt: Date.now(),
      });
    }
  };

  const workerCount = Math.min(Math.max(1, task.connections), Math.min(8, totalCount));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  if (runner.aborted) return;

  const orderedParts: BlobPart[] = [];
  for (let i = 0; i < totalCount; i++) {
    const chunk = segBuffers[i];
    if (chunk) orderedParts.push(new Uint8Array(chunk));
  }
  const blob = new Blob(orderedParts, { type: "video/mp2t" });
  completedBlobs.set(task._id, blob);
  const sha256 = await computeBlobSha256(blob);

  const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
  const latest = allTasks.find((t) => t._id === task._id) || task;
  await realmDb.upsert("DownloadTask", {
    ...latest,
    status: "complete",
    downloadedBytes: blob.size,
    totalBytes: blob.size,
    speedBps: 0,
    etaSeconds: 0,
    sha256,
    segmentsJson: JSON.stringify(segProgress.slice(0, 32).map((s) => ({ ...s, state: "done", downloadedBytes: 1000 }))),
    lastTryAt: Date.now(),
  });
  activeRunners.delete(task._id);
}

async function runWebRealDownload(
  initialTask: DownloadTask,
  getLatestSettings: () => AppSettings,
  boundInterfaces: NetworkInterfaceInfo[]
) {
  const runner: ActiveRunner = {
    taskId: initialTask._id,
    aborted: false,
    realBuffers: new Map(),
  };
  activeRunners.set(initialTask._id, runner);

  let task = initialTask;
  try {
    if (task.isHls || /\.(m3u8|mpd)(?:$|[?#])/i.test(task.url)) {
      await runWebHlsDownload(task, runner);
      return;
    }

    if (!task.totalBytes || task.totalBytes <= 0 || !task.acceptRanges) {
      const probe = await probeRemoteUrl(
        task.url,
        task.referer,
        task.cookiesJson,
        task.headersJson
      );
      if (runner.aborted) return;
      if (!probe.ok) {
        throw new Error(probe.error || `HTTP ${probe.status || "Connection failed"}`);
      }
      const total = probe.totalBytes > 0 ? probe.totalBytes : task.totalBytes;
      if (total > BROWSER_RAM_REAL_LIMIT_BYTES) {
        throw new Error(
          getLatestSettings().language === "ar"
            ? "الملف أكبر من 80 ميجابايت؛ استخدم تطبيق Windows للحفظ المباشر على القرص"
            : "File exceeds 80 MB browser limit; use Windows desktop app for direct disk download"
        );
      }
      const conns = probe.acceptRanges && total > 0 ? task.connections : 1;
      const segs = buildInitialSegments(total, conns, 0);
      task = {
        ...task,
        fileName: probe.fileName || task.fileName,
        totalBytes: total,
        acceptRanges: probe.acceptRanges,
        connections: conns,
        segmentsJson: JSON.stringify(segs),
      };
      await realmDb.upsert("DownloadTask", task);
    }

    // Fallback when server does not support Range or Content-Length is unknown
    if (!task.acceptRanges || !task.totalBytes || task.totalBytes <= 0) {
      const fullRes = await fetchFullStream({
        url: task.url,
        referer: task.referer,
        cookiesJson: task.cookiesJson,
        headersJson: task.headersJson,
      });
      if (runner.aborted) return;
      if (!fullRes.ok || !fullRes.bytes) {
        throw new Error(fullRes.error || `HTTP ${fullRes.status}`);
      }
      const blob = new Blob([new Uint8Array(fullRes.bytes)]);
      completedBlobs.set(task._id, blob);
      const sha256 = await computeBlobSha256(blob);
      const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
      const latest = allTasks.find((t) => t._id === task._id) || task;
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "complete",
        downloadedBytes: blob.size,
        totalBytes: blob.size,
        speedBps: 0,
        etaSeconds: 0,
        sha256,
        segmentsJson: JSON.stringify(
          buildInitialSegments(blob.size, 1, 1)
        ),
        lastTryAt: Date.now(),
      });
      activeRunners.delete(task._id);
      return;
    }

    const segments: SegmentProgress[] = JSON.parse(task.segmentsJson);
    let nextSegIdx = 0;
    const ifaceSpeedMap = new Map<string, number>();

    const buildWebInterfaceStats = (resetSpeed = false): InterfaceTrafficStat[] => {
      if (boundInterfaces.length === 0) return [];
      const totalsByIp = new Map<string, number>();
      for (const iface of boundInterfaces) {
        totalsByIp.set(iface.address, 0);
      }
      for (const s of segments) {
        if (s.interfaceIp) {
          totalsByIp.set(s.interfaceIp, (totalsByIp.get(s.interfaceIp) || 0) + s.downloadedBytes);
        }
      }
      const grandTotal = Math.max(
        1,
        Array.from(totalsByIp.values()).reduce((sum, n) => sum + n, 0)
      );
      return boundInterfaces
        .map((iface) => {
          const downloadedBytes = totalsByIp.get(iface.address) || 0;
          return {
            ip: iface.address,
            name: iface.name,
            type: iface.type,
            speedBps: resetSpeed ? 0 : ifaceSpeedMap.get(iface.address) || 0,
            downloadedBytes,
            sharePct: Math.round((downloadedBytes / grandTotal) * 100),
          };
        })
        .sort((a, b) => b.downloadedBytes - a.downloadedBytes);
    };

    const fetchNextSegment = async (workerIdx: number): Promise<void> => {
      const primaryIface =
        boundInterfaces.length > 0 ? boundInterfaces[workerIdx % boundInterfaces.length] : undefined;

      while (!runner.aborted && nextSegIdx < segments.length) {
        const idx = nextSegIdx++;
        const seg = segments[idx];
        if (seg.state === "done") continue;

        let activeIface = primaryIface;
        seg.state = "active";
        seg.interfaceIp = activeIface?.address;
        seg.interfaceName = activeIface?.name;

        const t0 = performance.now();
        const subChunks: Uint8Array[] = [];
        const segLen = seg.endByte - seg.startByte + 1;
        let cursor = seg.startByte;
        let segTotalLen = 0;

        while (cursor <= seg.endByte && !runner.aborted) {
          const subEnd = Math.min(seg.endByte, cursor + MAX_STREAM_CHUNK_BYTES - 1);
          let res = await fetchRangeSubChunk({
            url: task.url,
            start: cursor,
            end: subEnd,
            referer: task.referer,
            cookiesJson: task.cookiesJson,
            headersJson: task.headersJson,
            localAddress: activeIface?.address,
          });

          if (!res.ok && res.status !== 410 && activeIface) {
            activeIface = boundInterfaces.find((i) => i.address !== activeIface?.address);
            seg.interfaceIp = activeIface?.address;
            seg.interfaceName = activeIface?.name;
            res = await fetchRangeSubChunk({
              url: task.url,
              start: cursor,
              end: subEnd,
              referer: task.referer,
              cookiesJson: task.cookiesJson,
              headersJson: task.headersJson,
              localAddress: activeIface?.address,
            });
          }

          if (res.status === 410) {
            runner.aborted = true;
            activeRunners.delete(task._id);
            await realmDb.upsert("DownloadTask", {
              ...task,
              status: "error_410",
              speedBps: 0,
              errorMessage: "HTTP 410 Gone — Link expired",
            });
            return;
          }

          if (!res.ok || !res.bytes) {
            throw new Error(res.error || `HTTP ${res.status}`);
          }

          subChunks.push(res.bytes);
          segTotalLen += res.bytes.byteLength;
          cursor = subEnd + 1;
          seg.downloadedBytes = Math.min(segLen, segTotalLen);
        }

        if (runner.aborted) return;

        const mergedSeg = new Uint8Array(segTotalLen);
        let offset = 0;
        for (const c of subChunks) {
          mergedSeg.set(c, offset);
          offset += c.byteLength;
        }
        runner.realBuffers.set(idx, mergedSeg);
        seg.downloadedBytes = segLen;
        seg.state = "done";

        const elapsedSec = Math.max(0.05, (performance.now() - t0) / 1000);
        const segSpeed = Math.round(segLen / elapsedSec);
        if (activeIface?.address) {
          ifaceSpeedMap.set(activeIface.address, segSpeed);
        }
        const totalLiveSpeed =
          ifaceSpeedMap.size > 0
            ? Array.from(ifaceSpeedMap.values()).reduce((sum, v) => sum + v, 0)
            : segSpeed;
        const settings = getLatestSettings();
        const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
        const latest = allTasks.find((t) => t._id === task._id) || task;
        const limitKbps =
          latest.bandwidthLimitKbps > 0 ? latest.bandwidthLimitKbps : settings.globalBandwidthLimitKbps;
        if (limitKbps > 0) {
          const targetSec = segLen / (limitKbps * 1024);
          if (targetSec > elapsedSec) {
            await new Promise((r) => setTimeout(r, Math.min(2000, (targetSec - elapsedSec) * 1000)));
          }
        }

        const totalDone = segments.reduce((acc, s) => acc + s.downloadedBytes, 0);
        const remaining = Math.max(0, latest.totalBytes - totalDone);
        const webIfaceStats = buildWebInterfaceStats(false);
        await realmDb.upsert("DownloadTask", {
          ...latest,
          downloadedBytes: Math.min(latest.totalBytes, totalDone),
          speedBps: totalLiveSpeed,
          etaSeconds: totalLiveSpeed > 0 ? Math.ceil(remaining / totalLiveSpeed) : 0,
          segmentsJson: JSON.stringify(segments),
          interfaceStatsJson:
            webIfaceStats.length > 0 ? JSON.stringify(webIfaceStats) : latest.interfaceStatsJson,
          lastTryAt: Date.now(),
        });
      }
    };

    const workerCount = Math.min(task.connections, segments.length);
    await Promise.all(Array.from({ length: workerCount }, (_, workerIdx) => fetchNextSegment(workerIdx)));

    if (runner.aborted) return;

    const orderedParts: BlobPart[] = [];
    for (let i = 0; i < segments.length; i++) {
      const chunk = runner.realBuffers.get(i);
      if (chunk) orderedParts.push(new Uint8Array(chunk));
    }
    const blob = new Blob(orderedParts);
    completedBlobs.set(task._id, blob);
    const sha256 = await computeBlobSha256(blob);

    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;
    const finalWebIfaceStats = buildWebInterfaceStats(true);
    await realmDb.upsert("DownloadTask", {
      ...latest,
      status: "complete",
      downloadedBytes: blob.size || latest.totalBytes,
      totalBytes: blob.size || latest.totalBytes,
      speedBps: 0,
      etaSeconds: 0,
      sha256,
      segmentsJson: JSON.stringify(segments.map((s) => ({ ...s, state: "done" }))),
      interfaceStatsJson:
        finalWebIfaceStats.length > 0
          ? JSON.stringify(finalWebIfaceStats)
          : latest.interfaceStatsJson,
      lastTryAt: Date.now(),
    });
    activeRunners.delete(task._id);
  } catch (err) {
    activeRunners.delete(task._id);
    if (runner.aborted) return;
    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;
    await realmDb.upsert("DownloadTask", {
      ...latest,
      status: "paused",
      speedBps: 0,
      errorMessage: err instanceof Error ? err.message : "Download failed",
      lastTryAt: Date.now(),
    });
  }
}
