import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { MotrixBar, MotrixNav } from "./components/fluent/MotrixNav";
import { MotrixTasks } from "./components/fluent/MotrixTasks";
import { AddUrlModal, CreateTaskParams } from "./components/AddUrlModal";
import { BrowsersModal } from "./components/BrowsersModal";
import { DeleteTaskModal } from "./components/DeleteTaskModal";
import { DuplicateFileModal, DuplicateFilePromptData } from "./components/DuplicateFileModal";
import { ElectronRealmView } from "./components/ElectronRealmView";
import { ExclusionsView } from "./components/ExclusionsView";
import { IncomingPromptItem } from "./components/IdmDialogs";
import { UnifiedMiniWindow } from "./components/UnifiedMiniWindow";
import { MiniWindowPhase, selectMiniProgressTasks } from "./utils/miniWindowState";
import { NetworksModal } from "./components/NetworksModal";
import { PropertiesModal } from "./components/PropertiesModal";
import { SchedulerView } from "./components/SchedulerView";
import { SettingsModal } from "./components/SettingsModal";
import { UpdateModal } from "./components/UpdateModal";
import {
  getInterfaceColor,
  parseInterfaceStatsSafely,
  SparkSeries,
} from "./components/fluent/FluentTransfers";
import {
  buildInitialSegments,
  buildTaskSavePath,
  classifyFileCategory,
  DEFAULT_SETTINGS,
  realmDb,
} from "./db/realmDatabase";
import {
  parseEnabledInterfaceIps,
  pauseDownloadTask,
  probeRemoteUrl,
  rebalanceSegmentsForConnections,
  startOrResumeDownloadTask,
  stopDownloadTask,
  triggerDiskSave,
} from "./engine/downloadEngine";
import { UI_COPY } from "./i18n/translations";
import {
  AppSettings,
  DownloadCategory,
  DownloadStatus,
  DownloadTask,
  ExclusionRule,
  ScheduleJob,
  StateFilter,
  WorkspaceView,
} from "./types/app";
import { extractReadableUrlFilename, isHashOrGenericFilename } from "./utils/formatters";
import { playDownloadCompleteSound, primeNotificationAudio } from "./utils/sound";
import { isTorrentOrMagnetInput, parseMagnetUri } from "./utils/torrentParser";
import { checkForFluxGetUpdate } from "./utils/updater";

function parseHhMmToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function isScheduleJobActiveNow(job: ScheduleJob, now: Date): boolean {
  if (!job.enabled) return false;
  const startMin = parseHhMmToMinutes(job.startTime);
  const stopMin = parseHhMmToMinutes(job.stopTime);
  if (startMin === null || stopMin === null) return false;

  const day = now.getDay(); // 0=Sun .. 6=Sat
  if (job.repeat === "weekdays" && (day === 0 || day === 6)) {
    return false;
  }
  if (job.repeat === "once" && now.getTime() - job.createdAt > 24 * 3600 * 1000) {
    return false;
  }

  const curMin = now.getHours() * 60 + now.getMinutes();
  if (startMin <= stopMin) {
    return curMin >= startMin && curMin < stopMin;
  }
  // Overnight window (e.g. 23:00 -> 06:00)
  return curMin >= startMin || curMin < stopMin;
}

function isMonitorableClipboardUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\s]/.test(trimmed)) return false;
  if (isTorrentOrMagnetInput(trimmed)) return true;
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) return false;

  const withoutHash = trimmed.split("#")[0];
  const lower = withoutHash.toLowerCase();
  const pathPart = lower.split("?")[0];

  const extMatch = /\.(zip|rar|7z|tar|gz|bz2|xz|iso|img|exe|msi|dmg|pkg|deb|rpm|appimage|apk|mp4|mkv|webm|avi|mov|flv|m4v|mp3|flac|wav|m4a|aac|ogg|pdf|docx?|xlsx?|pptx?|epub|torrent|m3u8|mpd)$/i;
  if (extMatch.test(pathPart)) return true;

  if (
    /youtube\.com\/(watch|playlist|shorts)|youtu\.be\/|vimeo\.com\/\d+|soundcloud\.com\/|dailymotion\.com\/video|dai\.ly\/|facebook\.com\/.*(video|reel|watch)|fb\.watch\/|instagram\.com\/(reel|reels|p|tv)\/|(x|twitter)\.com\/.*\/status|tiktok\.com\/.*video/i.test(
      withoutHash
    )
  ) {
    return true;
  }

  if (/[?&](download|file|filename)=/i.test(lower) || /\/download(\/|$)/i.test(pathPart)) {
    return true;
  }

  return false;
}

function buildIndexedFileName(fileName: string, index: number): string {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx > 0) {
    const stem = fileName.slice(0, dotIdx);
    const ext = fileName.slice(dotIdx);
    return `${stem} (${index})${ext}`;
  }
  return `${fileName} (${index})`;
}

interface EnqueueUrlParams {
  url: string;
  fileName?: string;
  connections?: number;
  bandwidthLimitKbps?: number;
  totalBytes?: number;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
  mimeType?: string;
  isHls?: boolean;
  convertToMp4?: boolean;
  mode?: "real" | "simulated";
  acceptRanges?: boolean;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  startedBySchedule?: boolean;
  formatId?: string;
  isAudioOnly?: boolean;
}

interface EnqueueUrlOptions {
  startImmediately?: boolean;
  silentToast?: boolean;
  conflictResolution?: "rename" | "overwrite";
}

interface PendingDuplicateResolution extends DuplicateFilePromptData {
  params: EnqueueUrlParams;
  options?: EnqueueUrlOptions;
}

export default function App() {
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [exclusions, setExclusions] = useState<ExclusionRule[]>([]);
  const [schedules, setSchedules] = useState<ScheduleJob[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [activeView, setActiveView] = useState<WorkspaceView>("downloads");
  const [subNavOpen, setSubNavOpen] = useState(true);
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<DownloadCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Expandable Task Row state
  const [addUrlOpen, setAddUrlOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [browsersOpen, setBrowsersOpen] = useState(false);
  const [networksOpen, setNetworksOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [hasUpdateAvailable, setHasUpdateAvailable] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [propertiesTaskId, setPropertiesTaskId] = useState<string | null>(null);
  const [speedHistoryMap, setSpeedHistoryMap] = useState<Record<string, number[]>>({});
  const [ifaceSpeedHistoryMap, setIfaceSpeedHistoryMap] = useState<Record<string, SparkSeries[]>>({});
  const [globalIfaceSeries, setGlobalIfaceSeries] = useState<SparkSeries[]>([]);

  // Unified Single Mini Window state (transitions in-place: start -> progress -> complete)
  const [miniOpen, setMiniOpen] = useState(false);
  const [miniPhase, setMiniPhase] = useState<MiniWindowPhase>("start");
  const [pendingStartPrompt, setPendingStartPrompt] = useState<IncomingPromptItem | null>(null);
  const [miniMonitorTaskId, setMiniMonitorTaskId] = useState<string | null>(null);
  const [completedPromptTask, setCompletedPromptTask] = useState<DownloadTask | null>(null);
  const [deleteTargetTask, setDeleteTargetTask] = useState<DownloadTask | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState<PendingDuplicateResolution | null>(null);

  // WebSocket & Extension Interception state
  const [wsConnected, setWsConnected] = useState(false);
  const [localPort10007Active, setLocalPort10007Active] = useState(false);
  const [bridgePort, setBridgePort] = useState<number | null>(null);
  const [interceptionPaused, setInterceptionPaused] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Frameless window state (Tauri v2 or browser fullscreen)
  const [isMaximized, setIsMaximized] = useState(false);

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const miniMonitorTaskIdRef = useRef(miniMonitorTaskId);
  miniMonitorTaskIdRef.current = miniMonitorTaskId;
  const miniPhaseRef = useRef<MiniWindowPhase>(miniPhase);
  miniPhaseRef.current = miniPhase;
  const miniOpenRef = useRef(miniOpen);
  miniOpenRef.current = miniOpen;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const schedulesRef = useRef(schedules);
  schedulesRef.current = schedules;
  const exclusionsRef = useRef(exclusions);
  exclusionsRef.current = exclusions;
  const interceptionPausedRef = useRef(interceptionPaused);
  interceptionPausedRef.current = interceptionPaused;

  const prevStatusesRef = useRef<Map<string, DownloadStatus>>(new Map());
  const initializedStatusesRef = useRef(false);
  const promotingQueueRef = useRef(false);
  const startingIdsRef = useRef<Set<string>>(new Set());
  const lastClipboardRef = useRef<string>("");

  const openMiniMonitorForTask = useCallback(
    (task: DownloadTask, extraTasks?: DownloadTask[]) => {
      setPendingStartPrompt(null);
      setMiniMonitorTaskId(task._id);
      miniPhaseRef.current = "progress";
      setMiniPhase("progress");
      setTasks((prev) => (prev.some((t) => t._id === task._id) ? prev : [task, ...prev]));
      if (!tasksRef.current.some((t) => t._id === task._id)) {
        tasksRef.current = [task, ...tasksRef.current];
      }
      const sourceList = extraTasks
        ? [task, ...extraTasks.filter((t) => t._id !== task._id)]
        : tasksRef.current;
      const activeSubset = sourceList.filter(
        (t) => t._id === task._id || t.status === "downloading" || t.status === "merging"
      );
      if (window.electronRealm?.openPopupDialog) {
        window.electronRealm
          .openPopupDialog(
            "mini",
            {
              phase: "progress",
              explicit: true,
              focusedTaskId: task._id,
              tasks: activeSubset.length > 0 ? activeSubset : [task],
            },
            388,
            252
          )
          .catch(() => {});
      } else {
        setMiniOpen(true);
      }
    },
    []
  );

  const loadAllFromRealm = useCallback(async () => {
    try {
      const [tList, sList, eList, jList] = await Promise.all([
        realmDb.objects<DownloadTask>("DownloadTask"),
        realmDb.objects<AppSettings>("AppSettings"),
        realmDb.objects<ExclusionRule>("ExclusionRule"),
        realmDb.objects<ScheduleJob>("ScheduleJob"),
      ]);

      tList.sort((a, b) => b.createdAt - a.createdAt);
      setTasks(tList);
      setSpeedHistoryMap((prev) => {
        const next = { ...prev };
        for (const task of tList) {
          const hist = next[task._id] ? [...next[task._id]] : [0];
          const sample = task.status === "downloading" ? task.speedBps : 0;
          if (hist[hist.length - 1] !== sample || task.status === "downloading") {
            hist.push(sample);
            if (hist.length > 24) hist.shift();
            next[task._id] = hist;
          }
        }
        return next;
      });
      setIfaceSpeedHistoryMap((prev) => {
        const next = { ...prev };
        for (const task of tList) {
          const stats = parseInterfaceStatsSafely(task.interfaceStatsJson);
          if (stats.length === 0) continue;
          const prevSeries = next[task._id] || [];
          const usedColors = new Set<string>();
          next[task._id] = stats.map((st, idx) => {
            const existing = prevSeries.find((s) => s.id === st.ip);
            const color = existing?.color || getInterfaceColor(idx, st.type, usedColors);
            usedColors.add(color);
            const hist = existing ? [...existing.data] : [0];
            const spd = task.status === "downloading" ? st.speedBps : 0;
            if (hist[hist.length - 1] !== spd || task.status === "downloading") {
              hist.push(spd);
              if (hist.length > 24) hist.shift();
            }
            return {
              id: st.ip,
              name: st.name,
              type: st.type,
              color,
              data: hist,
              speedBps: spd,
              downloadedBytes: st.downloadedBytes,
              sharePct: st.sharePct,
            };
          });
        }
        return next;
      });
      if (sList[0]) {
        const nextSettings = { ...DEFAULT_SETTINGS, ...sList[0] };
        setSettings((prev) =>
          JSON.stringify(prev) === JSON.stringify(nextSettings) ? prev : nextSettings
        );
      }
      setExclusions((prev) =>
        JSON.stringify(prev) === JSON.stringify(eList) ? prev : eList
      );
      setSchedules((prev) =>
        JSON.stringify(prev) === JSON.stringify(jList) ? prev : jList
      );
    } catch (err) {
      console.error("Failed to load Realm DB:", err);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadAllFromRealm();
    const unsub = realmDb.subscribe(() => {
      loadAllFromRealm();
    });
    return () => {
      unsub();
    };
  }, [loadAllFromRealm]);

  // Subtle startup check for FluxGet updates (non-blocking)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      checkForFluxGetUpdate()
        .then((res) => {
          if (res.ok && res.hasUpdate) setHasUpdateAvailable(true);
        })
        .catch(() => {});
    }, 3500);
    return () => window.clearTimeout(timer);
  }, []);

  // Aggregate per-network speed history across active Multi-WAN downloads every 1s for the sidebar chart
  useEffect(() => {
    const id = window.setInterval(() => {
      const active = tasksRef.current.filter((t) => t.status === "downloading");
      const aggMap = new Map<
        string,
        { id: string; name: string; type: ReturnType<typeof parseInterfaceStatsSafely>[number]["type"]; speedBps: number; downloadedBytes: number }
      >();
      for (const task of active) {
        for (const st of parseInterfaceStatsSafely(task.interfaceStatsJson)) {
          const cur = aggMap.get(st.ip);
          if (cur) {
            cur.speedBps += st.speedBps || 0;
            cur.downloadedBytes += st.downloadedBytes || 0;
          } else {
            aggMap.set(st.ip, {
              id: st.ip,
              name: st.name,
              type: st.type,
              speedBps: st.speedBps || 0,
              downloadedBytes: st.downloadedBytes || 0,
            });
          }
        }
      }

      setGlobalIfaceSeries((prev) => {
        if (aggMap.size === 0) {
          if (prev.length === 0) return prev;
          if (prev.every((s) => s.data.every((v) => v === 0))) return [];
          return prev.map((s) => ({
            ...s,
            speedBps: 0,
            data: [...s.data.slice(1), 0],
          }));
        }
        const usedColors = new Set<string>();
        const entries = Array.from(aggMap.values()).sort(
          (a, b) => b.downloadedBytes - a.downloadedBytes
        );
        return entries.map((item, idx) => {
          const existing = prev.find((p) => p.id === item.id);
          const color = existing?.color || getInterfaceColor(idx, item.type, usedColors);
          usedColors.add(color);
          const base = existing ? existing.data : Array(30).fill(0);
          const nextData = [...base.slice(-29), item.speedBps];
          while (nextData.length < 30) nextData.unshift(0);
          return {
            id: item.id,
            name: item.name,
            type: item.type,
            color,
            data: nextData,
            speedBps: item.speedBps,
            downloadedBytes: item.downloadedBytes,
          };
        });
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Prime Web Audio context on first user gesture so completion chime always plays reliably
  useEffect(() => {
    const unlock = () => {
      primeNotificationAudio();
    };
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Apply theme, RTL/LTR direction & native Tauri vibrancy tint
  useEffect(() => {
    const root = document.documentElement;
    const isDark = settings.theme === "dark";
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
    window.electronRealm?.setWindowTheme?.(isDark, settings.language).catch(() => {});
  }, [settings.theme, settings.language]);

  // Sync frameless window maximize/fullscreen state
  useEffect(() => {
    const syncMax = async () => {
      if (window.electronRealm?.isWindowMaximized) {
        try {
          const max = await window.electronRealm.isWindowMaximized();
          setIsMaximized(Boolean(max));
        } catch {
          // ignore
        }
      } else {
        setIsMaximized(Boolean(document.fullscreenElement));
      }
    };
    syncMax();
    const unsubResize = window.electronRealm?.onWindowResized?.(() => {
      void syncMax();
    });
    const onFs = () => setIsMaximized(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      unsubResize?.();
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  const checkExclusionMatch = useCallback((url: string, totalBytes?: number): string | null => {
    const currentSettings = settingsRef.current;
    const activeRules = exclusionsRef.current.filter((r) => r.enabled);
    const lowerUrl = url.toLowerCase();

    for (const rule of activeRules) {
      if (rule.ruleType === "domain" && lowerUrl.includes(rule.pattern.toLowerCase())) {
        return currentSettings.language === "ar"
          ? `تم تجاهل الرابط حسب قاعدة الاستبعاد (${rule.pattern})`
          : `Bypassed by exclusion rule (${rule.pattern})`;
      }
      if (
        rule.ruleType === "extension" &&
        lowerUrl.split(/[?#]/)[0].endsWith(rule.pattern.toLowerCase())
      ) {
        return currentSettings.language === "ar"
          ? `تم تجاهل الامتداد المستبعد (${rule.pattern})`
          : `Bypassed excluded extension (${rule.pattern})`;
      }
    }

    return null;
  }, []);

  const enqueueIncomingUrl = useCallback(
    async (params: EnqueueUrlParams, options?: EnqueueUrlOptions) => {
      const currentSettings = settingsRef.current;
      const excludedReason = checkExclusionMatch(params.url, params.totalBytes);
      if (excludedReason) {
        if (!options?.silentToast) showToast(excludedReason);
        if (miniPhaseRef.current === "start" || miniPhaseRef.current === "progress") {
          const activeNow = selectMiniProgressTasks(tasksRef.current, null);
          if (activeNow.length === 0) {
            miniPhaseRef.current = "start";
            setMiniPhase("start");
            setPendingStartPrompt(null);
            setMiniMonitorTaskId(null);
            setMiniOpen(false);
            window.electronRealm?.hidePopupDialog?.("mini", true).catch(() => {});
          }
        }
        return;
      }

      const startImmediately = options?.startImmediately ?? true;
      const isMagnet = /^magnet:\?/i.test(params.url);
      const isTorrent = Boolean(params.isTorrent || isTorrentOrMagnetInput(params.url));
      const magnetMeta = isMagnet ? parseMagnetUri(params.url) : null;

      const readableFromUrl = extractReadableUrlFilename(params.url);
      let derivedName =
        (params.fileName && !isHashOrGenericFilename(params.fileName) ? params.fileName : "") ||
        magnetMeta?.name ||
        (!isHashOrGenericFilename(readableFromUrl) ? readableFromUrl : "") ||
        params.fileName ||
        readableFromUrl ||
        `download_${Date.now()}.bin`;

      let totalBytes =
        params.totalBytes && params.totalBytes > 0
          ? params.totalBytes
          : 0;
      let resolvedMime = params.mimeType;
      let resolvedAcceptRanges = params.acceptRanges;

      if (!isTorrent && /^https?:\/\//i.test(params.url) && isHashOrGenericFilename(derivedName)) {
        try {
          const probed = await probeRemoteUrl(params.url, params.referer);
          if (probed.ok) {
            if (probed.fileName && !isHashOrGenericFilename(probed.fileName)) {
              derivedName = probed.fileName;
            }
            if (probed.totalBytes > 0 && totalBytes <= 0) {
              totalBytes = probed.totalBytes;
            }
            if (probed.contentType && !resolvedMime) {
              resolvedMime = probed.contentType;
            }
            if (probed.acceptRanges !== undefined) {
              resolvedAcceptRanges = probed.acceptRanges;
            }
          }
        } catch {
          // fall back cleanly
        }
      }

      const conns = Math.max(1, Math.min(32, params.connections ?? currentSettings.maxConnections));
      const isHls = Boolean(
        !isTorrent && (params.isHls || /\.(m3u8|mpd)(?:$|[?#])/i.test(params.url) || /\.ts$/i.test(derivedName))
      );
      const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const sep = currentSettings.downloadDir.includes("\\") ? "\\" : "/";
      const category = isTorrent
        ? "Other"
        : classifyFileCategory(derivedName, resolvedMime);
      const organizeByCategory = currentSettings.organizeByCategory ?? true;

      const existingTasks = await realmDb.objects<DownloadTask>("DownloadTask");

      let finalFileName = derivedName;
      let targetSavePath = buildTaskSavePath(
        currentSettings.downloadDir,
        category,
        finalFileName,
        organizeByCategory
      );

      const diskCheck = await window.electronRealm
        ?.checkFileExists?.(targetSavePath)
        .catch(() => null);
      const existingTaskConflict = existingTasks.find(
        (t) => t.savePath.toLowerCase() === targetSavePath.toLowerCase()
      );
      const hasConflict = Boolean(diskCheck?.exists || existingTaskConflict);

      if (hasConflict) {
        let suggestedFileName = diskCheck?.suggestedFileName || finalFileName;
        let suggestedSavePath = diskCheck?.suggestedPath || targetSavePath;
        const nameMatchesConflict = (candPath: string) =>
          existingTasks.some((t) => t.savePath.toLowerCase() === candPath.toLowerCase());

        if (
          suggestedSavePath.toLowerCase() === targetSavePath.toLowerCase() ||
          nameMatchesConflict(suggestedSavePath)
        ) {
          for (let i = 1; i < 1000; i++) {
            const candName = isTorrent
              ? `${derivedName} (${i})`
              : buildIndexedFileName(derivedName, i);
            const candPath = buildTaskSavePath(
              currentSettings.downloadDir,
              category,
              candName,
              organizeByCategory
            );
            if (nameMatchesConflict(candPath)) continue;
            const candDisk = await window.electronRealm
              ?.checkFileExists?.(candPath)
              .catch(() => null);
            if (!candDisk?.exists) {
              suggestedFileName = candName;
              suggestedSavePath = candPath;
              break;
            }
          }
        }

        if (!options?.conflictResolution) {
          if (options?.silentToast) {
            finalFileName = suggestedFileName;
            targetSavePath = suggestedSavePath;
          } else {
            setDuplicatePrompt({
              params: {
                ...params,
                fileName: derivedName,
                totalBytes,
                mimeType: resolvedMime,
                acceptRanges: resolvedAcceptRanges,
                isTorrent,
                torrentInfoHash: params.torrentInfoHash || magnetMeta?.infoHash,
                torrentTrackersJson:
                  params.torrentTrackersJson ||
                  (magnetMeta ? JSON.stringify(magnetMeta.trackers) : undefined),
              },
              options,
              fileName: derivedName,
              savePath: targetSavePath,
              existingSizeBytes:
                diskCheck?.sizeBytes || existingTaskConflict?.totalBytes || 0,
              suggestedFileName,
              suggestedSavePath,
              isTorrent,
            });
            setPendingStartPrompt(null);
            setMiniOpen(false);
            miniPhaseRef.current = "start";
            setMiniPhase("start");
            setMiniMonitorTaskId(null);
            window.electronRealm?.hidePopupDialog?.("mini", true).catch(() => {});
            window.electronRealm?.presentWindow?.().catch(() => {});
            return;
          }
        } else if (options.conflictResolution === "rename") {
          finalFileName = suggestedFileName;
          targetSavePath = suggestedSavePath;
        }
      }

      const activeCount = existingTasks.filter(
        (t) =>
          t.status === "downloading" ||
          t.status === "merging" ||
          startingIdsRef.current.has(t._id)
      ).length;
      const maxConc = Math.max(1, currentSettings.maxConcurrentDownloads ?? 2);
      const canStartNow = startImmediately && activeCount < maxConc;

      const newTask: DownloadTask = {
        _id: taskId,
        fileName: finalFileName,
        url: params.url,
        category,
        status: startImmediately ? "queued" : "paused",
        totalBytes,
        downloadedBytes: 0,
        speedBps: 0,
        etaSeconds: 0,
        connections: conns,
        bandwidthLimitKbps: params.bandwidthLimitKbps ?? 0,
        lastTryAt: Date.now(),
        createdAt: Date.now(),
        savePath: targetSavePath,
        tempPath: `${currentSettings.tempDir}${sep}${taskId}`,
        referer: params.referer,
        cookiesJson: params.cookiesJson,
        headersJson: params.headersJson,
        segmentsJson: JSON.stringify(buildInitialSegments(totalBytes, conns, 0)),
        isHls,
        convertToMp4: Boolean(params.convertToMp4 ?? (isHls && currentSettings.autoConvertMp4)),
        mode: "real",
        acceptRanges: resolvedAcceptRanges,
        isTorrent,
        torrentInfoHash: params.torrentInfoHash || magnetMeta?.infoHash,
        torrentTrackersJson:
          params.torrentTrackersJson ||
          (magnetMeta ? JSON.stringify(magnetMeta.trackers) : undefined),
        torrentFilesJson: params.torrentFilesJson,
        torrentSelectedFilesJson: params.torrentSelectedFilesJson,
        torrentBase64: params.torrentBase64,
        startedBySchedule: params.startedBySchedule,
        formatId: params.formatId,
        isAudioOnly: params.isAudioOnly,
        allowOverwrite: options?.conflictResolution === "overwrite",
      };

      if (canStartNow) {
        startingIdsRef.current.add(newTask._id);
      }

      await realmDb.upsert("DownloadTask", newTask);

      if (canStartNow) {
        try {
          if (currentSettings.showIdmProgressDialog !== false) {
            openMiniMonitorForTask(newTask, existingTasks);
          }
          await startOrResumeDownloadTask(
            newTask,
            () => settingsRef.current,
            () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
          );
        } finally {
          startingIdsRef.current.delete(newTask._id);
        }
      } else if (!startImmediately) {
        miniPhaseRef.current = "start";
        setMiniPhase("start");
        setPendingStartPrompt(null);
        setMiniOpen(false);
        if (!options?.silentToast) {
          showToast(
            currentSettings.language === "ar"
              ? "تمت إضافة المهمة للتنزيل لاحقاً"
              : "Added for later download"
          );
        }
      } else {
        const activeNow = selectMiniProgressTasks(existingTasks, miniMonitorTaskIdRef.current);
        if (activeNow.length > 0 && currentSettings.showIdmProgressDialog !== false) {
          openMiniMonitorForTask(activeNow[0], existingTasks);
        } else {
          miniPhaseRef.current = "start";
          setMiniPhase("start");
          setPendingStartPrompt(null);
          setMiniMonitorTaskId(null);
          setMiniOpen(false);
          window.electronRealm?.hidePopupDialog?.("mini", true).catch(() => {});
        }
        if (!options?.silentToast) {
          showToast(
            currentSettings.language === "ar"
              ? `أُضيفت إلى طابور الانتظار (الحد المتزامن: ${maxConc})`
              : `Added to queue (concurrent limit: ${maxConc})`
          );
        }
      }
    },
    [checkExclusionMatch, openMiniMonitorForTask, showToast]
  );

  const enqueueBatchItems = useCallback(
    async (items: CreateTaskParams[]) => {
      if (items.length === 0) return;
      for (const item of items) {
        await enqueueIncomingUrl(item, { startImmediately: true, silentToast: true });
      }
      const lang = settingsRef.current.language;
      showToast(
        lang === "ar"
          ? `تمت إضافة ${items.length} مهمة إلى قائمة التنزيل والانتظار`
          : `Enqueued ${items.length} download(s)`
      );
    },
    [enqueueIncomingUrl, showToast]
  );

  const routeIncomingExternalLink = useCallback(
    (rawItem: IncomingPromptItem) => {
      const excludedReason = checkExclusionMatch(rawItem.url, rawItem.totalBytes);
      if (excludedReason) {
        showToast(excludedReason);
        return;
      }

      const isMagnet = /^magnet:\?/i.test(rawItem.url);
      const isTorrent = Boolean(rawItem.isTorrent || isTorrentOrMagnetInput(rawItem.url));
      const magnetMeta = isMagnet ? parseMagnetUri(rawItem.url) : null;
      const urlReadable = extractReadableUrlFilename(rawItem.url);
      const preferredFileName =
        rawItem.fileName && !isHashOrGenericFilename(rawItem.fileName)
          ? rawItem.fileName
          : !isHashOrGenericFilename(urlReadable)
          ? urlReadable
          : rawItem.fileName;

      const enriched: IncomingPromptItem = {
        ...rawItem,
        isTorrent,
        fileName: preferredFileName || magnetMeta?.name,
        torrentInfoHash: rawItem.torrentInfoHash || magnetMeta?.infoHash,
        torrentTrackersJson:
          rawItem.torrentTrackersJson ||
          (magnetMeta ? JSON.stringify(magnetMeta.trackers) : undefined),
      };

      if (settingsRef.current.showIdmStartDialog !== false) {
        miniPhaseRef.current = "start";
        setMiniPhase("start");
        setPendingStartPrompt(enriched);
        if (window.electronRealm?.openPopupDialog) {
          window.electronRealm
            .openPopupDialog("mini", { phase: "start", explicit: true, startItem: enriched }, 388, 390)
            .catch(() => {});
        } else {
          setMiniOpen(true);
        }
      } else {
        void enqueueIncomingUrl(enriched, { startImmediately: true });
      }
    },
    [checkExclusionMatch, enqueueIncomingUrl, showToast]
  );

  // Sync live tasks into standalone external unified Mini Window when in progress phase
  useEffect(() => {
    if (!loaded) return;
    if (miniPhaseRef.current !== "progress") return;
    const focusId = miniMonitorTaskIdRef.current;
    const relevant = selectMiniProgressTasks(tasks, focusId);
    if (relevant.length === 0) {
      if (focusId && startingIdsRef.current.has(focusId)) {
        return;
      }
      const hasJustCompleted = tasks.some((t) => {
        const prev = prevStatusesRef.current.get(t._id);
        return (prev === "downloading" || prev === "merging") && t.status === "complete";
      });
      if (hasJustCompleted) {
        return;
      }
      miniPhaseRef.current = "start";
      setMiniPhase("start");
      setMiniMonitorTaskId(null);
      setMiniOpen(false);
      window.electronRealm
        ?.syncPopupPayload?.("mini", {
          phase: "progress",
          focusedTaskId: null,
          tasks: [],
        })
        .catch(() => {});
      return;
    }
    window.electronRealm
      ?.syncPopupPayload?.("mini", {
        phase: "progress",
        focusedTaskId: focusId,
        tasks: relevant,
      })
      .catch(() => {});
  }, [tasks, loaded, miniMonitorTaskId, miniPhase]);

  // Listen to standalone Tauri popup confirmations & mini-window controls
  useEffect(() => {
    if (!window.electronRealm?.onPopupAction) return;

    const unsubClosed = window.electronRealm.onPopupAction<{ phase?: string }>(
      "popup:closed",
      () => {
        miniPhaseRef.current = "start";
        setMiniPhase("start");
        setPendingStartPrompt(null);
        setCompletedPromptTask(null);
        setMiniMonitorTaskId(null);
        setMiniOpen(false);
      }
    );

    const unsubStart = window.electronRealm.onPopupAction<{
      confirmed?: IncomingPromptItem & {
        fileName: string;
        totalBytes: number;
        mode: "real" | "simulated";
        acceptRanges?: boolean;
      };
      startImmediately?: boolean;
    }>("popup:start-confirm", (data) => {
      if (data?.confirmed?.url) {
        void enqueueIncomingUrl(data.confirmed, {
          startImmediately: Boolean(data.startImmediately),
        });
      }
    });

    const unsubDisableComplete = window.electronRealm.onPopupAction(
      "popup:disable-complete-popups",
      () => {
        const next: AppSettings = {
          ...settingsRef.current,
          showIdmCompleteDialog: false,
        };
        setSettings(next);
        void realmDb.upsert("AppSettings", next);
      }
    );

    const unsubProgressSelect = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-select",
      (data) => {
        if (data?.taskId) setMiniMonitorTaskId(data.taskId);
      }
    );

    const unsubProgressPause = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-pause",
      (data) => {
        const t = tasksRef.current.find((x) => x._id === data?.taskId);
        if (t) void pauseDownloadTask(t);
      }
    );

    const unsubProgressResume = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-resume",
      (data) => {
        const t = tasksRef.current.find((x) => x._id === data?.taskId);
        if (!t || startingIdsRef.current.has(t._id)) return;
        if (t.status === "error_410") {
          setPropertiesTaskId(t._id);
          return;
        }
        const curSettings = settingsRef.current;
        const maxConc = Math.max(1, curSettings.maxConcurrentDownloads ?? 2);
        const activeCount = tasksRef.current.filter(
          (x) =>
            x._id !== t._id &&
            (x.status === "downloading" ||
              x.status === "merging" ||
              startingIdsRef.current.has(x._id))
        ).length;
        if (activeCount >= maxConc) {
          if (t.status !== "queued") {
            void realmDb.upsert("DownloadTask", {
              ...t,
              status: "queued",
              lastTryAt: Date.now(),
            });
          }
          return;
        }
        startingIdsRef.current.add(t._id);
        void startOrResumeDownloadTask(
          t,
          () => settingsRef.current,
          () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
        ).finally(() => {
          startingIdsRef.current.delete(t._id);
        });
      }
    );

    const unsubProgressCancel = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-cancel",
      (data) => {
        const t = tasksRef.current.find((x) => x._id === data?.taskId);
        if (t) {
          stopDownloadTask(t._id);
          void realmDb.remove("DownloadTask", t._id);
        }
      }
    );

    const unsubProgressCap = window.electronRealm.onPopupAction<{
      taskId?: string;
      capKbps?: number;
      connections?: number;
    }>("popup:progress-cap", (data) => {
      if (!data?.taskId) return;
      const t = tasksRef.current.find((x) => x._id === data.taskId);
      if (!t) return;
      const cap = Math.max(0, Number(data.capKbps) || 0);
      window.electronRealm
        ?.updateNativeDownloadParams?.({
          taskId: t._id,
          bandwidthLimitKbps: cap,
          globalBandwidthLimitKbps: settingsRef.current.globalBandwidthLimitKbps,
        })
        .catch(() => {});
      void realmDb.upsert("DownloadTask", { ...t, bandwidthLimitKbps: cap });
    });

    return () => {
      unsubClosed();
      unsubStart();
      unsubDisableComplete();
      unsubProgressSelect();
      unsubProgressPause();
      unsubProgressResume();
      unsubProgressCancel();
      unsubProgressCap();
    };
  }, [enqueueIncomingUrl]);

  // Connect to Local WebSocket Bridge (/ws/download in Web preview or Native IPC in Tauri/Desktop)
  useEffect(() => {
    const isDesktopRuntime =
      Boolean(window.electronRealm?.isElectron) || window.location.protocol === "file:";
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/download`;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let bridgePollTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      if (isDesktopRuntime) {
        const pollStatus = () => {
          if (disposed || !window.electronRealm?.getBridgeStatus) return;
          window.electronRealm
            .getBridgeStatus()
            .then((st) => {
              if (!disposed) {
                setWsConnected(Boolean(st?.localPort10007Active));
                setLocalPort10007Active(Boolean(st?.localPort10007Active));
                setBridgePort(typeof st?.port === "number" && st.port > 0 ? st.port : null);
              }
            })
            .catch(() => {});
        };
        pollStatus();
        bridgePollTimer = window.setInterval(pollStatus, 3000);
        return;
      }
      socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => setWsConnected(true);
      socket.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "bridge-status") {
            setLocalPort10007Active(Boolean(msg.localPort10007Active));
            setBridgePort(typeof msg.port === "number" && msg.port > 0 ? msg.port : null);
          } else if (msg.type === "incoming-download" && msg.payload?.url) {
            if (interceptionPausedRef.current) return;
            routeIncomingExternalLink({
              url: msg.payload.url,
              fileName: msg.payload.filename,
              referer: msg.payload.referer,
              mimeType: msg.payload.mimeType,
              totalBytes: msg.payload.fileSize,
              cookiesJson: msg.payload.cookies,
              headersJson: msg.payload.headers ? JSON.stringify(msg.payload.headers) : undefined,
              formatId: msg.payload.formatId,
              isAudioOnly: Boolean(msg.payload.isAudioOnly),
              isHls: Boolean(msg.payload.isHls),
            });
          }
        } catch {
          // ignore malformed frame
        }
      };
    };

    connect();

    let unsubElectron: (() => void) | undefined;
    if (window.electronRealm?.onIncomingWebSocketTask) {
      unsubElectron = window.electronRealm.onIncomingWebSocketTask((payload: unknown) => {
        const data = payload as Record<string, unknown>;
        if (typeof data?.url === "string" && !interceptionPausedRef.current) {
          routeIncomingExternalLink({
            url: data.url,
            fileName: typeof data.filename === "string" ? data.filename : undefined,
            referer: typeof data.referer === "string" ? data.referer : undefined,
            mimeType: typeof data.mimeType === "string" ? data.mimeType : undefined,
            totalBytes: typeof data.fileSize === "number" ? data.fileSize : undefined,
            cookiesJson: typeof data.cookies === "string" ? data.cookies : undefined,
            headersJson:
              data.headers && typeof data.headers === "object"
                ? JSON.stringify(data.headers)
                : undefined,
            formatId: typeof data.formatId === "string" ? data.formatId : undefined,
            isAudioOnly: Boolean(data.isAudioOnly),
            isHls: Boolean(data.isHls),
          });
        }
      });
    }

    if (window.electronRealm?.consumePendingIncomingTasks) {
      window.electronRealm.consumePendingIncomingTasks().then((pendingList) => {
        if (disposed || !Array.isArray(pendingList)) return;
        for (const payload of pendingList) {
          const data = payload as Record<string, unknown>;
          if (typeof data?.url === "string" && !interceptionPausedRef.current) {
            routeIncomingExternalLink({
              url: data.url,
              fileName: typeof data.filename === "string" ? data.filename : undefined,
              referer: typeof data.referer === "string" ? data.referer : undefined,
              mimeType: typeof data.mimeType === "string" ? data.mimeType : undefined,
              totalBytes: typeof data.fileSize === "number" ? data.fileSize : undefined,
              cookiesJson: typeof data.cookies === "string" ? data.cookies : undefined,
              headersJson:
                data.headers && typeof data.headers === "object"
                  ? JSON.stringify(data.headers)
                  : undefined,
              formatId: typeof data.formatId === "string" ? data.formatId : undefined,
              isAudioOnly: Boolean(data.isAudioOnly),
              isHls: Boolean(data.isHls),
            });
          }
        }
      }).catch(() => {});
    }

    const unsubBridgeStatus = window.electronRealm?.onBridgeStatus?.((st) => {
      setWsConnected(Boolean(st?.localPort10007Active));
      setLocalPort10007Active(Boolean(st?.localPort10007Active));
      setBridgePort(typeof st?.port === "number" && st.port > 0 ? st.port : null);
    });

    const unsubTrayPause = window.electronRealm?.onTrayPauseAll?.(() => {
      realmDb.objects<DownloadTask>("DownloadTask").then((all) => {
        all.filter((t) => t.status === "downloading").forEach((t) => pauseDownloadTask(t));
      });
    });

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (bridgePollTimer !== null) window.clearInterval(bridgePollTimer);
      if (socket) socket.close();
      unsubElectron?.();
      unsubBridgeStatus?.();
      unsubTrayPause?.();
    };
  }, [routeIncomingExternalLink]);

  // Sync proxy, exclusions & interception state to Electron Main Process
  useEffect(() => {
    if (!loaded || !window.electronRealm?.isElectron) return;
    window.electronRealm.applyProxy?.(settings).catch(() => {});
    window.electronRealm
      .updateNativeDownloadParams?.({
        globalBandwidthLimitKbps: settings.globalBandwidthLimitKbps,
      })
      .catch(() => {});
    window.electronRealm
      .syncBridgeState?.({
        interceptionPaused,
        excludedDomains: exclusions
          .filter((r) => r.enabled && r.ruleType === "domain")
          .map((r) => r.pattern),
        excludedExtensions: exclusions
          .filter((r) => r.enabled && r.ruleType === "extension")
          .map((r) => r.pattern),
        minSizeKb: 0,
      })
      .catch(() => {});
  }, [loaded, settings, exclusions, interceptionPaused]);

  // Queue promotion, IDM completion dialog trigger & post-download actions
  useEffect(() => {
    if (!loaded) return;

    if (!initializedStatusesRef.current) {
      const initMap = new Map<string, DownloadStatus>();
      for (const t of tasks) {
        initMap.set(t._id, t.status);
      }
      prevStatusesRef.current = initMap;
      initializedStatusesRef.current = true;
    } else {
      const justCompleted: DownloadTask[] = [];
      const nextMap = new Map<string, DownloadStatus>();

      for (const t of tasks) {
        const prev = prevStatusesRef.current.get(t._id);
        if ((prev === "downloading" || prev === "merging") && t.status === "complete") {
          justCompleted.push(t);
        }
        nextMap.set(t._id, t.status);
      }
      prevStatusesRef.current = nextMap;

      if (justCompleted.length > 0) {
        const latestDone = justCompleted[0];
        const curSettings = settingsRef.current;

        playDownloadCompleteSound();

        if (curSettings.showIdmCompleteDialog !== false) {
          miniPhaseRef.current = "complete";
          setMiniPhase("complete");
          setCompletedPromptTask(latestDone);
          if (window.electronRealm?.openPopupDialog) {
            window.electronRealm
              .openPopupDialog(
                "mini",
                { phase: "complete", explicit: true, completeTask: latestDone },
                388,
                268
              )
              .catch(() => {});
          } else {
            setMiniOpen(true);
          }
        } else {
          const remainingRunning = tasks.filter(
            (t) => t.status === "downloading" || t.status === "merging"
          );
          if (remainingRunning.length === 0 && miniPhaseRef.current === "progress") {
            miniPhaseRef.current = "start";
            setMiniPhase("start");
            setMiniMonitorTaskId(null);
            setMiniOpen(false);
            window.electronRealm?.hidePopupDialog?.("mini", true).catch(() => {});
          }
          window.electronRealm?.notifyNative?.({
            title: curSettings.language === "ar" ? "اكتمل التنزيل" : "Download Complete",
            body: latestDone.fileName,
          }).catch(() => {});
        }

        const anyRemainingActiveOrQueued = tasks.some(
          (t) =>
            t.status === "downloading" ||
            t.status === "merging" ||
            t.status === "queued"
        );
        const postAction = curSettings.postDownloadAction ?? "none";

        if (!anyRemainingActiveOrQueued && postAction !== "none") {
          if (postAction === "openFolder") {
            window.electronRealm?.openContainingFolder?.(latestDone.savePath).catch(() => {});
            showToast(
              curSettings.language === "ar"
                ? "تم فتح مجلد التنزيلات بعد اكتمال جميع المهام"
                : "Opened downloads folder after all tasks completed"
            );
          } else if (postAction === "sleep" || postAction === "shutdown") {
            window.electronRealm?.runPostDownloadAction?.(postAction).catch(() => {});
            showToast(
              curSettings.language === "ar"
                ? postAction === "sleep"
                  ? "اكتملت جميع التنزيلات — جاري تفعيل وضع السكون..."
                  : "اكتملت جميع التنزيلات — جاري إيقاف تشغيل الجهاز..."
                : postAction === "sleep"
                ? "All downloads finished — entering sleep mode..."
                : "All downloads finished — shutting down..."
            );
          }
        }
      }
    }

    // Auto-promote queued tasks when active slots free up
    const maxConc = Math.max(1, settingsRef.current.maxConcurrentDownloads ?? 2);
    const activeCount = tasks.filter(
      (t) =>
        t.status === "downloading" ||
        t.status === "merging" ||
        startingIdsRef.current.has(t._id)
    ).length;

    if (activeCount < maxConc && !promotingQueueRef.current) {
      const queuedCandidates = tasks
        .filter((t) => t.status === "queued" && !startingIdsRef.current.has(t._id))
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, maxConc - activeCount);

      if (queuedCandidates.length > 0) {
        promotingQueueRef.current = true;
        Promise.all(
          queuedCandidates.map(async (candidate) => {
            startingIdsRef.current.add(candidate._id);
            try {
              await startOrResumeDownloadTask(
                candidate,
                () => settingsRef.current,
                () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
              );
            } finally {
              startingIdsRef.current.delete(candidate._id);
            }
          })
        ).finally(() => {
          promotingQueueRef.current = false;
        });
      }
    }
  }, [tasks, loaded, showToast]);

  // Background Scheduler tick (checks active ScheduleJobs every 15s)
  useEffect(() => {
    if (!loaded) return;

    const evaluateSchedule = async () => {
      const curSettings = settingsRef.current;
      if (curSettings.schedulerEnabled === false) return;

      const jobs = schedulesRef.current;
      if (jobs.length === 0) return;

      const now = new Date();
      const activeJobs = jobs.filter((job) => isScheduleJobActiveNow(job, now));
      const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");

      if (activeJobs.length > 0) {
        const activeJob = activeJobs[0];
        const maxConc = Math.max(1, curSettings.maxConcurrentDownloads ?? 2);
        const activeCount = allTasks.filter(
          (t) =>
            t.status === "downloading" ||
            t.status === "merging" ||
            startingIdsRef.current.has(t._id)
        ).length;

        if (activeCount < maxConc) {
          const candidates = allTasks
            .filter(
              (t) =>
                (t.status === "queued" || t.status === "paused") &&
                !startingIdsRef.current.has(t._id)
            )
            .sort((a, b) => a.createdAt - b.createdAt)
            .slice(0, maxConc - activeCount);

          for (const candidate of candidates) {
            startingIdsRef.current.add(candidate._id);
            try {
              const scheduledTask: DownloadTask = {
                ...candidate,
                startedBySchedule: true,
                bandwidthLimitKbps:
                  activeJob.bandwidthCapKbps > 0
                    ? activeJob.bandwidthCapKbps
                    : candidate.bandwidthLimitKbps,
              };
              await startOrResumeDownloadTask(
                scheduledTask,
                () => settingsRef.current,
                () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
              );
            } finally {
              startingIdsRef.current.delete(candidate._id);
            }
          }
        }
      } else {
        const toPause = allTasks.filter(
          (t) =>
            t.startedBySchedule &&
            (t.status === "downloading" || t.status === "queued")
        );
        for (const t of toPause) {
          await pauseDownloadTask(t);
        }
      }
    };

    const timer = window.setInterval(() => {
      evaluateSchedule().catch(() => {});
    }, 15000);

    return () => window.clearInterval(timer);
  }, [loaded, showToast]);

  // Clipboard Link Monitor
  useEffect(() => {
    if (!loaded || !settings.clipboardMonitorEnabled) return;

    const inspectClipboardText = (raw: string | undefined | null) => {
      if (!raw) return;
      const trimmed = raw.trim();
      if (!trimmed || trimmed === lastClipboardRef.current) return;
      lastClipboardRef.current = trimmed;
      if (isMonitorableClipboardUrl(trimmed)) {
        routeIncomingExternalLink({ url: trimmed });
      }
    };

    if (window.electronRealm?.readClipboardText) {
      let initialized = false;
      const poll = async () => {
        try {
          const text = await window.electronRealm?.readClipboardText?.();
          if (!initialized) {
            lastClipboardRef.current = (text || "").trim();
            initialized = true;
            return;
          }
          inspectClipboardText(text);
        } catch {
          // ignore clipboard errors
        }
      };
      poll();
      const interval = window.setInterval(poll, 1600);
      return () => window.clearInterval(interval);
    }

    const onWindowFocus = async () => {
      try {
        if (!navigator.clipboard?.readText) return;
        const text = await navigator.clipboard.readText();
        inspectClipboardText(text);
      } catch {
        // Browser may deny clipboard read without prior user gesture; fail silently
      }
    };

    window.addEventListener("focus", onWindowFocus);
    return () => window.removeEventListener("focus", onWindowFocus);
  }, [loaded, settings.clipboardMonitorEnabled, routeIncomingExternalLink]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (stateFilter === "complete" && task.status !== "complete") return false;
      if (stateFilter === "incomplete" && task.status === "complete") return false;
      if (categoryFilter && task.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!task.fileName.toLowerCase().includes(q) && !task.url.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, stateFilter, categoryFilter, searchQuery]);

  const propertiesTask = useMemo(
    () => tasks.find((t) => t._id === propertiesTaskId) || null,
    [tasks, propertiesTaskId]
  );

  const handlePauseTask = async (task: DownloadTask) => {
    await pauseDownloadTask(task);
  };

  const handleResumeTask = async (task: DownloadTask) => {
    if (task.status === "error_410") {
      setPropertiesTaskId(task._id);
      return;
    }

    const curSettings = settingsRef.current;
    const maxConc = Math.max(1, curSettings.maxConcurrentDownloads ?? 2);
    const activeCount = tasks.filter(
      (t) =>
        t._id !== task._id &&
        (t.status === "downloading" ||
          t.status === "merging" ||
          startingIdsRef.current.has(t._id))
    ).length;

    if (activeCount >= maxConc) {
      if (task.status !== "queued") {
        await realmDb.upsert("DownloadTask", {
          ...task,
          status: "queued",
          lastTryAt: Date.now(),
        });
      }
      showToast(
        curSettings.language === "ar"
          ? `تمت الإضافة إلى طابور الانتظار (الحد المتزامن: ${maxConc})`
          : `Queued (concurrent limit: ${maxConc})`
      );
      return;
    }

    startingIdsRef.current.add(task._id);
    try {
      if (curSettings.showIdmProgressDialog !== false) {
        openMiniMonitorForTask(task);
      }
      await startOrResumeDownloadTask(
        task,
        () => settingsRef.current,
        () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
      );
    } finally {
      startingIdsRef.current.delete(task._id);
    }
  };

  const handleResumeAll = async () => {
    const candidates = tasks
      .filter((t) => t.status === "paused" || t.status === "queued")
      .sort((a, b) => a.createdAt - b.createdAt);
    if (candidates.length === 0) return;

    const maxConc = Math.max(1, settingsRef.current.maxConcurrentDownloads ?? 2);
    let activeCount = tasks.filter(
      (t) => t.status === "downloading" || t.status === "merging"
    ).length;

    for (const candidate of candidates) {
      if (activeCount < maxConc) {
        activeCount++;
        await startOrResumeDownloadTask(
          candidate,
          () => settingsRef.current,
          () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
        );
      } else if (candidate.status !== "queued") {
        await realmDb.upsert("DownloadTask", {
          ...candidate,
          status: "queued",
          lastTryAt: Date.now(),
        });
      }
    }
  };

  const handleDeleteTask = async (task: DownloadTask) => {
    stopDownloadTask(task._id);
    await realmDb.remove("DownloadTask", task._id);
    if (expandedTaskId === task._id) setExpandedTaskId(null);
    if (miniMonitorTaskId === task._id) setMiniMonitorTaskId(null);
  };

  const handleConfirmDeleteTask = async (task: DownloadTask, deleteFromDisk: boolean) => {
    setDeleteTargetTask(null);
    const wasRunning = task.status === "downloading" || task.status === "merging";
    stopDownloadTask(task._id);
    if (deleteFromDisk) {
      if (wasRunning) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      await window.electronRealm
        ?.deleteTaskFiles?.({
          savePath: task.savePath,
          tempPath: task.tempPath,
          isTorrent: task.isTorrent,
        })
        .catch(() => false);
    }
    await handleDeleteTask(task);
    showToast(
      settings.language === "ar"
        ? deleteFromDisk
          ? "تم حذف المهمة والملف من الجهاز"
          : "تم حذف المهمة من القائمة"
        : deleteFromDisk
        ? "Deleted task and file from disk"
        : "Removed task from list"
    );
  };

  const handleClearCompleted = async () => {
    const doneTasks = tasks.filter((t) => t.status === "complete");
    for (const task of doneTasks) {
      stopDownloadTask(task._id);
      await realmDb.remove("DownloadTask", task._id);
      if (expandedTaskId === task._id) setExpandedTaskId(null);
    }
    showToast(
      settings.language === "ar"
        ? `تم مسح ${doneTasks.length} تنزيل مكتمل`
        : `Cleared ${doneTasks.length} completed download(s)`
    );
  };

  const handleUpdateLiveParams = async (
    taskId: string,
    bandwidthKbps: number,
    connections: number
  ) => {
    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const task = allTasks.find((t) => t._id === taskId) || tasks.find((t) => t._id === taskId);
    if (!task) return;
    let effectiveConns = Math.max(1, Math.min(32, connections));
    if (
      settings.proxyEnabled &&
      settings.proxyAuthEnabled &&
      settings.proxyAuthMethod === "NTLM" &&
      effectiveConns > 16
    ) {
      effectiveConns = 12;
      showToast(UI_COPY[settings.language].ntlmWarning);
    }

    await window.electronRealm?.updateNativeDownloadParams?.({
      taskId,
      bandwidthLimitKbps: bandwidthKbps,
      globalBandwidthLimitKbps: settingsRef.current.globalBandwidthLimitKbps,
    }).catch(() => {});

    const updatedSegments =
      effectiveConns === task.connections
        ? JSON.parse(task.segmentsJson || "[]")
        : rebalanceSegmentsForConnections(task, effectiveConns);
    await realmDb.upsert("DownloadTask", {
      ...task,
      bandwidthLimitKbps: bandwidthKbps,
      connections: effectiveConns,
      segmentsJson: JSON.stringify(updatedSegments),
    });
    showToast(
      settings.language === "ar"
        ? `تم تحديث السرعة (${bandwidthKbps} KB/s) والخيوط (${effectiveConns})`
        : `Updated live limit (${bandwidthKbps} KB/s) & ${effectiveConns} threads`
    );
  };

  const handleSaveProperties = async (
    taskId: string,
    updates: {
      url: string;
      fileName: string;
      connections: number;
      bandwidthLimitKbps: number;
      referer?: string;
    },
    autoResume: boolean
  ) => {
    const task = tasks.find((t) => t._id === taskId);
    if (!task) return;
    const nextCategory = task.isTorrent ? "Other" : classifyFileCategory(updates.fileName);
    const updatedTask: DownloadTask = {
      ...task,
      url: updates.url,
      fileName: updates.fileName,
      category: nextCategory,
      savePath: buildTaskSavePath(
        settings.downloadDir,
        nextCategory,
        updates.fileName,
        settings.organizeByCategory ?? true
      ),
      connections: updates.connections,
      bandwidthLimitKbps: updates.bandwidthLimitKbps,
      referer: updates.referer,
      status: task.status === "error_410" ? "paused" : task.status,
      errorMessage: undefined,
      segmentsJson: JSON.stringify(rebalanceSegmentsForConnections(task, updates.connections)),
    };
    await realmDb.upsert("DownloadTask", updatedTask);
    if (autoResume && updatedTask.status !== "complete") {
      await handleResumeTask(updatedTask);
    }
  };

  const handleApplySettings = async (updated: AppSettings) => {
    await realmDb.upsert("AppSettings", updated);
    setSettings(updated);
    if (!updated.developerMode && activeView === "electron") {
      setActiveView("downloads");
    }
    showToast(updated.language === "ar" ? "تم حفظ الإعدادات" : "Settings saved");
  };

  const handleExportBackup = async () => {
    const snapshot = await realmDb.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fluxget_backup_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast(
      settings.language === "ar"
        ? "تم تصدير النسخة الاحتياطية بنجاح"
        : "Backup exported"
    );
  };

  const handleResetDatabase = async () => {
    tasks.forEach((t) => stopDownloadTask(t._id));
    await realmDb.resetDatabase();
    setActiveView("downloads");
    setMiniOpen(false);
    setPendingStartPrompt(null);
    setCompletedPromptTask(null);
    showToast(
      settings.language === "ar"
        ? "تمت إعادة تهيئة قاعدة البيانات"
        : "Database reset"
    );
  };

  const handleOpenCompletedFolder = async (task: DownloadTask) => {
    if (window.electronRealm?.openContainingFolder) {
      await window.electronRealm.openContainingFolder(task.savePath);
      return;
    }
    triggerDiskSave(task);
    showToast(
      settings.language === "ar"
        ? `المسار المستهدف: ${task.savePath}`
        : `Target path: ${task.savePath}`
    );
  };

  const realmCounts = useMemo(
    () => ({
      DownloadTask: tasks.length,
      AppSettings: 1,
      ExclusionRule: exclusions.length,
      ScheduleJob: schedules.length,
    }),
    [tasks.length, exclusions.length, schedules.length]
  );

  const handleMinimizeWindow = useCallback(() => {
    if (window.electronRealm?.minimizeWindow) {
      window.electronRealm.minimizeWindow().catch(() => {});
    } else {
      showToast(
        settings.language === "ar"
          ? "زر التصغير يعمل في تطبيق سطح المكتب (Tauri)"
          : "Minimize works in the Tauri desktop app"
      );
    }
  }, [settings.language, showToast]);

  const handleToggleMaximizeWindow = useCallback(() => {
    if (window.electronRealm?.toggleMaximizeWindow) {
      window.electronRealm
        .toggleMaximizeWindow()
        .then((max) => setIsMaximized(Boolean(max)))
        .catch(() => {});
    } else if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleHideWindow = useCallback(() => {
    if (window.electronRealm?.hideWindow) {
      window.electronRealm.hideWindow().catch(() => {});
    } else {
      showToast(
        settings.language === "ar"
          ? "يتم إخفاء النافذة لشريط النظام في تطبيق سطح المكتب"
          : "Hide to system tray works in the Tauri desktop app"
      );
    }
  }, [settings.language, showToast]);

  const handleQuitApp = useCallback(() => {
    if (window.electronRealm?.quitApp) {
      window.electronRealm.quitApp().catch(() => {});
    } else {
      showToast(
        settings.language === "ar"
          ? "زر الإنهاء يغلق التطبيق بالكامل في نسخة سطح المكتب"
          : "Quit closes the background process in the Tauri desktop app"
      );
    }
  }, [settings.language, showToast]);

  if (!loaded) {
    return (
      <div className="fl-root mx-root mx-main-surface fl-acrylic fl-glass-shell h-screen flex items-center justify-center text-sm text-[var(--fl-sub)]">
        Loading FluxGet...
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="fl-root mx-root !bg-transparent h-screen w-screen overflow-hidden flex">
        <MotrixNav
          locale={settings.language}
          theme={settings.theme}
          tasks={tasks}
          activeView={activeView}
          stateFilter={stateFilter}
          categoryFilter={categoryFilter}
          wsConnected={wsConnected}
          developerMode={Boolean(settings.developerMode)}
          multiWanCount={settings.multiWanEnabled ? parseEnabledInterfaceIps(settings).length : 0}
          ifaceSeries={globalIfaceSeries}
          hasUpdateAvailable={hasUpdateAvailable}
          subNavOpen={subNavOpen}
          onToggleSubNav={() => setSubNavOpen((v) => !v)}
          onChangeView={setActiveView}
          onChangeStateFilter={setStateFilter}
          onSelectCategory={setCategoryFilter}
          onOpenAddUrl={() => setAddUrlOpen(true)}
          onOpenBrowsers={() => setBrowsersOpen(true)}
          onOpenNetworks={() => setNetworksOpen(true)}
          onOpenSettings={() => setOptionsOpen(true)}
          onCheckUpdates={() => setUpdateModalOpen(true)}
          onToggleTheme={() =>
            handleApplySettings({ ...settings, theme: settings.theme === "dark" ? "light" : "dark" })
          }
          onToggleLocale={() =>
            handleApplySettings({ ...settings, language: settings.language === "ar" ? "en" : "ar" })
          }
        />

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden mx-main-surface fl-acrylic">
          <MotrixBar
            locale={settings.language}
            activeView={activeView}
            subNavOpen={subNavOpen}
            onToggleSubNav={() => setSubNavOpen((v) => !v)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenAddUrl={() => setAddUrlOpen(true)}
            onPauseAll={() => tasks.filter((t) => t.status === "downloading").forEach(handlePauseTask)}
            onResumeAll={handleResumeAll}
            isMaximized={isMaximized}
            onMinimizeWindow={handleMinimizeWindow}
            onToggleMaximizeWindow={handleToggleMaximizeWindow}
            onHideWindow={handleHideWindow}
            onQuitApp={handleQuitApp}
          />

          <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 flex flex-col min-w-0 min-h-0"
              >
                {activeView === "downloads" && (
                  <MotrixTasks
                    locale={settings.language}
                    tasks={filteredTasks}
                    allTasks={tasks}
                    stateFilter={stateFilter}
                    categoryFilter={categoryFilter}
                    expandedId={expandedTaskId}
                    speedHistoryMap={speedHistoryMap}
                    ifaceSpeedHistoryMap={ifaceSpeedHistoryMap}
                    onChangeStateFilter={setStateFilter}
                    onSelectCategory={setCategoryFilter}
                    onExpand={setExpandedTaskId}
                    onOpenProperties={(task) => setPropertiesTaskId(task._id)}
                    onPauseTask={handlePauseTask}
                    onResumeTask={handleResumeTask}
                    onDeleteTask={(task) => setDeleteTargetTask(task)}
                    onSaveFile={triggerDiskSave}
                    onOpenFolder={handleOpenCompletedFolder}
                    onCopyUrl={async (url) => {
                      await navigator.clipboard.writeText(url);
                      showToast(settings.language === "ar" ? "تم نسخ الرابط" : "URL copied");
                    }}
                    onUpdateLiveParams={handleUpdateLiveParams}
                    onOpenAddUrl={() => setAddUrlOpen(true)}
                    onDropUrls={(urls) => {
                      if (urls.length === 1) {
                        routeIncomingExternalLink({ url: urls[0] });
                      } else if (urls.length > 1) {
                        urls.forEach((u) => enqueueIncomingUrl({ url: u }, { startImmediately: true, silentToast: true }));
                        showToast(
                          settings.language === "ar"
                            ? `تمت إضافة ${urls.length} رابط`
                            : `Enqueued ${urls.length} link(s)`
                        );
                      }
                    }}
                    onClearCompleted={handleClearCompleted}
                    onOpenMiniMonitor={(task) => openMiniMonitorForTask(task)}
                  />
                )}

                {activeView === "scheduler" && (
                  <SchedulerView
                    locale={settings.language}
                    jobs={schedules}
                    onCreateJob={async (job) => {
                      await realmDb.upsert("ScheduleJob", {
                        ...job,
                        _id: `sched-${Date.now()}`,
                        createdAt: Date.now(),
                      });
                    }}
                    onToggleJob={async (job) => {
                      await realmDb.upsert("ScheduleJob", {
                        ...job,
                        enabled: !job.enabled,
                      });
                    }}
                    onDeleteJob={(id) => realmDb.remove("ScheduleJob", id)}
                  />
                )}

                {activeView === "exclusions" && (
                  <ExclusionsView
                    locale={settings.language}
                    rules={exclusions}
                    onAddRule={async (ruleType, pattern) => {
                      await realmDb.upsert("ExclusionRule", {
                        _id: `rule-${Date.now()}`,
                        ruleType,
                        pattern,
                        enabled: true,
                        createdAt: Date.now(),
                      });
                    }}
                    onToggleRule={async (rule) => {
                      await realmDb.upsert("ExclusionRule", {
                        ...rule,
                        enabled: !rule.enabled,
                      });
                    }}
                    onDeleteRule={(id) => realmDb.remove("ExclusionRule", id)}
                  />
                )}

                {activeView === "electron" && settings.developerMode && (
                  <ElectronRealmView
                    locale={settings.language}
                    counts={realmCounts}
                    onResetDatabase={handleResetDatabase}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Modals */}
        <AddUrlModal
          locale={settings.language}
          isOpen={addUrlOpen}
          settings={settings}
          onClose={() => setAddUrlOpen(false)}
          onCreateTask={(params) => enqueueIncomingUrl(params)}
          onCreateBatch={enqueueBatchItems}
        />

        <PropertiesModal
          locale={settings.language}
          task={propertiesTask}
          onClose={() => setPropertiesTaskId(null)}
          onSaveProperties={handleSaveProperties}
        />

        <SettingsModal
          locale={settings.language}
          isOpen={optionsOpen}
          settings={settings}
          onClose={() => setOptionsOpen(false)}
          onApplySettings={handleApplySettings}
          onExportBackup={handleExportBackup}
          onResetDatabase={handleResetDatabase}
          onOpenNetworks={() => setNetworksOpen(true)}
          onCheckUpdates={() => setUpdateModalOpen(true)}
        />

        <UpdateModal
          locale={settings.language}
          isOpen={updateModalOpen}
          onClose={() => setUpdateModalOpen(false)}
          onStatusResolved={(hasUpd) => setHasUpdateAvailable(hasUpd)}
          onDownloadUpdate={(url, fileName) => {
            void enqueueIncomingUrl({ url, fileName }, { startImmediately: true });
          }}
        />

        <NetworksModal
          locale={settings.language}
          isOpen={networksOpen}
          settings={settings}
          onClose={() => setNetworksOpen(false)}
          onApplySettings={handleApplySettings}
        />

        <BrowsersModal
          locale={settings.language}
          isOpen={browsersOpen}
          onClose={() => setBrowsersOpen(false)}
          wsConnected={wsConnected}
          localPort10007Active={localPort10007Active}
          bridgePort={bridgePort}
          interceptionPaused={interceptionPaused}
          onToggleInterceptionPaused={() => setInterceptionPaused((p) => !p)}
          onOneClickExcludeSite={async (domain) => {
            await realmDb.upsert("ExclusionRule", {
              _id: `rule-${Date.now()}`,
              ruleType: "domain",
              pattern: domain.toLowerCase(),
              enabled: true,
              createdAt: Date.now(),
            });
            showToast(
              settings.language === "ar"
                ? `تمت إضافة ${domain} إلى قائمة الاستبعاد`
                : `Excluded ${domain}`
            );
          }}
        />

        {/* Delete Confirmation Modal with optional disk file cleanup */}
        <DeleteTaskModal
          locale={settings.language}
          task={deleteTargetTask}
          onClose={() => setDeleteTargetTask(null)}
          onConfirmDelete={handleConfirmDeleteTask}
        />

        {/* Duplicate / Existing File Conflict Modal */}
        <DuplicateFileModal
          locale={settings.language}
          prompt={duplicatePrompt}
          onCancel={() => setDuplicatePrompt(null)}
          onAutoRename={() => {
            const p = duplicatePrompt;
            setDuplicatePrompt(null);
            if (p) {
              void enqueueIncomingUrl(p.params, {
                ...p.options,
                conflictResolution: "rename",
              });
            }
          }}
          onOverwrite={() => {
            const p = duplicatePrompt;
            setDuplicatePrompt(null);
            if (p) {
              void enqueueIncomingUrl(p.params, {
                ...p.options,
                conflictResolution: "overwrite",
              });
            }
          }}
        />

        {/* Single Unified Floating Bottom-Right Mini Window (Web preview fallback; desktop uses unified popup-mini window) */}
        <div className="fixed bottom-4 end-4 z-50 flex flex-col items-end max-w-[calc(100vw-2rem)] pointer-events-none">
          {!window.electronRealm?.openPopupDialog && (
            <AnimatePresence>
              {miniOpen && (
                <UnifiedMiniWindow
                  locale={settings.language}
                  phase={miniPhase}
                  settings={settings}
                  startItem={pendingStartPrompt}
                  tasks={tasks}
                  focusedTaskId={miniMonitorTaskId}
                  completeTask={completedPromptTask}
                  onClose={() => {
                    setMiniOpen(false);
                    miniPhaseRef.current = "start";
                    setMiniPhase("start");
                    setMiniMonitorTaskId(null);
                    setPendingStartPrompt(null);
                    setCompletedPromptTask(null);
                  }}
                  onConfirmStart={(confirmedParams, startImmediately) => {
                    if (!startImmediately || settingsRef.current.showIdmProgressDialog === false) {
                      setPendingStartPrompt(null);
                      setMiniOpen(false);
                      miniPhaseRef.current = "start";
                      setMiniPhase("start");
                    }
                    void enqueueIncomingUrl(confirmedParams, { startImmediately });
                  }}
                  onSelectTask={(id) => setMiniMonitorTaskId(id)}
                  onPauseTask={handlePauseTask}
                  onResumeTask={handleResumeTask}
                  onCancelTask={handleDeleteTask}
                  onUpdateSpeedCap={handleUpdateLiveParams}
                  onOpenFile={triggerDiskSave}
                  onOpenFolder={handleOpenCompletedFolder}
                  onDisableFuturePopups={() => {
                    void handleApplySettings({
                      ...settingsRef.current,
                      showIdmCompleteDialog: false,
                    });
                  }}
                />
              )}
            </AnimatePresence>
          )}
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="fixed bottom-5 start-5 z-50 px-4 py-2.5 rounded-xl fl-acrylic border border-[var(--fl-stroke)] bg-[var(--fl-card-hover)] text-[var(--fl-text)] text-[13px] font-medium shadow-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
