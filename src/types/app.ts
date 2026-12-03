export type DownloadCategory =
  | "Videos"
  | "Audio"
  | "Compressed"
  | "Documents"
  | "Programs"
  | "Other";

export type DownloadStatus =
  | "downloading"
  | "paused"
  | "complete"
  | "error_410"
  | "queued"
  | "merging";

export type StateFilter = "all" | "complete" | "incomplete";

export type ProxyType = "None" | "HTTP" | "SOCKS5" | "PAC";
export type AuthMethod = "Basic" | "Digest" | "NTLM";
export type Locale = "ar" | "en";
export type PostDownloadAction = "none" | "openFolder" | "sleep" | "shutdown";

export interface TorrentFileEntry {
  index?: number;
  path: string;
  length: number;
}

export type NetworkInterfaceType = "wifi" | "ethernet" | "usb" | "other";

export interface NetworkInterfaceInfo {
  id: string;
  name: string;
  address: string;
  netmask: string;
  family: "IPv4" | "IPv6";
  mac: string;
  type: NetworkInterfaceType;
  cidr?: string | null;
}

export interface SegmentProgress {
  index: number;
  startByte: number;
  endByte: number;
  downloadedBytes: number;
  state: "idle" | "active" | "done" | "paused" | "error";
  interfaceIp?: string;
  interfaceName?: string;
}

export interface InterfaceTrafficStat {
  ip: string;
  name: string;
  type: NetworkInterfaceType;
  speedBps: number;
  downloadedBytes: number;
  sharePct?: number;
}

export interface DownloadTask {
  _id: string;
  fileName: string;
  url: string;
  category: DownloadCategory;
  status: DownloadStatus;
  totalBytes: number;
  downloadedBytes: number;
  speedBps: number;
  etaSeconds: number;
  connections: number; // 1..32
  bandwidthLimitKbps: number; // 0 = unlimited
  lastTryAt: number;
  createdAt: number;
  savePath: string;
  tempPath: string;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
  segmentsJson: string; // JSON.stringify(SegmentProgress[])
  interfaceStatsJson?: string; // JSON.stringify(InterfaceTrafficStat[])
  isHls: boolean;
  convertToMp4: boolean;
  errorMessage?: string;
  scheduledAt?: number;
  mode?: "real" | "simulated";
  sha256?: string;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  peersCount?: number;
  acceptRanges?: boolean;
  startedBySchedule?: boolean;
  formatId?: string;
  isAudioOnly?: boolean;
  allowOverwrite?: boolean;
}

export type UiVariant = "precision" | "split" | "fluent";

export interface AppSettings {
  _id: "default";
  maxConnections: number; // 1..32
  downloadDir: string;
  tempDir: string;
  globalBandwidthLimitKbps: number; // 0 = unlimited
  theme: "light" | "dark";
  language: Locale;
  uiVariant?: UiVariant;
  proxyEnabled: boolean;
  proxyType: ProxyType;
  proxyHost: string;
  proxyPort: number;
  proxyAuthEnabled: boolean;
  proxyAuthMethod: AuthMethod;
  proxyUsername: string;
  proxyPassword: string;
  systemProxyPac: boolean;
  pacUrl: string;
  autoConvertMp4: boolean;
  minFileSizeKb: number;
  organizeByCategory?: boolean;
  developerMode?: boolean;
  multiWanEnabled?: boolean;
  enabledInterfaceIpsJson?: string;
  maxConcurrentDownloads?: number;
  schedulerEnabled?: boolean;
  clipboardMonitorEnabled?: boolean;
  postDownloadAction?: PostDownloadAction;
  showIdmStartDialog?: boolean;
  showIdmProgressDialog?: boolean;
  showIdmCompleteDialog?: boolean;
}

export interface ExclusionRule {
  _id: string;
  ruleType: "domain" | "extension";
  pattern: string;
  enabled: boolean;
  createdAt: number;
}

export interface ScheduleJob {
  _id: string;
  name: string;
  startTime: string; // HH:mm
  stopTime: string;  // HH:mm
  bandwidthCapKbps: number;
  repeat: "once" | "daily" | "weekdays";
  enabled: boolean;
  taskIdsJson: string;
  createdAt: number;
}

export type WorkspaceView = "downloads" | "scheduler" | "exclusions" | "electron";
