import {
  AppSettings,
  DownloadCategory,
  DownloadTask,
  ExclusionRule,
  InterfaceTrafficStat,
  Locale,
  NetworkInterfaceInfo,
  ScheduleJob,
  SegmentProgress,
} from "../types/app";

export type SchemaName = "DownloadTask" | "AppSettings" | "ExclusionRule" | "ScheduleJob";

export interface RealmSchemaDefinition {
  name: SchemaName;
  primaryKey: string;
  properties: Record<string, string>;
}

export const REALM_SCHEMAS: RealmSchemaDefinition[] = [
  {
    name: "DownloadTask",
    primaryKey: "_id",
    properties: {
      _id: "string",
      fileName: "string",
      url: "string",
      category: "string",
      status: "string",
      totalBytes: "int",
      downloadedBytes: "int",
      speedBps: "int",
      etaSeconds: "int",
      connections: "int",
      bandwidthLimitKbps: "int",
      lastTryAt: "int",
      createdAt: "int",
      savePath: "string",
      tempPath: "string",
      referer: "string?",
      cookiesJson: "string?",
      headersJson: "string?",
      segmentsJson: "string",
      interfaceStatsJson: "string?",
      isHls: "bool",
      convertToMp4: "bool",
      errorMessage: "string?",
      scheduledAt: "int?",
      mode: "string?",
      sha256: "string?",
      isTorrent: "bool?",
      torrentInfoHash: "string?",
      torrentTrackersJson: "string?",
      torrentFilesJson: "string?",
      torrentSelectedFilesJson: "string?",
      torrentBase64: "string?",
      peersCount: "int?",
      acceptRanges: "bool?",
      startedBySchedule: "bool?",
      formatId: "string?",
      isAudioOnly: "bool?",
      allowOverwrite: "bool?",
    },
  },
  {
    name: "AppSettings",
    primaryKey: "_id",
    properties: {
      _id: "string",
      maxConnections: "int",
      downloadDir: "string",
      tempDir: "string",
      globalBandwidthLimitKbps: "int",
      theme: "string",
      language: "string",
      uiVariant: "string?",
      proxyEnabled: "bool",
      proxyType: "string",
      proxyHost: "string",
      proxyPort: "int",
      proxyAuthEnabled: "bool",
      proxyAuthMethod: "string",
      proxyUsername: "string",
      proxyPassword: "string",
      systemProxyPac: "bool",
      pacUrl: "string",
      autoConvertMp4: "bool",
      minFileSizeKb: "int",
      organizeByCategory: "bool?",
      developerMode: "bool?",
      multiWanEnabled: "bool?",
      enabledInterfaceIpsJson: "string?",
      maxConcurrentDownloads: "int?",
      schedulerEnabled: "bool?",
      clipboardMonitorEnabled: "bool?",
      postDownloadAction: "string?",
      showIdmStartDialog: "bool?",
      showIdmProgressDialog: "bool?",
      showIdmCompleteDialog: "bool?",
    },
  },
  {
    name: "ExclusionRule",
    primaryKey: "_id",
    properties: {
      _id: "string",
      ruleType: "string",
      pattern: "string",
      enabled: "bool",
      createdAt: "int",
    },
  },
  {
    name: "ScheduleJob",
    primaryKey: "_id",
    properties: {
      _id: "string",
      name: "string",
      startTime: "string",
      stopTime: "string",
      bandwidthCapKbps: "int",
      repeat: "string",
      enabled: "bool",
      taskIdsJson: "string",
      createdAt: "int",
    },
  },
];

declare global {
  interface Window {
    electronRealm?: {
      isElectron: boolean;
      queryAll: <T>(schemaName: SchemaName) => Promise<T[]>;
      upsert: <T>(schemaName: SchemaName, doc: T) => Promise<T>;
      remove: (schemaName: SchemaName, id: string) => Promise<boolean>;
      clearSchema: (schemaName: SchemaName) => Promise<boolean>;
      exportSnapshot: () => Promise<Record<string, unknown[]>>;
      onIncomingWebSocketTask: (cb: (payload: unknown) => void) => () => void;
      onBridgeStatus?: (cb: (payload: { localPort10007Active: boolean; port?: number | null }) => void) => () => void;
      onTrayPauseAll?: (cb: () => void) => () => void;
      getBridgeStatus?: () => Promise<{ localPort10007Active: boolean; port?: number | null }>;
      consumePendingIncomingTasks?: () => Promise<unknown[]>;
      syncBridgeState?: (state: {
        interceptionPaused?: boolean;
        excludedDomains?: string[];
        excludedExtensions?: string[];
        minSizeKb?: number;
      }) => Promise<boolean>;
      getDefaultPaths?: () => Promise<{ downloadDir: string; tempDir: string; extensionDir: string }>;
      presentWindow?: () => Promise<boolean>;
      quitApp?: () => Promise<boolean>;
      openExtensionFolder?: () => Promise<boolean>;
      notifyNative?: (payload: { title?: string; body?: string }) => Promise<boolean>;
      applyProxy?: (cfg: AppSettings) => Promise<boolean>;
      selectDirectory: (defaultPath?: string) => Promise<string | null>;
      extractVideoFormats?: (url: string) => Promise<{
        isPlaylist?: boolean;
        title?: string;
        entries?: Array<{
          id?: string;
          title?: string;
          url?: string;
          duration?: number;
        }>;
        formats?: Array<{
          format_id?: string;
          ext?: string;
          height?: number;
          filesize?: number;
          url?: string;
          hasVideo?: boolean;
          hasAudio?: boolean;
          isAudioOnly?: boolean;
          isHls?: boolean;
        }>;
      }>;
      getNetworkInterfaces?: () => Promise<NetworkInterfaceInfo[]>;
      probeUrl?: (params: {
        url: string;
        referer?: string;
        cookiesJson?: string;
        headersJson?: string;
      }) => Promise<{
        ok: boolean;
        status: number;
        finalUrl?: string;
        totalBytes: number;
        acceptRanges: boolean;
        contentType: string;
        fileName: string;
        error?: string;
      }>;
      streamRange?: (params: {
        url: string;
        start: number;
        end: number;
        referer?: string;
        localAddress?: string;
      }) => Promise<{ ok: boolean; status: number; dataBase64?: string; error?: string }>;
      startNativeDownload?: (params: {
        taskId: string;
        url: string;
        fileName: string;
        savePath: string;
        tempDir: string;
        connections: number;
        bandwidthLimitKbps: number;
        globalBandwidthLimitKbps: number;
        totalBytes?: number;
        referer?: string;
        cookiesJson?: string;
        headersJson?: string;
        formatId?: string;
        isAudioOnly?: boolean;
        isHls?: boolean;
        convertToMp4?: boolean;
        segments?: SegmentProgress[];
        boundInterfaceIps?: string[];
        allowOverwrite?: boolean;
      }) => Promise<{ ok: boolean; engine?: string; error?: string }>;
      updateNativeDownloadParams?: (params: {
        taskId?: string;
        bandwidthLimitKbps?: number;
        globalBandwidthLimitKbps?: number;
      }) => Promise<boolean>;
      pauseNativeDownload?: (taskId: string) => Promise<boolean>;
      cancelNativeDownload?: (taskId: string) => Promise<boolean>;
      onNativeDownloadProgress?: (
        cb: (payload: {
          taskId: string;
          downloadedBytes?: number;
          totalBytes?: number;
          acceptRanges?: boolean;
          speedBps?: number;
          etaSeconds?: number;
          segments?: SegmentProgress[];
          interfaceStats?: InterfaceTrafficStat[];
          done?: boolean;
          savePath?: string;
          fileName?: string;
          sha256?: string;
          errorCode?: number;
          error?: string;
        }) => void
      ) => () => void;
      prepareTempFile?: (params: {
        taskId: string;
        tempDir: string;
        savePath: string;
      }) => Promise<{ ok: boolean; tempFilePath?: string; error?: string }>;
      writeChunkAt?: (params: {
        tempFilePath: string;
        offset: number;
        dataBase64: string;
      }) => Promise<{ ok: boolean; error?: string }>;
      finalizeDiskFile?: (params: {
        tempFilePath: string;
        savePath: string;
      }) => Promise<{ ok: boolean; savePath?: string; sha256?: string; error?: string }>;
      openDownloadedFile?: (filePath: string) => Promise<boolean>;
      openContainingFolder?: (filePath: string) => Promise<boolean>;
      deleteTaskFiles?: (params: {
        savePath: string;
        tempPath?: string;
        isTorrent?: boolean;
      }) => Promise<boolean>;
      checkFileExists?: (filePath: string) => Promise<{
        exists: boolean;
        isDir: boolean;
        sizeBytes: number;
        suggestedPath: string;
        suggestedFileName: string;
      }>;
      checkSimultaneousConnections?: () => Promise<{
        supported: boolean;
        isFixed: boolean;
        rawValue?: number | null;
      }>;
      fixSimultaneousConnections?: () => Promise<{
        ok: boolean;
        isFixed: boolean;
        error?: string;
      }>;
      disableSimultaneousConnections?: () => Promise<{
        ok: boolean;
        isFixed: boolean;
        error?: string;
      }>;
      getAppVersion?: () => Promise<string>;
      checkMagnetHandler?: () => Promise<{
        isDefault: boolean;
        currentHandler: string;
        hasUserChoiceLock: boolean;
      }>;
      registerMagnetHandler?: () => Promise<{
        ok: boolean;
        isDefault: boolean;
        currentHandler: string;
        hasUserChoiceLock: boolean;
        needsWindowsDefaultPick?: boolean;
      }>;
      openDefaultAppsSettings?: () => Promise<boolean>;
      runPostDownloadAction?: (action: string) => Promise<boolean>;
      readClipboardText?: () => Promise<string>;
      startTorrentDownload?: (params: {
        taskId: string;
        sourceUri: string;
        saveDir: string;
        parentDir?: string;
        torrentName?: string;
        torrentBase64?: string;
        bandwidthLimitKbps?: number;
        selectedFileIndexes?: number[];
      }) => Promise<{ ok: boolean; engine: "aria2c" | "fallback"; error?: string }>;
      stopTorrentDownload?: (taskId: string) => Promise<boolean>;
      fetchTorrentMetadata?: (sourceUri: string) => Promise<{
        ok: boolean;
        infoHash?: string;
        torrentBase64?: string;
        error?: string;
      }>;
      openPopupDialog?: (
        kind: "mini" | "start" | "complete" | "progress",
        payload: unknown,
        width?: number,
        height?: number
      ) => Promise<boolean>;
      getPopupPayload?: <T = unknown>(
        kind: "mini" | "start" | "complete" | "progress"
      ) => Promise<T | null>;
      syncPopupPayload?: (
        kind: "mini" | "start" | "complete" | "progress",
        payload: unknown
      ) => Promise<boolean>;
      resizePopupDialog?: (
        kind: "mini" | "start" | "complete" | "progress",
        width: number,
        height: number,
        dock?: boolean
      ) => Promise<boolean>;
      readyPopupDialog?: (kind: "mini" | "start" | "complete" | "progress") => Promise<boolean>;
      hidePopupDialog?: (
        kind: "mini" | "start" | "complete" | "progress",
        auto?: boolean
      ) => Promise<boolean>;
      dispatchPopupAction?: (eventName: string, data: unknown) => Promise<boolean>;
      submitPopupAction?: (eventName: string, data: unknown) => Promise<boolean>;
      onPopupPayload?: <T = unknown>(
        cb: (ev: { kind: "mini" | "start" | "complete" | "progress"; payload: T }) => void
      ) => () => void;
      onPopupAction?: <T = unknown>(eventName: string, cb: (data: T) => void) => () => void;
      closeCurrentWindow?: () => Promise<void>;
      isTauri?: boolean;
      minimizeWindow?: () => Promise<void>;
      toggleMaximizeWindow?: () => Promise<boolean>;
      isWindowMaximized?: () => Promise<boolean>;
      hideWindow?: () => Promise<void>;
      showWindow?: () => Promise<void>;
      startDragging?: () => Promise<void>;
      onWindowResized?: (cb: () => void) => () => void;
      setWindowTheme?: (dark: boolean, language?: Locale) => Promise<boolean>;
      getWindowTheme?: () => Promise<{ dark: boolean; theme: "dark" | "light" }>;
      onWindowThemeChanged?: (
        cb: (ev: { dark: boolean; theme: "dark" | "light"; language?: Locale }) => void
      ) => () => void;
      onTorrentProgress?: (
        cb: (payload: {
          taskId: string;
          downloadedBytes: number;
          totalBytes: number;
          speedBps: number;
          peersCount: number;
          done?: boolean;
          sha256?: string;
          error?: string;
        }) => void
      ) => () => void;
    };
  }
}

export function classifyFileCategory(fileName: string, mimeType?: string): DownloadCategory {
  const lower = fileName.toLowerCase();
  const mime = (mimeType || "").toLowerCase();

  if (
    /\.(mp4|mkv|webm|avi|mov|flv|ts|m3u8|m4v)$/.test(lower) ||
    mime.startsWith("video/")
  ) {
    return "Videos";
  }
  if (/\.(mp3|wav|flac|aac|ogg|m4a|opus)$/.test(lower) || mime.startsWith("audio/")) {
    return "Audio";
  }
  if (/\.(zip|rar|7z|tar|gz|bz2|xz|iso)$/.test(lower) || mime.includes("zip") || mime.includes("compressed")) {
    return "Compressed";
  }
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|md|epub)$/.test(lower) || mime.includes("pdf") || mime.startsWith("text/")) {
    return "Documents";
  }
  if (/\.(exe|msi|dmg|pkg|deb|rpm|appimage|apk|bat|sh)$/.test(lower)) {
    return "Programs";
  }
  return "Other";
}

export const CATEGORY_FOLDERS: Record<DownloadCategory, string> = {
  Videos: "Videos",
  Audio: "Audio",
  Compressed: "Compressed",
  Documents: "Documents",
  Programs: "Programs",
  Other: "Other",
};

export function buildTaskSavePath(
  baseDir: string,
  category: DownloadCategory,
  fileName: string,
  organizeByCategory = true
): string {
  const sep = baseDir.includes("\\") ? "\\" : "/";
  const cleanBase = baseDir.replace(/[\\/]+$/, "");
  if (!organizeByCategory) {
    return `${cleanBase}${sep}${fileName}`;
  }
  const folder = CATEGORY_FOLDERS[category] || "Other";
  return `${cleanBase}${sep}${folder}${sep}${fileName}`;
}

export function buildInitialSegments(totalBytes: number, connections: number, completedRatio = 0): SegmentProgress[] {
  const count = Math.max(1, Math.min(32, connections));
  const safeTotal = Math.max(count * 1024, totalBytes || 1024 * 1024);
  const chunkSize = Math.floor(safeTotal / count);
  const segments: SegmentProgress[] = [];

  for (let i = 0; i < count; i++) {
    const startByte = i * chunkSize;
    const endByte = i === count - 1 ? safeTotal - 1 : (i + 1) * chunkSize - 1;
    const segLen = endByte - startByte + 1;
    const downloadedBytes = Math.floor(segLen * Math.max(0, Math.min(1, completedRatio)));
    segments.push({
      index: i,
      startByte,
      endByte,
      downloadedBytes,
      state: completedRatio >= 1 ? "done" : completedRatio > 0 ? "paused" : "idle",
    });
  }
  return segments;
}

export const DEFAULT_SETTINGS: AppSettings = {
  _id: "default",
  maxConnections: 16,
  downloadDir: "C:\\Users\\User\\Downloads",
  tempDir: "C:\\Users\\User\\AppData\\Roaming\\FluxGet",
  globalBandwidthLimitKbps: 0,
  theme: "light",
  language: "ar",
  uiVariant: "precision",
  proxyEnabled: false,
  proxyType: "None",
  proxyHost: "127.0.0.1",
  proxyPort: 8080,
  proxyAuthEnabled: false,
  proxyAuthMethod: "Basic",
  proxyUsername: "DOMAIN\\user",
  proxyPassword: "",
  systemProxyPac: false,
  pacUrl: "",
  autoConvertMp4: true,
  minFileSizeKb: 0,
  organizeByCategory: true,
  developerMode: false,
  multiWanEnabled: false,
  enabledInterfaceIpsJson: "[]",
  maxConcurrentDownloads: 2,
  schedulerEnabled: true,
  clipboardMonitorEnabled: false,
  postDownloadAction: "none",
  showIdmStartDialog: true,
  showIdmProgressDialog: true,
  showIdmCompleteDialog: true,
};

function createDefaultExclusions(): ExclusionRule[] {
  const now = Date.now();
  return [
    {
      _id: "rule-dat",
      ruleType: "extension",
      pattern: ".dat",
      enabled: true,
      createdAt: now,
    },
    {
      _id: "rule-json",
      ruleType: "extension",
      pattern: ".json",
      enabled: true,
      createdAt: now,
    },
  ];
}

const DB_NAME = "fluxget_realm_local_v1";
const DB_VERSION = 1;

class RealmLocalDatabase {
  private idb: IDBDatabase | null = null;
  private memoryFallback: Map<SchemaName, Map<string, unknown>> | null = null;
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;

  public get runtimeMode(): "electron-realm" | "browser-indexeddb-realm" {
    return typeof window !== "undefined" && window.electronRealm?.isElectron
      ? "electron-realm"
      : "browser-indexeddb-realm";
  }

  public async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._openAndSeed();
    return this.initPromise;
  }

  private rawIdbGetAll<T>(schemaName: SchemaName): Promise<T[]> {
    if (!this.idb) return Promise.resolve([]);
    return new Promise<T[]>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readonly");
      const store = tx.objectStore(schemaName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []) as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  private rawIdbPut<T>(schemaName: SchemaName, doc: T): Promise<void> {
    if (!this.idb) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readwrite");
      tx.objectStore(schemaName).put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private initMemoryFallback() {
    this.memoryFallback = new Map();
    for (const schema of REALM_SCHEMAS) {
      this.memoryFallback.set(schema.name, new Map());
    }
    this.memoryFallback.get("AppSettings")!.set(DEFAULT_SETTINGS._id, DEFAULT_SETTINGS);
    for (const rule of createDefaultExclusions()) {
      this.memoryFallback.get("ExclusionRule")!.set(rule._id, rule);
    }
  }

  private async _openAndSeed(): Promise<void> {
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      let defaultDownloadDir = DEFAULT_SETTINGS.downloadDir;
      let defaultTempDir = DEFAULT_SETTINGS.tempDir;
      if (window.electronRealm.getDefaultPaths) {
        try {
          const osPaths = await window.electronRealm.getDefaultPaths();
          if (osPaths?.downloadDir) defaultDownloadDir = osPaths.downloadDir;
          if (osPaths?.tempDir) defaultTempDir = osPaths.tempDir;
        } catch {
          // ignore
        }
      }
      const existingSettings = await window.electronRealm.queryAll<AppSettings>("AppSettings");
      if (existingSettings.length === 0) {
        await window.electronRealm.upsert("AppSettings", {
          ...DEFAULT_SETTINGS,
          downloadDir: defaultDownloadDir,
          tempDir: defaultTempDir,
        });
      } else if (existingSettings[0].downloadDir === DEFAULT_SETTINGS.downloadDir) {
        await window.electronRealm.upsert("AppSettings", {
          ...existingSettings[0],
          downloadDir: defaultDownloadDir,
          tempDir: defaultTempDir,
        });
      }
      const existingExclusions = await window.electronRealm.queryAll<ExclusionRule>("ExclusionRule");
      if (existingExclusions.length === 0) {
        for (const rule of createDefaultExclusions()) {
          await window.electronRealm.upsert("ExclusionRule", rule);
        }
      }
      return;
    }

    try {
      this.idb = await new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          reject(new Error("IndexedDB unavailable"));
          return;
        }
        const timer = window.setTimeout(() => reject(new Error("IndexedDB open timeout")), 2500);
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const schema of REALM_SCHEMAS) {
            if (!db.objectStoreNames.contains(schema.name)) {
              db.createObjectStore(schema.name, { keyPath: schema.primaryKey });
            }
          }
        };
        req.onsuccess = () => {
          window.clearTimeout(timer);
          resolve(req.result);
        };
        req.onerror = () => {
          window.clearTimeout(timer);
          reject(req.error || new Error("IndexedDB error"));
        };
      });

      const settings = await this.rawIdbGetAll<AppSettings>("AppSettings");
      if (settings.length === 0) {
        await this.rawIdbPut("AppSettings", DEFAULT_SETTINGS);
        for (const rule of createDefaultExclusions()) {
          await this.rawIdbPut("ExclusionRule", rule);
        }
      }
    } catch {
      this.idb = null;
      this.initMemoryFallback();
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  public async objects<T>(schemaName: SchemaName): Promise<T[]> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      return window.electronRealm.queryAll<T>(schemaName);
    }
    if (this.memoryFallback) {
      return Array.from(this.memoryFallback.get(schemaName)?.values() || []) as T[];
    }
    return this.rawIdbGetAll<T>(schemaName);
  }

  public async upsert<T>(schemaName: SchemaName, doc: T, silent = false): Promise<T> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      const res = await window.electronRealm.upsert<T>(schemaName, doc);
      if (!silent) this.notify();
      return res;
    }
    if (this.memoryFallback) {
      const key = String((doc as Record<string, unknown>)._id || "");
      this.memoryFallback.get(schemaName)?.set(key, doc);
      if (!silent) this.notify();
      return doc;
    }
    await this.rawIdbPut(schemaName, doc);
    if (!silent) this.notify();
    return doc;
  }

  public async remove(schemaName: SchemaName, id: string): Promise<void> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      await window.electronRealm.remove(schemaName, id);
      this.notify();
      return;
    }
    if (this.memoryFallback) {
      this.memoryFallback.get(schemaName)?.delete(id);
      this.notify();
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readwrite");
      tx.objectStore(schemaName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    this.notify();
  }

  public async clearSchema(schemaName: SchemaName): Promise<void> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      await window.electronRealm.clearSchema(schemaName);
      this.notify();
      return;
    }
    if (this.memoryFallback) {
      this.memoryFallback.get(schemaName)?.clear();
      this.notify();
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readwrite");
      tx.objectStore(schemaName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    this.notify();
  }

  public async exportSnapshot(): Promise<Record<string, unknown[]>> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      return window.electronRealm.exportSnapshot();
    }
    const snapshot: Record<string, unknown[]> = {};
    for (const schema of REALM_SCHEMAS) {
      snapshot[schema.name] = await this.objects(schema.name);
    }
    return snapshot;
  }

  public async resetDatabase(): Promise<void> {
    for (const schema of REALM_SCHEMAS) {
      await this.clearSchema(schema.name);
    }
    let nextSettings = { ...DEFAULT_SETTINGS };
    if (this.runtimeMode === "electron-realm" && window.electronRealm?.getDefaultPaths) {
      try {
        const osPaths = await window.electronRealm.getDefaultPaths();
        if (osPaths?.downloadDir) nextSettings.downloadDir = osPaths.downloadDir;
        if (osPaths?.tempDir) nextSettings.tempDir = osPaths.tempDir;
      } catch {
        // ignore
      }
    }
    await this.upsert("AppSettings", nextSettings, true);
    for (const rule of createDefaultExclusions()) {
      await this.upsert("ExclusionRule", rule, true);
    }
    this.notify();
  }
}

export const realmDb = new RealmLocalDatabase();
