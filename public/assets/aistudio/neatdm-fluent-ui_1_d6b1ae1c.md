# NeatDM Studio — واجهة بأسلوب Motrix

أضف هذا الجزء في آخر `src/index.css`:

```css
/* ===== Fluent Expandable design tokens ===== */
:root {
  --fl-bg: #f3f3f3; --fl-nav: rgba(255,255,255,.62); --fl-card: rgba(255,255,255,.82);
  --fl-card-hover: #fff; --fl-stroke: rgba(0,0,0,.08); --fl-text: #1a1a1a; --fl-sub: #616161;
  --fl-accent: #0f6cbd; --fl-accent-soft: rgba(15,108,189,.10);
}
.dark {
  --fl-bg: #202020; --fl-nav: rgba(32,32,32,.7); --fl-card: rgba(255,255,255,.045);
  --fl-card-hover: rgba(255,255,255,.075); --fl-stroke: rgba(255,255,255,.09); --fl-text: #f5f5f5;
  --fl-sub: #a8a8a8; --fl-accent: #479ef5; --fl-accent-soft: rgba(71,158,245,.16);
}
.fl-root { background: var(--fl-bg); color: var(--fl-text);
  font-family: "Segoe UI Variable", "Segoe UI", "IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif; }
.fl-acrylic { backdrop-filter: blur(24px) saturate(1.4); -webkit-backdrop-filter: blur(24px) saturate(1.4); }
.fl-focus:focus-visible { outline: 2px solid var(--fl-accent); outline-offset: 2px; }

/* ===== Motrix-inspired palette (overrides Fluent tokens) ===== */
.mx-root { --mx-rail:#2b2c3b; --fl-bg:#fff; --fl-nav:#f4f5f9; --fl-card:#f4f5f9; --fl-card-hover:#eceefb;
  --fl-stroke:rgba(0,0,0,.07); --fl-text:#25262f; --fl-sub:#7b7d8e; --fl-accent:#5b5bd6; --fl-accent-soft:rgba(91,91,214,.11); }
.dark .mx-root { --mx-rail:#171821; --fl-bg:#1e1f29; --fl-nav:#252633; --fl-card:#2a2b39; --fl-card-hover:#313244;
  --fl-stroke:rgba(255,255,255,.08); --fl-text:#e8e8f0; --fl-sub:#9a9bb0; --fl-accent:#8383f5; --fl-accent-soft:rgba(131,131,245,.16); }
```

## src/components/fluent/MotrixNav.tsx

```tsx
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarClock, Check, Database, Download, Globe, Layers, Moon, Pause, Play, Plus, Radar, Search, Settings, ShieldBan, Sun, Wifi, WifiOff, Clock } from "lucide-react";
import { DownloadCategory, DownloadTask, Locale, StateFilter, WorkspaceView } from "../../types/ndm";
import { formatSpeed } from "../../utils/formatters";
import { CAT_ICON, FL_TEXT } from "./FluentNav";
import { Spark } from "./FluentTransfers";

const T = {
  ar: { tasks: "المهام", all: "كل المهام", incomplete: "قيد التنفيذ", complete: "المكتملة", cats: "التصنيفات", add: "إضافة رابط",
    resume: "استئناف الكل", pause: "إيقاف الكل", search: "بحث…", dl: "التنزيل",
    titles: { downloads: "المهام", sniffer: "التقاط الوسائط", scheduler: "المجدول", exclusions: "الاستبعادات", electron: "قاعدة البيانات" } },
  en: { tasks: "Tasks", all: "All tasks", incomplete: "In progress", complete: "Completed", cats: "Categories", add: "Add URL",
    resume: "Resume all", pause: "Pause all", search: "Search…", dl: "Download",
    titles: { downloads: "Tasks", sniffer: "Media sniffer", scheduler: "Scheduler", exclusions: "Exclusions", electron: "Database" } },
} as const;

type Ico = typeof Layers;

function RailBtn({ icon: Icon, label, active, onClick, dot }: { icon: Ico; label: string; active?: boolean; onClick: () => void; dot?: string }) {
  return (
    <button title={label} aria-label={label} onClick={onClick}
      className={`fl-focus relative w-11 h-11 rounded-xl grid place-items-center transition-all active:scale-90 ${active ? "bg-white/15 text-white" : "text-white/55 hover:text-white hover:bg-white/10"}`}>
      {active && <motion.span layoutId="rail-pill" className="absolute -start-[14px] w-1 h-5 rounded-e-full bg-[#9a9aff]" />}
      <Icon size={20} />
      {dot && <span className={`absolute top-2 end-2 w-2 h-2 rounded-full ${dot}`} />}
    </button>);
}

function SubItem({ icon: Icon, label, count, active, onClick }: { icon: Ico; label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-current={active ? "true" : undefined}
      className={`fl-focus w-full h-9 rounded-lg px-3 flex items-center gap-2.5 text-[13px] transition-colors ${active ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] font-semibold" : "hover:bg-[var(--fl-stroke)]"}`}>
      <Icon size={16} className="shrink-0" /><span className="flex-1 text-start truncate">{label}</span>
      <span className="text-[11px] opacity-70 tabular-nums">{count}</span>
    </button>);
}

interface NavProps {
  locale: Locale; theme: "light" | "dark"; tasks: DownloadTask[]; activeView: WorkspaceView; stateFilter: StateFilter;
  categoryFilter: DownloadCategory | null; wsConnected: boolean;
  onChangeView: (v: WorkspaceView) => void; onChangeStateFilter: (f: StateFilter) => void; onSelectCategory: (c: DownloadCategory | null) => void;
  onOpenAddUrl: () => void; onOpenCommandPalette: () => void; onOpenBrowsers: () => void; onOpenSettings: () => void;
  onToggleTheme: () => void; onToggleLocale: () => void;
}

export function MotrixNav(p: NavProps) {
  const t = T[p.locale]; const ft = FL_TEXT[p.locale];
  const speed = p.tasks.reduce((s, x) => s + (x.status === "downloading" ? x.speedBps : 0), 0);
  const ref = useRef(speed); ref.current = speed;
  const [hist, setHist] = useState<number[]>(() => Array(30).fill(0));
  useEffect(() => { const id = setInterval(() => setHist((h) => [...h.slice(1), ref.current]), 1000); return () => clearInterval(id); }, []);
  const cats = (Object.keys(CAT_ICON) as DownloadCategory[]).filter((c) => p.tasks.some((x) => x.category === c));
  const go = (f: StateFilter, c: DownloadCategory | null) => { p.onChangeView("downloads"); p.onChangeStateFilter(f); p.onSelectCategory(c); };
  const views: [WorkspaceView, Ico, string][] = [
    ["downloads", Download, t.tasks], ["sniffer", Radar, t.titles.sniffer], ["scheduler", CalendarClock, t.titles.scheduler],
    ["exclusions", ShieldBan, t.titles.exclusions], ["electron", Database, t.titles.electron]];

  return (
    <>
      <aside className="w-[72px] shrink-0 h-screen sticky top-0 z-30 flex flex-col items-center gap-2 py-4 bg-[var(--mx-rail)]">
        <div className="w-11 h-11 mb-3 rounded-2xl grid place-items-center text-white bg-gradient-to-br from-[#7c7cf2] to-[#4a4ac4] shadow-lg shadow-indigo-900/40"><Download size={20} /></div>
        <RailBtn icon={Plus} label={t.add} onClick={p.onOpenAddUrl} />
        <div className="w-6 h-px bg-white/10 my-1" />
        {views.map(([v, I, label]) => <RailBtn key={v} icon={I} label={label} active={p.activeView === v} onClick={() => p.onChangeView(v)} />)}
        <div className="flex-1" />
        <RailBtn icon={Search} label="Ctrl K" onClick={p.onOpenCommandPalette} />
        <RailBtn icon={p.wsConnected ? Wifi : WifiOff} label={ft.browsers} onClick={p.onOpenBrowsers} dot={p.wsConnected ? "bg-emerald-400" : "bg-amber-400"} />
        <RailBtn icon={Globe} label={p.locale === "ar" ? "English" : "العربية"} onClick={p.onToggleLocale} />
        <RailBtn icon={p.theme === "dark" ? Sun : Moon} label={p.theme === "dark" ? "Light" : "Dark"} onClick={p.onToggleTheme} />
        <RailBtn icon={Settings} label={ft.settings} onClick={p.onOpenSettings} />
      </aside>

      <AnimatePresence initial={false}>
        {p.activeView === "downloads" && (
          <motion.nav key="sub" initial={{ width: 0, opacity: 0 }} animate={{ width: 220, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            className="shrink-0 h-screen sticky top-0 overflow-hidden bg-[var(--fl-nav)] border-e border-[var(--fl-stroke)]">
            <div className="w-[220px] h-full flex flex-col gap-1 p-3">
              <h2 className="px-3 pt-2 pb-3 text-base font-semibold">{t.tasks}</h2>
              <SubItem icon={Layers} label={t.all} count={p.tasks.length} active={p.stateFilter === "all" && !p.categoryFilter} onClick={() => go("all", null)} />
              <SubItem icon={Clock} label={t.incomplete} count={p.tasks.filter((x) => x.status !== "complete").length} active={p.stateFilter === "incomplete" && !p.categoryFilter} onClick={() => go("incomplete", null)} />
              <SubItem icon={Check} label={t.complete} count={p.tasks.filter((x) => x.status === "complete").length} active={p.stateFilter === "complete" && !p.categoryFilter} onClick={() => go("complete", null)} />
              {cats.length > 0 && <div className="px-3 pt-4 pb-1 text-[11px] uppercase tracking-wide text-[var(--fl-sub)]">{t.cats}</div>}
              {cats.map((c) => (
                <SubItem key={c} icon={CAT_ICON[c]} label={ft[c]} count={p.tasks.filter((x) => x.category === c).length} active={p.categoryFilter === c} onClick={() => go("all", c)} />))}
              <div className="flex-1" />
              <div className="rounded-xl p-3 bg-[var(--fl-bg)] border border-[var(--fl-stroke)]">
                <div className="flex items-center justify-between text-[11px] text-[var(--fl-sub)]"><span>{t.dl}</span><Download size={12} /></div>
                <div className="text-lg font-semibold tabular-nums" dir="ltr">{formatSpeed(speed)}</div>
                <Spark data={hist} color="#5b5bd6" />
              </div>
            </div>
          </motion.nav>)}
      </AnimatePresence>
    </>);
}

interface BarProps {
  locale: Locale; activeView: WorkspaceView; searchQuery: string; onSearchChange: (v: string) => void;
  onOpenAddUrl: () => void; onPauseAll: () => void; onResumeAll: () => void;
}

export function MotrixBar(p: BarProps) {
  const t = T[p.locale];
  const Ib = ({ icon: I, label, onClick, primary }: { icon: Ico; label: string; onClick: () => void; primary?: boolean }) => (
    <button title={label} aria-label={label} onClick={onClick}
      className={`fl-focus w-9 h-9 rounded-full grid place-items-center transition active:scale-90 ${primary ? "bg-[var(--fl-accent)] text-white hover:brightness-110" : "hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)]"}`}>
      <I size={17} /></button>);
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 px-6 h-16 bg-[var(--fl-bg)]/90 fl-acrylic border-b border-[var(--fl-stroke)]">
      <h1 className="text-lg font-semibold me-auto">{t.titles[p.activeView as keyof typeof t.titles] ?? t.tasks}</h1>
      <label className="relative hidden sm:block w-60">
        <Search size={14} className="absolute start-3.5 top-1/2 -translate-y-1/2 text-[var(--fl-sub)]" />
        <input value={p.searchQuery} onChange={(e) => p.onSearchChange(e.target.value)} placeholder={t.search}
          className="fl-focus w-full h-9 ps-9 pe-3 text-[13px] rounded-full bg-[var(--fl-card)] border border-transparent focus:border-[var(--fl-accent)] outline-none transition-colors" />
      </label>
      <Ib icon={Play} label={t.resume} onClick={p.onResumeAll} />
      <Ib icon={Pause} label={t.pause} onClick={p.onPauseAll} />
      <Ib icon={Plus} label={t.add} onClick={p.onOpenAddUrl} primary />
    </header>);
}

```

## src/components/fluent/MotrixTasks.tsx

```tsx
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Copy, Inbox, Link2, Pause, Play, Save, Trash2 } from "lucide-react";
import { formatBytes, formatEta, formatSpeed } from "../../utils/formatters";
import { CAT_ICON } from "./FluentNav";
import { Expanded, L, ST_COLOR, type Props } from "./FluentTransfers";

export function MotrixTasks(p: Props) {
  const l = L[p.locale];
  const [dragging, setDragging] = useState(false);
  const Ib = ({ icon: I, label, onClick, danger }: { icon: typeof Copy; label: string; onClick: () => void; danger?: boolean }) => (
    <button title={label} aria-label={label} onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={`fl-focus w-8 h-8 rounded-full grid place-items-center hover:bg-[var(--fl-stroke)] active:scale-90 transition ${danger ? "hover:text-red-500" : ""}`}><I size={15} /></button>);

  return (
    <div className="relative flex-1 px-4 py-3 overflow-y-auto"
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false);
        const urls = (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain")).split(/\s+/).filter((u) => /^https?:\/\//i.test(u));
        if (urls.length) p.onDropUrls(urls);
      }}>
      {p.tasks.length === 0 && (
        <button onClick={p.onOpenAddUrl} className="mx-auto mt-24 flex flex-col items-center gap-3 text-sm text-[var(--fl-sub)] hover:text-[var(--fl-accent)] transition">
          <Inbox size={56} strokeWidth={1.2} />{l.empty}</button>)}

      <ul className="space-y-1">
        {p.tasks.map((task) => {
          const open = p.expandedId === task._id;
          const pct = task.totalBytes > 0 ? Math.min(100, (task.downloadedBytes / task.totalBytes) * 100) : 0;
          const Icon = CAT_ICON[task.category];
          const color = ST_COLOR[task.status];
          const running = task.status === "downloading";
          return (
            <motion.li layout="position" key={task._id} className={`group rounded-xl transition-colors ${open ? "bg-[var(--fl-card)]" : "hover:bg-[var(--fl-card)]"}`}>
              <div role="button" tabIndex={0} aria-expanded={open} onClick={() => p.onExpand(open ? null : task._id)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); p.onExpand(open ? null : task._id); } }}
                className="fl-focus flex items-center gap-3.5 px-3 py-3 cursor-pointer rounded-xl">
                <div className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ background: `${color}1c`, color }}><Icon size={19} /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate" dir="auto">{task.fileName}</span>
                    <span className="text-[10.5px] px-1.5 py-px rounded-full shrink-0" style={{ background: `${color}1c`, color }}>{l.st[task.status]}</span>
                  </div>
                  <div className="mt-2 h-[3px] rounded-full bg-[var(--fl-stroke)] overflow-hidden">
                    <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${pct}%` }} transition={{ duration: .4, ease: "easeOut" }} />
                  </div>
                  <div className="mt-1.5 flex gap-4 text-[11.5px] text-[var(--fl-sub)] tabular-nums">
                    <span>{formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}</span>
                    {running && <span>{formatSpeed(task.speedBps)}</span>}
                    {running && <span>{l.eta} {formatEta(task.etaSeconds)}</span>}
                  </div>
                </div>
                <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  {task.status !== "complete" && (running
                    ? <Ib icon={Pause} label={l.pause} onClick={() => p.onPauseTask(task)} />
                    : <Ib icon={Play} label={l.resume} onClick={() => p.onResumeTask(task)} />)}
                  <Ib icon={Save} label={l.save} onClick={() => p.onSaveFile(task)} />
                  <Ib icon={Copy} label={l.copy} onClick={() => p.onCopyUrl(task.url)} />
                  <Ib icon={Trash2} label={l.del} onClick={() => p.onDeleteTask(task)} danger />
                </div>
                <span className="w-11 text-end text-xs font-medium tabular-nums" style={{ color }}>{pct.toFixed(0)}%</span>
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 36 }} className="overflow-hidden mx-3 border-t border-[var(--fl-stroke)]">
                    <Expanded task={task} p={p} l={l} />
                  </motion.div>)}
              </AnimatePresence>
            </motion.li>);
        })}
      </ul>

      <AnimatePresence>
        {dragging && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-3 rounded-2xl border-2 border-dashed border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] grid place-items-center pointer-events-none">
            <div className="flex items-center gap-2 text-[var(--fl-accent)] font-medium"><Link2 size={18} />{l.drop}</div>
          </motion.div>)}
      </AnimatePresence>
    </div>);
}

```

## src/components/fluent/FluentTransfers.tsx

```tsx
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Copy, Pause, Play, Save, SlidersHorizontal, Trash2, Link2, Plus } from "lucide-react";
import { DownloadStatus, DownloadTask, Locale, StateFilter } from "../../types/ndm";
import { formatBytes, formatEta, formatLastTry, formatSpeed, parseSegmentsSafely } from "../../utils/formatters";
import { CAT_ICON, FL_TEXT } from "./FluentNav";

export const L = {
  ar: { all: "الكل", incomplete: "غير المكتملة", complete: "المكتملة", active: "نشطة", speed: "السرعة الكلية", done: "مكتملة",
    queued: "في الانتظار", empty: "لا توجد تنزيلات — أفلت رابطاً هنا أو اضغط إضافة", eta: "المتبقي", conns: "عدد الخيوط",
    bw: "حد السرعة (KB/s، 0 = مفتوح)", apply: "تطبيق مباشر", props: "الخصائص", save: "حفظ الملف", copy: "نسخ الرابط",
    del: "حذف", segs: "خريطة المقاطع", path: "المسار", last: "آخر محاولة", pause: "إيقاف", resume: "استئناف", drop: "أفلت الروابط للإضافة",
    st: { downloading: "جارٍ التنزيل", paused: "متوقف", complete: "مكتمل", error_410: "انتهى الرابط", queued: "منتظر", merging: "دمج" } },
  en: { all: "All", incomplete: "Incomplete", complete: "Complete", active: "Active", speed: "Total speed", done: "Completed",
    queued: "Queued", empty: "No downloads — drop a link here or press Add", eta: "Remaining", conns: "Connections",
    bw: "Speed limit (KB/s, 0 = unlimited)", apply: "Apply live", props: "Properties", save: "Save file", copy: "Copy URL",
    del: "Delete", segs: "Segment map", path: "Path", last: "Last try", pause: "Pause", resume: "Resume", drop: "Drop links to add",
    st: { downloading: "Downloading", paused: "Paused", complete: "Complete", error_410: "Link expired", queued: "Queued", merging: "Merging" } },
} as const;

export const ST_COLOR: Record<DownloadStatus, string> = {
  downloading: "#5b5bd6", paused: "#d97706", complete: "#10b981", error_410: "#dc2626", queued: "#8a8a8a", merging: "#8b5cf6",
};

export interface Props {
  locale: Locale; tasks: DownloadTask[]; allTasks: DownloadTask[]; stateFilter: StateFilter; expandedId: string | null;
  speedHistoryMap: Record<string, number[]>;
  onChangeStateFilter: (f: StateFilter) => void; onExpand: (id: string | null) => void;
  onOpenProperties: (t: DownloadTask) => void; onPauseTask: (t: DownloadTask) => void; onResumeTask: (t: DownloadTask) => void;
  onDeleteTask: (t: DownloadTask) => void; onSaveFile: (t: DownloadTask) => void; onCopyUrl: (url: string) => void;
  onUpdateLiveParams: (id: string, bw: number, conns: number) => void; onOpenAddUrl: () => void; onDropUrls: (urls: string[]) => void;
}

export function Spark({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(1, ...data);
  const pts = data.map((v, i) => `${(i / Math.max(1, data.length - 1)) * 100},${28 - (v / max) * 26}`).join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="w-full h-10" style={{ transform: "scaleX(var(--flip,1))" }}>
      <polyline points={`0,30 ${pts} 100,30`} fill={color} opacity=".12" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>);
}

export function Expanded({ task, p, l }: { task: DownloadTask; p: Props; l: (typeof L)["ar"] | (typeof L)["en"] }) {
  const [conns, setConns] = useState(task.connections);
  const [bw, setBw] = useState(task.bandwidthLimitKbps);
  const segs = parseSegmentsSafely(task.segmentsJson) as { startByte: number; endByte: number; downloadedBytes: number; state: string }[];
  const color = ST_COLOR[task.status];
  const Act = ({ icon: I, label, onClick, danger }: { icon: typeof Copy; label: string; onClick: () => void; danger?: boolean }) => (
    <button onClick={onClick} className={`fl-focus h-8 px-3 rounded-md flex items-center gap-1.5 text-xs border border-[var(--fl-stroke)] hover:bg-[var(--fl-stroke)] active:scale-[.97] transition ${danger ? "text-red-500" : ""}`}>
      <I size={14} />{label}</button>);
  return (
    <div className="grid gap-4 p-4 pt-2 md:grid-cols-2">
      <div className="space-y-3">
        <div className="text-[11px] uppercase tracking-wide text-[var(--fl-sub)]">{l.segs}</div>
        <div className="flex gap-[2px] h-3">
          {segs.map((s, i) => {
            const len = Math.max(1, s.endByte - s.startByte + 1);
            const pct = Math.min(100, (s.downloadedBytes / len) * 100);
            return (
              <div key={i} className="flex-1 rounded-sm bg-[var(--fl-stroke)] overflow-hidden" title={`#${i + 1} · ${pct.toFixed(0)}%`}>
                <div className="h-full transition-[width] duration-500" style={{ width: `${pct}%`, background: s.state === "error" ? "#dc2626" : color }} />
              </div>);
          })}
        </div>
        <Spark data={p.speedHistoryMap[task._id] || [0, 0]} color={color} />
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-[var(--fl-sub)]">URL</dt><dd className="truncate font-mono-tabular" dir="ltr">{task.url}</dd>
          <dt className="text-[var(--fl-sub)]">{l.path}</dt><dd className="truncate font-mono-tabular" dir="ltr">{task.savePath}</dd>
          <dt className="text-[var(--fl-sub)]">{l.last}</dt><dd>{formatLastTry(task.lastTryAt, p.locale)}</dd>
        </dl>
      </div>
      <div className="space-y-3">
        <div className="text-[11px] uppercase tracking-wide text-[var(--fl-sub)] flex items-center gap-1.5"><SlidersHorizontal size={13} />Live</div>
        <label className="block text-xs">{l.conns}: <b className="tabular-nums">{conns}</b>
          <input type="range" min={1} max={32} value={conns} onChange={(e) => setConns(+e.target.value)} className="w-full accent-[var(--fl-accent)]" /></label>
        <label className="block text-xs">{l.bw}
          <input type="number" min={0} value={bw} onChange={(e) => setBw(Math.max(0, +e.target.value || 0))}
            className="fl-focus mt-1 w-full h-8 px-2 rounded-md bg-[var(--fl-card)] border border-[var(--fl-stroke)] tabular-nums" /></label>
        <button onClick={() => p.onUpdateLiveParams(task._id, bw, conns)}
          className="fl-focus h-8 px-3 rounded-md bg-[var(--fl-accent)] text-white text-xs font-medium hover:brightness-110 active:scale-[.97] transition">{l.apply}</button>
        <div className="flex flex-wrap gap-2 pt-1">
          <Act icon={SlidersHorizontal} label={l.props} onClick={() => p.onOpenProperties(task)} />
          <Act icon={Save} label={l.save} onClick={() => p.onSaveFile(task)} />
          <Act icon={Copy} label={l.copy} onClick={() => p.onCopyUrl(task.url)} />
          <Act icon={Trash2} label={l.del} onClick={() => p.onDeleteTask(task)} danger />
        </div>
      </div>
    </div>);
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
    <div className="relative flex-1 p-5 space-y-4 overflow-y-auto"
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false);
        const urls = (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain")).split(/\s+/).filter((u) => /^https?:\/\//i.test(u));
        if (urls.length) p.onDropUrls(urls);
      }}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg p-3.5 bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
            <div className="text-[11px] text-[var(--fl-sub)]">{s.label}</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5">{s.value}</div>
          </div>))}
      </div>

      <div role="tablist" className="inline-flex p-0.5 rounded-lg bg-[var(--fl-stroke)]">
        {tabs.map((tab) => (
          <button key={tab} role="tab" aria-selected={p.stateFilter === tab} onClick={() => p.onChangeStateFilter(tab)}
            className="fl-focus relative h-8 px-4 text-[13px] rounded-md">
            {p.stateFilter === tab && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-md bg-[var(--fl-card-hover)] shadow-sm" />}
            <span className="relative">{l[tab]}</span>
          </button>))}
      </div>

      {p.tasks.length === 0 && (
        <button onClick={p.onOpenAddUrl} className="w-full py-16 rounded-lg border border-dashed border-[var(--fl-stroke)] text-sm text-[var(--fl-sub)] hover:bg-[var(--fl-card)] transition flex flex-col items-center gap-2">
          <Plus size={22} />{l.empty}</button>)}

      <motion.ul layout className="space-y-2">
        {p.tasks.map((task) => {
          const open = p.expandedId === task._id;
          const pct = task.totalBytes > 0 ? Math.min(100, (task.downloadedBytes / task.totalBytes) * 100) : 0;
          const Icon = CAT_ICON[task.category];
          const color = ST_COLOR[task.status];
          const running = task.status === "downloading";
          return (
            <motion.li layout key={task._id}
              className={`rounded-lg border overflow-hidden transition-colors ${open ? "bg-[var(--fl-card-hover)] border-[var(--fl-accent)]/40 shadow-md" : "bg-[var(--fl-card)] border-[var(--fl-stroke)] hover:bg-[var(--fl-card-hover)]"}`}>
              <div role="button" tabIndex={0} aria-expanded={open} onClick={() => p.onExpand(open ? null : task._id)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); p.onExpand(open ? null : task._id); } }}
                className="fl-focus flex items-center gap-3 px-4 py-3 cursor-pointer">
                <div className="w-9 h-9 rounded-md grid place-items-center shrink-0" style={{ background: `${color}1f`, color }}><Icon size={18} /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13.5px] font-medium truncate" dir="auto">{task.fileName}</span>
                    <span className="text-[11px] shrink-0" style={{ color }}>{l.st[task.status]}</span>
                  </div>
                  <div className="mt-2 h-1 rounded-full bg-[var(--fl-stroke)] overflow-hidden">
                    <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${pct}%` }} transition={{ ease: "easeOut", duration: .4 }} />
                  </div>
                  <div className="mt-1.5 flex gap-4 text-[11.5px] text-[var(--fl-sub)] tabular-nums">
                    <span>{formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)} · {pct.toFixed(0)}%</span>
                    {running && <span>{formatSpeed(task.speedBps)}</span>}
                    {running && <span>{l.eta} {formatEta(task.etaSeconds)}</span>}
                  </div>
                </div>
                {task.status !== "complete" && (
                  <button aria-label={running ? l.pause : l.resume}
                    onClick={(e) => { e.stopPropagation(); running ? p.onPauseTask(task) : p.onResumeTask(task); }}
                    className="fl-focus w-8 h-8 rounded-full grid place-items-center hover:bg-[var(--fl-stroke)] active:scale-90 transition">
                    {running ? <Pause size={16} /> : <Play size={16} />}</button>)}
                <ChevronDown size={16} className={`text-[var(--fl-sub)] transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div key="body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 36 }} className="overflow-hidden border-t border-[var(--fl-stroke)]">
                    <Expanded task={task} p={p} l={l} />
                  </motion.div>)}
              </AnimatePresence>
            </motion.li>);
        })}
      </motion.ul>

      <AnimatePresence>
        {dragging && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-3 rounded-xl border-2 border-dashed border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] grid place-items-center pointer-events-none">
            <div className="flex items-center gap-2 text-[var(--fl-accent)] font-medium"><Link2 size={18} />{l.drop}</div>
          </motion.div>)}
      </AnimatePresence>
    </div>);
}

```

## src/components/fluent/FluentNav.tsx

```tsx
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AppWindow, Archive, CalendarClock, ChevronDown, Database, Download, File, FileText,
  Film, Globe, Menu, Moon, Music, Pause, Play, Plus, Radar, Search, Settings, ShieldBan, Sun, Wifi, WifiOff,
} from "lucide-react";
import { DownloadCategory, DownloadTask, Locale, WorkspaceView } from "../../types/ndm";

export const FL_TEXT = {
  ar: { downloads: "التنزيلات", sniffer: "التقاط الوسائط", scheduler: "المجدول", exclusions: "الاستبعادات",
    electron: "قاعدة البيانات", all: "الكل", settings: "الإعدادات", browsers: "المتصفحات", search: "بحث في التنزيلات…",
    add: "إضافة رابط", pauseAll: "إيقاف الكل", resumeAll: "استئناف الكل", connected: "الجسر متصل", offline: "الجسر غير متصل",
    Videos: "فيديو", Audio: "صوت", Compressed: "مضغوطات", Documents: "مستندات", Programs: "برامج", Other: "أخرى", palette: "الأوامر" },
  en: { downloads: "Downloads", sniffer: "Media sniffer", scheduler: "Scheduler", exclusions: "Exclusions",
    electron: "Database", all: "All", settings: "Settings", browsers: "Browsers", search: "Search downloads…",
    add: "Add URL", pauseAll: "Pause all", resumeAll: "Resume all", connected: "Bridge connected", offline: "Bridge offline",
    Videos: "Videos", Audio: "Audio", Compressed: "Compressed", Documents: "Documents", Programs: "Programs", Other: "Other", palette: "Commands" },
} as const;

export const CAT_ICON: Record<DownloadCategory, typeof File> = {
  Videos: Film, Audio: Music, Compressed: Archive, Documents: FileText, Programs: AppWindow, Other: File,
};

interface NavProps {
  locale: Locale; theme: "light" | "dark"; tasks: DownloadTask[]; activeView: WorkspaceView;
  categoryFilter: DownloadCategory | null; wsConnected: boolean;
  onChangeView: (v: WorkspaceView) => void; onSelectCategory: (c: DownloadCategory | null) => void;
  onOpenCommandPalette: () => void; onOpenBrowsers: () => void; onOpenSettings: () => void;
  onToggleTheme: () => void; onToggleLocale: () => void;
}

export function FluentNav(p: NavProps) {
  const t = FL_TEXT[p.locale];
  const [open, setOpen] = useState(true);
  const [catsOpen, setCatsOpen] = useState(true);
  const cats = Object.keys(CAT_ICON) as DownloadCategory[];

  const Item = ({ icon: Icon, label, active, onClick, badge, trailing }: {
    icon: typeof File; label: string; active?: boolean; onClick: () => void; badge?: number; trailing?: React.ReactNode;
  }) => (
    <button onClick={onClick} title={label} aria-current={active ? "page" : undefined}
      className={`fl-focus relative w-full h-10 rounded-md flex items-center gap-3 px-3 text-[13px] transition-colors
        ${active ? "bg-[var(--fl-accent-soft)] font-semibold" : "hover:bg-[var(--fl-stroke)]"}`}>
      {active && <motion.span layoutId="nav-pill" className="absolute start-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-[var(--fl-accent)]" />}
      <Icon size={18} className={`shrink-0 ${active ? "text-[var(--fl-accent)]" : ""}`} />
      {open && <span className="flex-1 text-start truncate">{label}</span>}
      {open && badge !== undefined && badge > 0 && (
        <span className="text-[11px] px-1.5 rounded-full bg-[var(--fl-stroke)] tabular-nums">{badge}</span>)}
      {open && trailing}
    </button>
  );

  return (
    <motion.aside initial={false} animate={{ width: open ? 264 : 56 }} transition={{ type: "spring", stiffness: 420, damping: 38 }}
      className="fl-acrylic shrink-0 h-screen sticky top-0 flex flex-col gap-0.5 p-1.5 bg-[var(--fl-nav)] border-e border-[var(--fl-stroke)] overflow-hidden">
      <button onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}
        className="fl-focus h-10 w-10 rounded-md grid place-items-center hover:bg-[var(--fl-stroke)] mb-1"><Menu size={18} /></button>

      <Item icon={Search} label={t.palette + "  Ctrl K"} onClick={p.onOpenCommandPalette} />
      <div className="h-2" />

      <Item icon={Download} label={t.downloads} active={p.activeView === "downloads" && !p.categoryFilter}
        badge={p.tasks.filter((x) => x.status !== "complete").length}
        onClick={() => { p.onChangeView("downloads"); p.onSelectCategory(null); }}
        trailing={<span role="button" aria-label="expand" onClick={(e) => { e.stopPropagation(); setCatsOpen(!catsOpen); }}
          className="p-1 rounded hover:bg-[var(--fl-stroke)]"><ChevronDown size={14} className={`transition-transform ${catsOpen ? "" : "-rotate-90 rtl:rotate-90"}`} /></span>} />

      <AnimatePresence initial={false}>
        {open && catsOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden ms-5 border-s border-[var(--fl-stroke)] ps-1.5 flex flex-col gap-0.5">
            {cats.map((c) => (
              <Item key={c} icon={CAT_ICON[c]} label={t[c]} active={p.activeView === "downloads" && p.categoryFilter === c}
                badge={p.tasks.filter((x) => x.category === c).length}
                onClick={() => { p.onChangeView("downloads"); p.onSelectCategory(c); }} />))}
          </motion.div>)}
      </AnimatePresence>

      <Item icon={Radar} label={t.sniffer} active={p.activeView === "sniffer"} onClick={() => p.onChangeView("sniffer")} />
      <Item icon={CalendarClock} label={t.scheduler} active={p.activeView === "scheduler"} onClick={() => p.onChangeView("scheduler")} />
      <Item icon={ShieldBan} label={t.exclusions} active={p.activeView === "exclusions"} onClick={() => p.onChangeView("exclusions")} />
      <Item icon={Database} label={t.electron} active={p.activeView === "electron"} onClick={() => p.onChangeView("electron")} />

      <div className="flex-1" />
      <Item icon={Globe} label={t.browsers} onClick={p.onOpenBrowsers}
        trailing={p.wsConnected ? <Wifi size={14} className="text-emerald-500" /> : <WifiOff size={14} className="text-amber-500" />} />
      <Item icon={p.theme === "dark" ? Sun : Moon} label={p.theme === "dark" ? "Light" : "Dark"} onClick={p.onToggleTheme} />
      <Item icon={Globe} label={p.locale === "ar" ? "English" : "العربية"} onClick={p.onToggleLocale} />
      <Item icon={Settings} label={t.settings} onClick={p.onOpenSettings} />
    </motion.aside>
  );
}

interface BarProps {
  locale: Locale; searchQuery: string; onSearchChange: (v: string) => void; onOpenAddUrl: () => void;
  onPauseAll: () => void; onResumeAll: () => void;
}

export function FluentCommandBar(p: BarProps) {
  const t = FL_TEXT[p.locale];
  const Btn = ({ icon: Icon, label, onClick, primary }: { icon: typeof File; label: string; onClick: () => void; primary?: boolean }) => (
    <button onClick={onClick} title={label}
      className={`fl-focus h-9 px-3 rounded-md flex items-center gap-2 text-[13px] font-medium transition-all active:scale-[.97]
        ${primary ? "bg-[var(--fl-accent)] text-white hover:brightness-110" : "hover:bg-[var(--fl-stroke)]"}`}>
      <Icon size={16} /><span className="hidden lg:inline">{label}</span></button>);
  return (
    <header className="fl-acrylic sticky top-0 z-20 flex items-center gap-2 px-4 h-14 bg-[var(--fl-nav)] border-b border-[var(--fl-stroke)]">
      <Btn icon={Plus} label={t.add} onClick={p.onOpenAddUrl} primary />
      <Btn icon={Play} label={t.resumeAll} onClick={p.onResumeAll} />
      <Btn icon={Pause} label={t.pauseAll} onClick={p.onPauseAll} />
      <div className="flex-1" />
      <label className="relative w-full max-w-sm">
        <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--fl-sub)]" />
        <input value={p.searchQuery} onChange={(e) => p.onSearchChange(e.target.value)} placeholder={t.search}
          className="fl-focus w-full h-9 ps-9 pe-3 text-[13px] rounded-md bg-[var(--fl-card)] border border-[var(--fl-stroke)] border-b-2 focus:border-b-[var(--fl-accent)] outline-none transition-colors" />
      </label>
    </header>
  );
}

```

## src/App.tsx

```tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { MotrixBar, MotrixNav } from "./components/fluent/MotrixNav";
import { MotrixTasks } from "./components/fluent/MotrixTasks";
import { AddUrlModal } from "./components/AddUrlModal";
import { BrowsersModal } from "./components/BrowsersModal";
import { CommandPaletteModal } from "./components/CommandPaletteModal";
import { ElectronRealmView } from "./components/ElectronRealmView";
import { ExclusionsView } from "./components/ExclusionsView";
import { MediaSnifferView } from "./components/MediaSnifferView";
import { PropertiesModal } from "./components/PropertiesModal";
import { SchedulerView } from "./components/SchedulerView";
import { SettingsModal } from "./components/SettingsModal";
import {
  buildInitialSegments,
  classifyFileCategory,
  DEFAULT_SETTINGS,
  realmDb,
} from "./db/realmDatabase";
import {
  pauseDownloadTask,
  rebalanceSegmentsForConnections,
  startOrResumeDownloadTask,
  stopDownloadTask,
  triggerDiskSave,
} from "./engine/downloadEngine";
import { UI_COPY } from "./i18n/translations";
import {
  AppSettings,
  DownloadCategory,
  DownloadTask,
  ExclusionRule,
  ScheduleJob,
  SniffedMediaItem,
  StateFilter,
  WorkspaceView,
} from "./types/ndm";

export default function App() {
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [exclusions, setExclusions] = useState<ExclusionRule[]>([]);
  const [schedules, setSchedules] = useState<ScheduleJob[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [activeView, setActiveView] = useState<WorkspaceView>("downloads");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<DownloadCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Modals & Slide-Over Inspector
  const [addUrlOpen, setAddUrlOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [browsersOpen, setBrowsersOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [inspectorTaskId, setInspectorTaskId] = useState<string | null>(null);
  const [propertiesTaskId, setPropertiesTaskId] = useState<string | null>(null);
  const [speedHistoryMap, setSpeedHistoryMap] = useState<Record<string, number[]>>({});

  // WebSocket & Extension Interception state
  const [wsConnected, setWsConnected] = useState(false);
  const [localPort10007Active, setLocalPort10007Active] = useState(false);
  const [interceptionPaused, setInterceptionPaused] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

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
      if (sList[0]) {
        setSettings(sList[0]);
      }
      setExclusions(eList);
      setSchedules(jList);
    } catch (err) {
      console.error("Failed to load Realm DB:", err);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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

  // Apply theme & RTL/LTR direction cleanly to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
  }, [settings.theme, settings.language]);

  const exclusionsRef = useRef(exclusions);
  exclusionsRef.current = exclusions;
  const interceptionPausedRef = useRef(interceptionPaused);
  interceptionPausedRef.current = interceptionPaused;

  const enqueueIncomingUrl = useCallback(
    async (params: {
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
    }) => {
      const currentSettings = settingsRef.current;
      const activeRules = exclusionsRef.current.filter((r) => r.enabled);
      const lowerUrl = params.url.toLowerCase();

      for (const rule of activeRules) {
        if (rule.ruleType === "domain" && lowerUrl.includes(rule.pattern.toLowerCase())) {
          showToast(
            currentSettings.language === "ar"
              ? `تم تجاهل الرابط حسب قاعدة الاستبعاد (${rule.pattern})`
              : `Bypassed by exclusion rule (${rule.pattern})`
          );
          return;
        }
        if (rule.ruleType === "extension" && lowerUrl.split("?")[0].endsWith(rule.pattern.toLowerCase())) {
          showToast(
            currentSettings.language === "ar"
              ? `تم تجاهل الامتداد المستبعد (${rule.pattern})`
              : `Bypassed excluded extension (${rule.pattern})`
          );
          return;
        }
      }

      if (
        params.totalBytes &&
        params.totalBytes > 0 &&
        params.totalBytes < currentSettings.minFileSizeKb * 1024
      ) {
        showToast(
          currentSettings.language === "ar"
            ? `الملف أصغر من الحد الأدنى (${currentSettings.minFileSizeKb} KB)`
            : `Skipped: smaller than ${currentSettings.minFileSizeKb} KB threshold`
        );
        return;
      }

      const derivedName =
        params.fileName ||
        params.url.split("/").pop()?.split("?")[0] ||
        `download_${Date.now()}.bin`;

      const totalBytes = params.totalBytes && params.totalBytes > 0 ? params.totalBytes : 52 * 1024 * 1024;
      const conns = Math.max(1, Math.min(32, params.connections ?? currentSettings.maxConnections));
      const isHls = Boolean(params.isHls || /\.m3u8(\?|$)/i.test(params.url) || /\.ts$/i.test(derivedName));
      const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const sep = currentSettings.downloadDir.includes("\\") ? "\\" : "/";
      const newTask: DownloadTask = {
        _id: taskId,
        fileName: derivedName,
        url: params.url,
        category: classifyFileCategory(derivedName, params.mimeType),
        status: "queued",
        totalBytes,
        downloadedBytes: 0,
        speedBps: 0,
        etaSeconds: 0,
        connections: conns,
        bandwidthLimitKbps: params.bandwidthLimitKbps ?? 0,
        lastTryAt: Date.now(),
        createdAt: Date.now(),
        savePath: `${currentSettings.downloadDir}${sep}${derivedName}`,
        tempPath: `${currentSettings.tempDir}${sep}${taskId}`,
        referer: params.referer,
        cookiesJson: params.cookiesJson,
        headersJson: params.headersJson,
        segmentsJson: JSON.stringify(buildInitialSegments(totalBytes, conns, 0)),
        isHls,
        convertToMp4: Boolean(params.convertToMp4 ?? (isHls && currentSettings.autoConvertMp4)),
        mode: params.mode ?? "simulated",
      };

      await realmDb.upsert("DownloadTask", newTask);
      setSelectedTaskId(newTask._id);
      setInspectorTaskId(newTask._id);

      await startOrResumeDownloadTask(
        newTask,
        () => settingsRef.current,
        () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
      );
    },
    [showToast]
  );

  // Connect to Local WebSocket Bridge (/ws/download & Electron IPC)
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/download`;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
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
          } else if (msg.type === "incoming-download" && msg.payload?.url) {
            if (interceptionPausedRef.current) return;
            enqueueIncomingUrl({
              url: msg.payload.url,
              fileName: msg.payload.filename,
              referer: msg.payload.referer,
              mimeType: msg.payload.mimeType,
              totalBytes: msg.payload.fileSize,
              cookiesJson: msg.payload.cookies,
              headersJson: msg.payload.headers ? JSON.stringify(msg.payload.headers) : undefined,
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
          enqueueIncomingUrl({
            url: data.url,
            fileName: typeof data.filename === "string" ? data.filename : undefined,
            referer: typeof data.referer === "string" ? data.referer : undefined,
          });
        }
      });
    }

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (socket) socket.close();
      unsubElectron?.();
    };
  }, [enqueueIncomingUrl]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (stateFilter === "complete" && task.status !== "complete") return false;
      if (stateFilter === "incomplete" && task.status === "complete") return false;
      if (categoryFilter && task.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !task.fileName.toLowerCase().includes(q) &&
          !task.url.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, stateFilter, categoryFilter, searchQuery]);

  const inspectorTask = useMemo(
    () => tasks.find((t) => t._id === inspectorTaskId) || null,
    [tasks, inspectorTaskId]
  );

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
    await startOrResumeDownloadTask(
      task,
      () => settingsRef.current,
      () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
    );
  };

  const handleDeleteTask = async (task: DownloadTask) => {
    stopDownloadTask(task._id);
    await realmDb.remove("DownloadTask", task._id);
    if (selectedTaskId === task._id) setSelectedTaskId(null);
    if (inspectorTaskId === task._id) setInspectorTaskId(null);
  };

  const handleUpdateLiveParams = async (
    taskId: string,
    bandwidthKbps: number,
    connections: number
  ) => {
    const task = tasks.find((t) => t._id === taskId);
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

    const updatedSegments = rebalanceSegmentsForConnections(task, effectiveConns);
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
    const updatedTask: DownloadTask = {
      ...task,
      url: updates.url,
      fileName: updates.fileName,
      category: classifyFileCategory(updates.fileName),
      connections: updates.connections,
      bandwidthLimitKbps: updates.bandwidthLimitKbps,
      referer: updates.referer,
      status: task.status === "error_410" ? "paused" : task.status,
      errorMessage: undefined,
      segmentsJson: JSON.stringify(rebalanceSegmentsForConnections(task, updates.connections)),
    };
    await realmDb.upsert("DownloadTask", updatedTask);
    if (autoResume && updatedTask.status !== "complete") {
      await startOrResumeDownloadTask(
        updatedTask,
        () => settingsRef.current,
        () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
      );
    }
  };

  const handleApplySettings = async (updated: AppSettings) => {
    await realmDb.upsert("AppSettings", updated);
    setSettings(updated);
    showToast(
      updated.language === "ar"
        ? "تم حفظ الإعدادات في Realm DB"
        : "Settings saved to Realm DB"
    );
  };

  const handleSendSimulatedWsPayload = (payload: {
    url: string;
    filename: string;
    referer: string;
    mimeType: string;
    fileSize: number;
  }) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    } else {
      enqueueIncomingUrl({
        url: payload.url,
        fileName: payload.filename,
        referer: payload.referer,
        mimeType: payload.mimeType,
        totalBytes: payload.fileSize,
      });
    }
    setBrowsersOpen(false);
  };

  const handleCaptureSniffedMedia = (item: SniffedMediaItem, convertToMp4: boolean) => {
    enqueueIncomingUrl({
      url: item.url,
      fileName: item.title,
      totalBytes: item.sizeBytes,
      isHls: item.format === "ts" || item.format === "m3u8",
      convertToMp4,
      mimeType: item.format === "mp4" ? "video/mp4" : "video/mp2t",
    });
    setActiveView("downloads");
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

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] text-sm text-slate-500">
        Loading Realm DB...
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="fl-root mx-root min-h-screen flex">
        <MotrixNav
          locale={settings.language}
          theme={settings.theme}
          tasks={tasks}
          activeView={activeView}
          stateFilter={stateFilter}
          categoryFilter={categoryFilter}
          wsConnected={wsConnected}
          onChangeView={setActiveView}
          onChangeStateFilter={setStateFilter}
          onSelectCategory={setCategoryFilter}
          onOpenAddUrl={() => setAddUrlOpen(true)}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenBrowsers={() => setBrowsersOpen(true)}
          onOpenSettings={() => setOptionsOpen(true)}
          onToggleTheme={() => handleApplySettings({ ...settings, theme: settings.theme === "dark" ? "light" : "dark" })}
          onToggleLocale={() => handleApplySettings({ ...settings, language: settings.language === "ar" ? "en" : "ar" })}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          <MotrixBar
            locale={settings.language}
            activeView={activeView}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenAddUrl={() => setAddUrlOpen(true)}
            onPauseAll={() => tasks.filter((t) => t.status === "downloading").forEach(handlePauseTask)}
            onResumeAll={() => tasks.filter((t) => t.status === "paused" || t.status === "queued").forEach(handleResumeTask)}
          />

          <main className="flex-1 flex flex-col min-w-0 min-h-0">
            {activeView === "downloads" && (
              <MotrixTasks
                locale={settings.language}
                tasks={filteredTasks}
                allTasks={tasks}
                stateFilter={stateFilter}
                expandedId={inspectorTaskId}
                speedHistoryMap={speedHistoryMap}
                onChangeStateFilter={setStateFilter}
                onExpand={setInspectorTaskId}
                onOpenProperties={(task) => setPropertiesTaskId(task._id)}
                onPauseTask={handlePauseTask}
                onResumeTask={handleResumeTask}
                onDeleteTask={handleDeleteTask}
                onSaveFile={triggerDiskSave}
                onCopyUrl={async (url) => {
                  await navigator.clipboard.writeText(url);
                  showToast(settings.language === "ar" ? "تم نسخ الرابط" : "URL copied");
                }}
                onUpdateLiveParams={handleUpdateLiveParams}
                onOpenAddUrl={() => setAddUrlOpen(true)}
                onDropUrls={(urls) => urls.forEach((u) => enqueueIncomingUrl({ url: u }))}
              />
            )}

            {activeView === "sniffer" && (
              <MediaSnifferView
                locale={settings.language}
                autoConvertMp4={settings.autoConvertMp4}
                onToggleAutoConvertMp4={(next) =>
                  handleApplySettings({ ...settings, autoConvertMp4: next })
                }
                onCaptureMedia={handleCaptureSniffedMedia}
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
                settings={settings}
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
                onUpdateMinSize={(minKb) =>
                  handleApplySettings({ ...settings, minFileSizeKb: minKb })
                }
              />
            )}

            {activeView === "electron" && (
              <ElectronRealmView
                locale={settings.language}
                counts={realmCounts}
                onResetDemoData={async () => {
                  tasks.forEach((t) => stopDownloadTask(t._id));
                  await realmDb.resetDemoData();
                  showToast(
                    settings.language === "ar"
                      ? "تمت إعادة تهيئة قاعدة بيانات Realm DB"
                      : "Realm DB reset to starter records"
                  );
                }}
              />
            )}
          </main>
        </div>

        {/* Modals */}
        <AddUrlModal
          locale={settings.language}
          isOpen={addUrlOpen}
          settings={settings}
          onClose={() => setAddUrlOpen(false)}
          onCreateTask={(params) => enqueueIncomingUrl(params)}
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
        />

        <BrowsersModal
          locale={settings.language}
          isOpen={browsersOpen}
          onClose={() => setBrowsersOpen(false)}
          wsConnected={wsConnected}
          localPort10007Active={localPort10007Active}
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
          onSendSimulatedWsPayload={handleSendSimulatedWsPayload}
        />

        <CommandPaletteModal
          locale={settings.language}
          theme={settings.theme}
          isOpen={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onOpenAddUrl={() => setAddUrlOpen(true)}
          onOpenOptions={() => setOptionsOpen(true)}
          onOpenBrowsers={() => setBrowsersOpen(true)}
          onPauseAll={() => tasks.filter((t) => t.status === "downloading").forEach(handlePauseTask)}
          onResumeAll={() =>
            tasks.filter((t) => t.status === "paused" || t.status === "queued").forEach(handleResumeTask)
          }
          onToggleTheme={() =>
            handleApplySettings({
              ...settings,
              theme: settings.theme === "dark" ? "light" : "dark",
            })
          }
          onToggleLocale={() =>
            handleApplySettings({
              ...settings,
              language: settings.language === "ar" ? "en" : "ar",
            })
          }
          onChangeView={setActiveView}
          onQuickAddUrl={(url) => enqueueIncomingUrl({ url })}
        />

        {toast && (
          <div className="fixed bottom-5 end-5 z-50 px-4 py-2.5 rounded-lg fl-acrylic border border-[var(--fl-stroke)] bg-[var(--fl-card-hover)] text-[var(--fl-text)] text-[13px] font-medium shadow-xl">
            {toast}
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

```

