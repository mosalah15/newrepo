import { AppSettings, Locale, NetworkInterfaceInfo, SegmentProgress } from "../types/app";
import type { SchemaName } from "../db/realmDatabase";

export function isTauriEnvironment(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

export async function initDesktopBridge(): Promise<void> {
  if (typeof window === "undefined") return;
  if (window.electronRealm?.isElectron) return;
  if (!isTauriEnvironment()) return;

  const [{ invoke }, { listen }, { getCurrentWindow }] = await Promise.all([
    import("@tauri-apps/api/core"),
    import("@tauri-apps/api/event"),
    import("@tauri-apps/api/window"),
  ]);

  const appWindow = getCurrentWindow();
  document.body.classList.add("tauri-glass");

  const subscribeEvent = <T>(eventName: string, cb: (payload: T) => void): (() => void) => {
    let active = true;
    let unlistenFn: (() => void) | null = null;
    listen<T>(eventName, (event) => {
      if (active) cb(event.payload);
    })
      .then((unsub) => {
        if (active) {
          unlistenFn = unsub;
        } else {
          unsub();
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlistenFn) unlistenFn();
    };
  };

  window.electronRealm = {
    isElectron: true,
    isTauri: true,

    queryAll: <T>(schemaName: SchemaName) =>
      invoke<T[]>("realm_query_all", { schemaName }),

    upsert: <T>(schemaName: SchemaName, doc: T) =>
      invoke<T>("realm_upsert", { schemaName, doc }),

    remove: (schemaName: SchemaName, id: string) =>
      invoke<boolean>("realm_remove", { schemaName, id }),

    clearSchema: (schemaName: SchemaName) =>
      invoke<boolean>("realm_clear", { schemaName }),

    exportSnapshot: () =>
      invoke<Record<string, unknown[]>>("realm_export"),

    onIncomingWebSocketTask: (cb: (payload: unknown) => void) =>
      subscribeEvent<unknown>("ws:incoming-download", cb),

    onBridgeStatus: (cb: (payload: { localPort10007Active: boolean; port?: number | null }) => void) =>
      subscribeEvent<{ localPort10007Active: boolean; port?: number | null }>("bridge:status", cb),

    onTrayPauseAll: (cb: () => void) =>
      subscribeEvent<void>("tray:pause-all", () => cb()),

    getBridgeStatus: () =>
      invoke<{ localPort10007Active: boolean; port?: number | null }>("bridge_get_status"),

    consumePendingIncomingTasks: () =>
      invoke<unknown[]>("bridge_consume_pending"),

    syncBridgeState: (state) =>
      invoke<boolean>("bridge_sync_state", { payload: state }),

    getDefaultPaths: () =>
      invoke<{ downloadDir: string; tempDir: string; extensionDir: string }>(
        "app_get_default_paths"
      ),

    getAppVersion: () => invoke<string>("app_get_version"),

    presentWindow: () => invoke<boolean>("app_present_window"),

    quitApp: () => invoke<boolean>("app_quit"),

    openExtensionFolder: () => invoke<boolean>("app_open_extension_folder"),

    notifyNative: (payload) =>
      invoke<boolean>("app_notify", {
        title: payload?.title,
        body: payload?.body,
      }),

    applyProxy: (cfg: AppSettings) =>
      invoke<boolean>("app_apply_proxy", { cfg }),

    selectDirectory: (defaultPath?: string) =>
      invoke<string | null>("select_directory", {
        defaultPath: defaultPath ?? null,
      }),

    extractVideoFormats: (url: string) =>
      invoke("ytdlp_extract", { url }),

    getNetworkInterfaces: () =>
      invoke<NetworkInterfaceInfo[]>("net_get_interfaces"),

    probeUrl: (params: {
      url: string;
      referer?: string;
      cookiesJson?: string;
      headersJson?: string;
    }) =>
      invoke("net_probe_url", {
        url: params.url,
        referer: params.referer ?? null,
        cookiesJson: params.cookiesJson ?? null,
        headersJson: params.headersJson ?? null,
      }),

    startNativeDownload: (params: {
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
    }) => invoke<{ ok: boolean; engine?: string; error?: string }>("download_start", { params }),

    updateNativeDownloadParams: (params) =>
      invoke<boolean>("download_update_params", { params }),

    pauseNativeDownload: (taskId: string) =>
      invoke<boolean>("download_pause", { taskId }),

    cancelNativeDownload: (taskId: string) =>
      invoke<boolean>("download_cancel", { taskId }),

    onNativeDownloadProgress: (cb) =>
      subscribeEvent("download:progress", cb),

    openDownloadedFile: (filePath: string) =>
      invoke<boolean>("shell_open_file", { filePath }),

    openContainingFolder: (filePath: string) =>
      invoke<boolean>("shell_open_folder", { filePath }),

    deleteTaskFiles: (params) =>
      invoke<boolean>("shell_delete_task_files", {
        savePath: params.savePath,
        tempPath: params.tempPath ?? null,
        isTorrent: params.isTorrent ?? false,
      }),

    checkFileExists: (filePath: string) =>
      invoke("shell_check_file_exists", { filePath }),

    checkSimultaneousConnections: () =>
      invoke("net_check_simultaneous_connections"),

    fixSimultaneousConnections: () =>
      invoke("net_fix_simultaneous_connections"),

    disableSimultaneousConnections: () =>
      invoke("net_disable_simultaneous_connections"),

    checkMagnetHandler: () =>
      invoke("app_check_magnet_handler"),

    registerMagnetHandler: () =>
      invoke("app_register_magnet_handler"),

    openDefaultAppsSettings: () =>
      invoke<boolean>("app_open_default_apps"),

    runPostDownloadAction: (action: string) =>
      invoke<boolean>("system_post_action", { action }),

    readClipboardText: () =>
      invoke<string>("clipboard_read_text"),

    startTorrentDownload: (params) =>
      invoke<{ ok: boolean; engine: "aria2c" | "fallback"; error?: string }>(
        "torrent_start",
        { params }
      ),

    stopTorrentDownload: (taskId: string) =>
      invoke<boolean>("torrent_stop", { taskId }),

    fetchTorrentMetadata: (sourceUri: string) =>
      invoke("torrent_fetch_metadata", { sourceUri }),

    openPopupDialog: (kind, payload, width, height) =>
      invoke<boolean>("popup_open", {
        kind,
        payload,
        width: width ?? null,
        height: height ?? null,
      }),

    getPopupPayload: <T = unknown>(kind: "mini" | "start" | "complete" | "progress") =>
      invoke<T | null>("popup_get_payload", { kind }),

    syncPopupPayload: (kind, payload) =>
      invoke<boolean>("popup_sync", { kind, payload }),

    resizePopupDialog: (kind, width, height, dock) =>
      invoke<boolean>("popup_resize", { kind, width, height, dock: dock ?? null }),

    readyPopupDialog: (kind) =>
      invoke<boolean>("popup_ready", { kind }),

    hidePopupDialog: (kind, auto) =>
      invoke<boolean>("popup_hide", { kind, auto: auto ?? null }),

    dispatchPopupAction: (eventName, data) =>
      invoke<boolean>("popup_dispatch", { eventName, data }),

    submitPopupAction: (eventName, data) =>
      invoke<boolean>("popup_submit", { eventName, data }),

    onPopupPayload: <T = unknown>(
      cb: (ev: { kind: "mini" | "start" | "complete" | "progress"; payload: T }) => void
    ) => subscribeEvent("popup:payload", cb),

    onPopupAction: <T = unknown>(eventName: string, cb: (data: T) => void) =>
      subscribeEvent<T>(eventName, cb),

    closeCurrentWindow: async () => {
      await appWindow.close();
    },

    onTorrentProgress: (cb) =>
      subscribeEvent("torrent:progress", cb),

    // Native frameless window controls (Tauri v2)
    minimizeWindow: async () => {
      await appWindow.minimize();
    },

    toggleMaximizeWindow: async () => {
      await appWindow.toggleMaximize();
      return appWindow.isMaximized();
    },

    isWindowMaximized: () => appWindow.isMaximized(),

    hideWindow: async () => {
      await appWindow.hide();
    },

    showWindow: async () => {
      await appWindow.show();
    },

    startDragging: async () => {
      await appWindow.startDragging();
    },

    onWindowResized: (cb: () => void) => {
      let active = true;
      let unlistenFn: (() => void) | null = null;
      appWindow
        .onResized(() => {
          if (active) cb();
        })
        .then((unsub) => {
          if (active) unlistenFn = unsub;
          else unsub();
        })
        .catch(() => {});
      return () => {
        active = false;
        if (unlistenFn) unlistenFn();
      };
    },

    setWindowTheme: (dark: boolean, language?: Locale) =>
      invoke<boolean>("window_set_theme", { dark, language: language ?? null }),

    getWindowTheme: () =>
      invoke<{ dark: boolean; theme: "dark" | "light" }>("window_get_theme"),

    onWindowThemeChanged: (
      cb: (ev: { dark: boolean; theme: "dark" | "light"; language?: Locale }) => void
    ) =>
      subscribeEvent<{ dark: boolean; theme: "dark" | "light"; language?: Locale }>(
        "app:theme-changed",
        cb
      ),
  };
}
