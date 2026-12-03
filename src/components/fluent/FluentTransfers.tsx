import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, ChevronDown, Copy, Link2, Magnet, Pause, PictureInPicture2, Play, Plus, Save, ShieldCheck, SlidersHorizontal, Trash2 } from "lucide-react";
import { DownloadCategory, DownloadStatus, DownloadTask, InterfaceTrafficStat, Locale, NetworkInterfaceType, StateFilter } from "../../types/app";
import { formatBytes, formatEta, formatLastTry, formatSpeed, parseSegmentsSafely } from "../../utils/formatters";
import { CAT_ICON, FL_TEXT } from "./FluentNav";

export const L = {
  ar: {
    all: "الكل",
    incomplete: "غير المكتملة",
    complete: "المكتملة",
    active: "نشطة",
    speed: "السرعة الكلية",
    done: "مكتملة",
    queued: "في الانتظار",
    empty: "لا توجد تنزيلات — أفلت رابطاً هنا أو اضغط إضافة",
    eta: "المتبقي",
    conns: "عدد الخيوط",
    bw: "حد السرعة (KB/s، 0 = مفتوح)",
    apply: "تطبيق مباشر",
    props: "الخصائص",
    save: "حفظ الملف",
    copy: "نسخ الرابط",
    del: "حذف",
    segs: "خريطة المقاطع",
    path: "المسار",
    last: "آخر محاولة",
    pause: "إيقاف",
    resume: "استئناف",
    drop: "أفلت الروابط للإضافة",
    showMore: "عرض المزيد",
    showLess: "إخفاء التفاصيل",
    openFile: "فتح الملف",
    showInFolder: "عرض في المجلد",
    st: {
      downloading: "جارٍ التنزيل",
      paused: "متوقف",
      complete: "مكتمل",
      error_410: "انتهى الرابط",
      queued: "منتظر",
      merging: "دمج",
    },
  },
  en: {
    all: "All",
    incomplete: "Incomplete",
    complete: "Complete",
    active: "Active",
    speed: "Total speed",
    done: "Completed",
    queued: "Queued",
    empty: "No downloads — drop a link here or press Add",
    eta: "Remaining",
    conns: "Connections",
    bw: "Speed limit (KB/s, 0 = unlimited)",
    apply: "Apply live",
    props: "Properties",
    save: "Save file",
    copy: "Copy URL",
    del: "Delete",
    segs: "Segment map",
    path: "Path",
    last: "Last try",
    pause: "Pause",
    resume: "Resume",
    drop: "Drop links to add",
    showMore: "Show details",
    showLess: "Hide details",
    openFile: "Open file",
    showInFolder: "Show in folder",
    st: {
      downloading: "Downloading",
      paused: "Paused",
      complete: "Complete",
      error_410: "Link expired",
      queued: "Queued",
      merging: "Merging",
    },
  },
} as const;

export const ST_COLOR: Record<DownloadStatus, string> = {
  downloading: "#5b5bd6",
  paused: "#d97706",
  complete: "#10b981",
  error_410: "#dc2626",
  queued: "#8a8a8a",
  merging: "#8b5cf6",
};

export interface SparkSeries {
  id: string;
  name: string;
  type?: NetworkInterfaceType;
  color: string;
  data: number[];
  speedBps?: number;
  downloadedBytes?: number;
  sharePct?: number;
}

const FALLBACK_IFACE_COLORS = ["#5b5bd6", "#10b981", "#0ea5e9", "#f59e0b", "#ec4899"];

export function getInterfaceColor(index: number, type?: NetworkInterfaceType, used?: Set<string>): string {
  const byType: Record<NetworkInterfaceType, string> = {
    ethernet: "#5b5bd6",
    wifi: "#0ea5e9",
    usb: "#10b981",
    other: "#f59e0b",
  };
  const preferred = type ? byType[type] : FALLBACK_IFACE_COLORS[index % FALLBACK_IFACE_COLORS.length];
  if (!used || !used.has(preferred)) {
    used?.add(preferred);
    return preferred;
  }
  const alt = FALLBACK_IFACE_COLORS.find((c) => !used.has(c)) || FALLBACK_IFACE_COLORS[index % FALLBACK_IFACE_COLORS.length];
  used.add(alt);
  return alt;
}

export function parseInterfaceStatsSafely(raw?: string): InterfaceTrafficStat[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface Props {
  locale: Locale;
  tasks: DownloadTask[];
  allTasks: DownloadTask[];
  stateFilter: StateFilter;
  categoryFilter?: DownloadCategory | null;
  expandedId: string | null;
  speedHistoryMap: Record<string, number[]>;
  ifaceSpeedHistoryMap?: Record<string, SparkSeries[]>;
  onChangeStateFilter: (f: StateFilter) => void;
  onSelectCategory?: (c: DownloadCategory | null) => void;
  onExpand: (id: string | null) => void;
  onOpenProperties: (t: DownloadTask) => void;
  onPauseTask: (t: DownloadTask) => void;
  onResumeTask: (t: DownloadTask) => void;
  onDeleteTask: (t: DownloadTask) => void;
  onSaveFile: (t: DownloadTask) => void;
  onOpenFolder?: (t: DownloadTask) => void;
  onCopyUrl: (url: string) => void;
  onUpdateLiveParams: (id: string, bw: number, conns: number) => void;
  onOpenAddUrl: () => void;
  onDropUrls: (urls: string[]) => void;
  onClearCompleted?: () => void;
  onOpenMiniMonitor?: (task: DownloadTask) => void;
}

export function Spark({
  data,
  color,
  series,
  compact = false,
}: {
  data: number[];
  color: string;
  series?: SparkSeries[];
  compact?: boolean;
}) {
  const activeSeries = (series || []).filter((s) => s.data.length > 0);
  const allValues = [
    ...data,
    ...activeSeries.flatMap((s) => s.data),
  ];
  const max = Math.max(1, ...allValues);

  const toPoints = (arr: number[]) =>
    arr
      .map((v, i) => `${(i / Math.max(1, arr.length - 1)) * 100},${28 - (v / max) * 24}`)
      .join(" ");

  const pts = toPoints(data.length > 1 ? data : [0, data[0] ?? 0]);

  return (
    <div className={`relative w-full ${compact ? "h-10" : "h-11"}`}>
      <svg
        viewBox="0 0 100 30"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        style={{ transform: "scaleX(var(--flip,1))" }}
      >
        <polyline points={`0,30 ${pts} 100,30`} fill={color} opacity={activeSeries.length > 1 ? ".07" : ".12"} />
        <polyline
          points={pts}
          fill="none"
          stroke={color}
          strokeWidth={activeSeries.length > 1 ? "1.2" : "1.6"}
          strokeDasharray={activeSeries.length > 1 ? "2.5 2" : undefined}
          opacity={activeSeries.length > 1 ? "0.55" : "1"}
          vectorEffect="non-scaling-stroke"
        />
        {activeSeries.map((s) => {
          const sPts = toPoints(s.data.length > 1 ? s.data : [0, s.data[0] ?? 0]);
          return (
            <polyline
              key={s.id}
              points={sPts}
              fill="none"
              stroke={s.color}
              strokeWidth="1.75"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      {/* Crisp non-stretched circular live speed markers on the active edge */}
      {activeSeries.map((s) => {
        const lastVal = s.data[s.data.length - 1] ?? 0;
        if (lastVal <= 0 && (s.speedBps ?? 0) <= 0) return null;
        const yPct = ((28 - (lastVal / max) * 24) / 30) * 100;
        return (
          <span
            key={`${s.id}-dot`}
            title={`${s.name}: ${formatSpeed(s.speedBps ?? lastVal)}`}
            className="pointer-events-none absolute end-0 -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 flex items-center justify-center"
            style={{ top: `${Math.max(8, Math.min(92, yPct))}%` }}
          >
            <span
              className="absolute w-3 h-3 rounded-full opacity-30"
              style={{ backgroundColor: s.color }}
            />
            <span
              className="relative w-2 h-2 rounded-full ring-[1.5px] ring-[var(--fl-bg)] shadow-xs"
              style={{ backgroundColor: s.color }}
            />
          </span>
        );
      })}
    </div>
  );
}

export function Expanded({ task, p, l }: { task: DownloadTask; p: Props; l: (typeof L)["ar"] | (typeof L)["en"] }) {
  const [conns, setConns] = useState(task.connections);
  const [bw, setBw] = useState(task.bandwidthLimitKbps);
  const segs = parseSegmentsSafely(task.segmentsJson) as {
    startByte: number;
    endByte: number;
    downloadedBytes: number;
    state: string;
    interfaceIp?: string;
    interfaceName?: string;
  }[];
  const color = ST_COLOR[task.status];
  const running = task.status === "downloading";

  const parsedIfaceStats = parseInterfaceStatsSafely(task.interfaceStatsJson);
  const segDerivedStats: InterfaceTrafficStat[] = (() => {
    if (parsedIfaceStats.length > 0) return parsedIfaceStats;
    const byIp = segs.reduce<Record<string, { name: string; bytes: number }>>((acc, s) => {
      if (!s.interfaceIp) return acc;
      if (!acc[s.interfaceIp]) {
        acc[s.interfaceIp] = { name: s.interfaceName || s.interfaceIp, bytes: 0 };
      }
      acc[s.interfaceIp].bytes += s.downloadedBytes || 0;
      return acc;
    }, {});
    const entries = Object.entries(byIp);
    if (entries.length === 0) return [];
    const total = Math.max(
      1,
      entries.reduce((sum, [, v]) => sum + v.bytes, 0)
    );
    return entries.map(([ip, v]) => ({
      ip,
      name: v.name,
      type: "other",
      speedBps: 0,
      downloadedBytes: v.bytes,
      sharePct: Math.round((v.bytes / total) * 100),
    }));
  })();

  const usedPalette = new Set<string>();
  const coloredIfaceStats = segDerivedStats.map((st, idx) => ({
    ...st,
    color: getInterfaceColor(idx, st.type, usedPalette),
  }));

  const taskSeries = p.ifaceSpeedHistoryMap?.[task._id];

  const Act = ({
    icon: I,
    label,
    onClick,
    danger,
  }: {
    icon: typeof Copy;
    label: string;
    onClick: () => void;
    danger?: boolean;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`fl-focus h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] active:scale-[.97] transition cursor-pointer whitespace-nowrap ${
        danger ? "text-rose-500 hover:border-rose-500/30" : "text-[var(--fl-text)]"
      }`}
    >
      <I size={13.5} />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="p-4 pt-3 space-y-4">
      {/* Unboxed clean metadata summary line */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--fl-sub)] tabular-nums">
        <span className="font-semibold" style={{ color }}>
          {l.st[task.status]}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}
        </span>
        {running && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--fl-text)] font-medium">{formatSpeed(task.speedBps)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {l.eta} {formatEta(task.etaSeconds)}
            </span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span>
          {task.connections} {p.locale === "ar" ? "خيوط" : "threads"}
        </span>
      </div>

      {task.errorMessage && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs">
          <AlertCircle size={14} className="shrink-0" />
          <span className="truncate" dir="auto">{task.errorMessage}</span>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3 min-w-0">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--fl-sub)]">
            <span>{l.segs}</span>
            <span className="tabular-nums">{segs.length}x</span>
          </div>
          <div className="flex gap-[2px] h-2.5">
            {segs.map((s, i) => {
              const len = Math.max(1, s.endByte - s.startByte + 1);
              const pct = Math.min(100, (s.downloadedBytes / len) * 100);
              const ifaceHint = s.interfaceIp
                ? ` · ${s.interfaceName ? `${s.interfaceName} (${s.interfaceIp})` : s.interfaceIp}`
                : "";
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-[var(--fl-stroke)] overflow-hidden"
                  title={`#${i + 1} · ${pct.toFixed(0)}%${ifaceHint}`}
                >
                  <div
                    className="h-full transition-[width] duration-500"
                    style={{ width: `${pct}%`, background: s.state === "error" ? "#dc2626" : color }}
                  />
                </div>
              );
            })}
          </div>
          <Spark
            data={p.speedHistoryMap[task._id] || [0, 0]}
            color={color}
            series={taskSeries}
          />
          {coloredIfaceStats.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)]/70 p-2">
              {coloredIfaceStats.length > 1 && (
                <div className="flex h-1.5 rounded-full overflow-hidden bg-[var(--fl-stroke)] gap-[1px]">
                  {coloredIfaceStats.map((st) => (
                    <div
                      key={st.ip}
                      style={{
                        width: `${Math.max(4, st.sharePct ?? 0)}%`,
                        backgroundColor: st.color,
                      }}
                      title={`${st.name}: ${st.sharePct ?? 0}%`}
                    />
                  ))}
                </div>
              )}
              <div className="space-y-1">
                {coloredIfaceStats.map((st) => (
                  <div
                    key={st.ip}
                    className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.color }}
                      />
                      <span className="truncate font-medium text-[var(--fl-text)]" dir="auto">
                        {st.name}
                      </span>
                      {typeof st.sharePct === "number" && coloredIfaceStats.length > 1 && (
                        <span className="text-[10px] text-[var(--fl-sub)] shrink-0">
                          {st.sharePct}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 font-mono-tabular shrink-0" dir="ltr">
                      {running && (
                        <span className="font-semibold" style={{ color: st.color }}>
                          {formatSpeed(st.speedBps)}
                        </span>
                      )}
                      <span className="text-[var(--fl-sub)]">{formatBytes(st.downloadedBytes)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-[var(--fl-sub)]">URL</dt>
            <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
              {task.url}
            </dd>
            <dt className="text-[var(--fl-sub)]">{l.path}</dt>
            <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
              {task.savePath}
            </dd>
            <dt className="text-[var(--fl-sub)]">{l.last}</dt>
            <dd className="text-[var(--fl-text)]">{formatLastTry(task.lastTryAt, p.locale)}</dd>
            {task.isTorrent && task.torrentInfoHash && (
              <>
                <dt className="text-[var(--fl-sub)] inline-flex items-center gap-1">
                  <Magnet size={11} />
                  <span>Torrent</span>
                </dt>
                <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
                  {task.torrentInfoHash}
                  {typeof task.peersCount === "number" ? ` · ${task.peersCount} peers` : ""}
                </dd>
              </>
            )}
            {task.sha256 && (
              <>
                <dt className="text-[var(--fl-sub)] inline-flex items-center gap-1">
                  <ShieldCheck size={11} className="text-emerald-500" />
                  <span>SHA-256</span>
                </dt>
                <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
                  {task.sha256}
                </dd>
              </>
            )}
          </dl>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] font-medium text-[var(--fl-sub)] flex items-center gap-1.5">
            <SlidersHorizontal size={13} />
            <span>{p.locale === "ar" ? "تحكم مباشر" : "Live Controls"}</span>
          </div>
          <label className="block text-xs text-[var(--fl-text)]">
            {l.conns}: <b className="tabular-nums">{conns}</b>
            <input
              type="range"
              min={1}
              max={32}
              value={conns}
              onChange={(e) => setConns(+e.target.value)}
              className="w-full mt-1 accent-[var(--fl-accent)] cursor-pointer"
            />
          </label>
          <div className="flex items-end gap-2">
            <label className="flex-1 block text-xs text-[var(--fl-text)]">
              {l.bw}
              <input
                type="number"
                min={0}
                value={bw}
                onChange={(e) => setBw(Math.max(0, +e.target.value || 0))}
                className="fl-focus mt-1 w-full h-8 px-2.5 rounded-lg bg-[var(--fl-input)] border border-[var(--fl-stroke)] text-[var(--fl-text)] tabular-nums focus:border-[var(--fl-accent)] outline-none transition-colors"
              />
            </label>
            <button
              type="button"
              onClick={() => p.onUpdateLiveParams(task._id, bw, conns)}
              className="fl-focus h-8 px-3.5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-xs font-medium active:scale-[.97] transition cursor-pointer whitespace-nowrap"
            >
              {l.apply}
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {p.onOpenMiniMonitor && (
              <Act
                icon={PictureInPicture2}
                label={p.locale === "ar" ? "نافذة المتابعة" : "Mini Window"}
                onClick={() => p.onOpenMiniMonitor?.(task)}
              />
            )}
            <Act icon={SlidersHorizontal} label={l.props} onClick={() => p.onOpenProperties(task)} />
            <Act icon={Save} label={l.save} onClick={() => p.onSaveFile(task)} />
            <Act icon={Copy} label={l.copy} onClick={() => p.onCopyUrl(task.url)} />
            <Act icon={Trash2} label={l.del} onClick={() => p.onDeleteTask(task)} danger />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FluentTransfers(p: Props) {
  const l = L[p.locale];
  const [dragging, setDragging] = useState(false);
  const totalSpeed = p.allTasks.reduce((s, t) => s + (t.status === "downloading" ? t.speedBps : 0), 0);
  const stats = [
    { label: l.active, value: String(p.allTasks.filter((t) => t.status === "downloading").length) },
    { label: l.speed, value: formatSpeed(totalSpeed) },
    { label: l.queued, value: String(p.allTasks.filter((t) => t.status === "queued" || t.status === "paused").length) },
    { label: l.done, value: String(p.allTasks.filter((t) => t.status === "complete").length) },
  ];
  const tabs: StateFilter[] = ["all", "incomplete", "complete"];

  return (
    <div
      className="relative flex-1 p-5 space-y-4 overflow-y-auto"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const urls = (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain"))
          .split(/\s+/)
          .filter((u) => /^https?:\/\//i.test(u));
        if (urls.length) p.onDropUrls(urls);
      }}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg p-3.5 bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
            <div className="text-[11px] text-[var(--fl-sub)]">{s.label}</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5">{s.value}</div>
          </div>
        ))}
      </div>

      <div role="tablist" className="inline-flex p-0.5 rounded-lg bg-[var(--fl-stroke)]">
        {tabs.map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={p.stateFilter === tab}
            onClick={() => p.onChangeStateFilter(tab)}
            className="fl-focus relative h-8 px-4 text-[13px] rounded-md"
          >
            {p.stateFilter === tab && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-md bg-[var(--fl-card-hover)] shadow-sm" />}
            <span className="relative">{l[tab]}</span>
          </button>
        ))}
      </div>

      {p.tasks.length === 0 && (
        <button
          onClick={p.onOpenAddUrl}
          className="w-full py-16 rounded-lg border border-dashed border-[var(--fl-stroke)] text-sm text-[var(--fl-sub)] hover:bg-[var(--fl-card)] transition flex flex-col items-center gap-2"
        >
          <Plus size={22} />
          {l.empty}
        </button>
      )}

      <motion.ul layout className="space-y-2">
        {p.tasks.map((task) => {
          const open = p.expandedId === task._id;
          const pct = task.totalBytes > 0 ? Math.min(100, (task.downloadedBytes / task.totalBytes) * 100) : 0;
          const Icon = CAT_ICON[task.category];
          const color = ST_COLOR[task.status];
          const running = task.status === "downloading";
          return (
            <motion.li
              layout
              key={task._id}
              className={`rounded-lg border overflow-hidden transition-colors ${
                open ? "bg-[var(--fl-card-hover)] border-[var(--fl-accent)]/40 shadow-md" : "bg-[var(--fl-card)] border-[var(--fl-stroke)] hover:bg-[var(--fl-card-hover)]"
              }`}
            >
              <div
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => p.onExpand(open ? null : task._id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    p.onExpand(open ? null : task._id);
                  }
                }}
                className="fl-focus flex items-center gap-3 px-4 py-3 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-md grid place-items-center shrink-0" style={{ background: `${color}1f`, color }}>
                  <Icon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13.5px] font-medium truncate" dir="auto">
                      {task.fileName}
                    </span>
                    <span className="text-[11px] shrink-0" style={{ color }}>
                      {l.st[task.status]}
                    </span>
                  </div>
                  <div className="mt-2 h-1 rounded-full bg-[var(--fl-stroke)] overflow-hidden">
                    <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${pct}%` }} transition={{ ease: "easeOut", duration: 0.4 }} />
                  </div>
                  <div className="mt-1.5 flex gap-4 text-[11.5px] text-[var(--fl-sub)] tabular-nums">
                    <span>
                      {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)} · {pct.toFixed(0)}%
                    </span>
                    {running && <span>{formatSpeed(task.speedBps)}</span>}
                    {running && (
                      <span>
                        {l.eta} {formatEta(task.etaSeconds)}
                      </span>
                    )}
                  </div>
                </div>
                {task.status !== "complete" && (
                  <button
                    aria-label={running ? l.pause : l.resume}
                    onClick={(e) => {
                      e.stopPropagation();
                      running ? p.onPauseTask(task) : p.onResumeTask(task);
                    }}
                    className="fl-focus w-8 h-8 rounded-full grid place-items-center hover:bg-[var(--fl-stroke)] active:scale-90 transition"
                  >
                    {running ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                )}
                <ChevronDown size={16} className={`text-[var(--fl-sub)] transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    key="body"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 36 }}
                    className="overflow-hidden border-t border-[var(--fl-stroke)]"
                  >
                    <Expanded task={task} p={p} l={l} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </motion.ul>

      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-3 rounded-xl border-2 border-dashed border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] grid place-items-center pointer-events-none"
          >
            <div className="flex items-center gap-2 text-[var(--fl-accent)] font-medium">
              <Link2 size={18} />
              {l.drop}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
