import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpCircle,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Database,
  Download,
  Globe,
  Layers,
  Minus,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  Power,
  Search,
  Settings,
  ShieldBan,
  Square,
  Sun,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { DownloadCategory, DownloadTask, Locale, StateFilter, WorkspaceView } from "../../types/app";
import { formatBytes, formatSpeed } from "../../utils/formatters";
import { BrandLockup, BrandMark } from "./BrandMark";
import { CAT_ICON, FL_TEXT } from "./FluentNav";
import { Spark, SparkSeries } from "./FluentTransfers";

const T = {
  ar: {
    tasks: "المهام",
    all: "كل المهام",
    incomplete: "قيد التنفيذ",
    complete: "المكتملة",
    cats: "التصنيفات",
    add: "إضافة رابط",
    resume: "استئناف الكل",
    pause: "إيقاف الكل",
    search: "بحث في التنزيلات…",
    dl: "سرعة التنزيل",
    toggleSidebar: "إظهار/إخفاء القائمة",
    networks: "دمج الشبكات (Multi-WAN)",
    checkUpdates: "التحقق من التحديثات",
    winMinimize: "تصغير النافذة",
    winMaximize: "تكبير النافذة",
    winRestore: "استعادة الحجم",
    winHide: "إخفاء في شريط المهام",
    winQuit: "إنهاء التطبيق",
    titles: {
      downloads: "المهام",
      scheduler: "المجدول الزمني",
      exclusions: "قواعد الاستبعاد",
      electron: "قاعدة البيانات ومحرك Tauri",
    },
  },
  en: {
    tasks: "Tasks",
    all: "All tasks",
    incomplete: "In progress",
    complete: "Completed",
    cats: "Categories",
    add: "Add URL",
    resume: "Resume all",
    pause: "Pause all",
    search: "Search downloads…",
    dl: "Download speed",
    toggleSidebar: "Toggle sidebar",
    networks: "Multi-Network Bonding",
    checkUpdates: "Check for Updates",
    winMinimize: "Minimize",
    winMaximize: "Maximize",
    winRestore: "Restore",
    winHide: "Hide to tray",
    winQuit: "Quit FluxGet",
    titles: {
      downloads: "Tasks",
      scheduler: "Scheduler",
      exclusions: "Exclusions",
      electron: "Database & Tauri Engine",
    },
  },
} as const;

type Ico = typeof Layers;

function RailBtn({
  icon: Icon,
  label,
  active,
  onClick,
  dot,
}: {
  icon: Ico;
  label: string;
  active?: boolean;
  onClick: () => void;
  dot?: string;
}) {
  return (
    <motion.button
      type="button"
      title={label}
      aria-label={label}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 500, damping: 32 }}
      onClick={onClick}
      className={`fl-focus relative w-9 h-9 rounded-xl grid place-items-center transition-colors cursor-pointer ${
        active ? "bg-white/15 text-white shadow-inner" : "text-white/65 hover:text-white hover:bg-white/10"
      }`}
    >
      {active && (
        <motion.span
          layoutId="rail-pill"
          transition={{ type: "spring", stiffness: 500, damping: 36 }}
          className="absolute start-0.5 w-[3px] h-4 rounded-full bg-[#9a9aff]"
        />
      )}
      <Icon size={17} />
      {dot && <span className={`absolute top-1.5 end-1.5 w-1.5 h-1.5 rounded-full ring-2 ring-[var(--mx-rail)] ${dot}`} />}
    </motion.button>
  );
}

function SubItem({
  icon: Icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: Ico;
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={`fl-focus relative w-full h-8 rounded-lg px-2.5 flex items-center gap-2 text-[12.5px] transition-colors cursor-pointer whitespace-nowrap ${
        active ? "text-[var(--fl-accent)] font-semibold" : "text-[var(--fl-text)]/85 hover:bg-[var(--fl-stroke)]"
      }`}
    >
      {active && (
        <motion.span
          layoutId="sub-active-bg"
          transition={{ type: "spring", stiffness: 460, damping: 36 }}
          className="absolute inset-0 rounded-lg bg-[var(--fl-accent-soft)] border border-[var(--fl-accent)]/20"
        />
      )}
      <Icon size={14.5} className="relative shrink-0" />
      <span className="relative flex-1 text-start truncate">{label}</span>
      <span className="relative text-[11px] opacity-70 tabular-nums">{count}</span>
    </button>
  );
}

interface NavProps {
  locale: Locale;
  theme: "light" | "dark";
  tasks: DownloadTask[];
  activeView: WorkspaceView;
  stateFilter: StateFilter;
  categoryFilter: DownloadCategory | null;
  wsConnected: boolean;
  developerMode?: boolean;
  multiWanCount?: number;
  ifaceSeries?: SparkSeries[];
  hasUpdateAvailable?: boolean;
  subNavOpen: boolean;
  onToggleSubNav: () => void;
  onChangeView: (v: WorkspaceView) => void;
  onChangeStateFilter: (f: StateFilter) => void;
  onSelectCategory: (c: DownloadCategory | null) => void;
  onOpenAddUrl: () => void;
  onOpenBrowsers: () => void;
  onOpenNetworks: () => void;
  onOpenSettings: () => void;
  onCheckUpdates?: () => void;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
}

export function MotrixNav(p: NavProps) {
  const t = T[p.locale];
  const ft = FL_TEXT[p.locale];
  const speed = p.tasks.reduce((s, x) => s + (x.status === "downloading" ? x.speedBps : 0), 0);
  const activeCount = p.tasks.filter((x) => x.status === "downloading").length;
  const ref = useRef(speed);
  ref.current = speed;
  const [hist, setHist] = useState<number[]>(() => Array(30).fill(0));
  useEffect(() => {
    const id = setInterval(() => {
      setHist((h) => {
        if (ref.current === 0 && h.every((v) => v === 0)) return h;
        return [...h.slice(1), ref.current];
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const cats = (Object.keys(CAT_ICON) as DownloadCategory[]).filter((c) => p.tasks.some((x) => x.category === c));
  const go = (f: StateFilter, c: DownloadCategory | null) => {
    p.onChangeView("downloads");
    p.onChangeStateFilter(f);
    p.onSelectCategory(c);
  };

  const views: [WorkspaceView, Ico, string][] = [
    ["downloads", Download, t.tasks],
    ["scheduler", CalendarClock, t.titles.scheduler],
    ["exclusions", ShieldBan, t.titles.exclusions],
    ...(p.developerMode ? ([["electron", Database, t.titles.electron]] as [WorkspaceView, Ico, string][]) : []),
  ];

  const showSubNav = p.activeView === "downloads" && p.subNavOpen;

  return (
    <>
      <aside
        data-tauri-drag-region
        className="w-[54px] shrink-0 h-full z-30 flex flex-col items-center gap-1 py-3 bg-[var(--mx-rail)] border-e border-black/15 dark:border-white/10 select-none"
      >
        <motion.button
          type="button"
          title="FluxGet"
          aria-label="FluxGet"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => p.onChangeView("downloads")}
          className="mb-2 rounded-xl cursor-pointer shadow-lg shadow-indigo-950/40 fl-focus"
        >
          <BrandMark size={32} />
        </motion.button>

        <motion.button
          type="button"
          title={t.add}
          aria-label={t.add}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          onClick={p.onOpenAddUrl}
          className="fl-focus w-9 h-9 rounded-xl grid place-items-center bg-[#5b5bd6] hover:bg-[#6a6ae6] text-white shadow-md shadow-indigo-950/40 transition-colors cursor-pointer"
        >
          <Plus size={17} />
        </motion.button>

        <div className="w-5 h-px bg-white/15 my-1" />

        {views.map(([v, I, label]) => (
          <RailBtn key={v} icon={I} label={label} active={p.activeView === v} onClick={() => p.onChangeView(v)} />
        ))}

        <div className="flex-1 w-full" data-tauri-drag-region />

        <RailBtn
          icon={Network}
          label={t.networks}
          onClick={p.onOpenNetworks}
          dot={
            (p.multiWanCount || 0) >= 2
              ? "bg-emerald-400"
              : (p.multiWanCount || 0) === 1
              ? "bg-indigo-400"
              : undefined
          }
        />
        <RailBtn
          icon={p.wsConnected ? Wifi : WifiOff}
          label={ft.browsers}
          onClick={p.onOpenBrowsers}
          dot={p.wsConnected ? "bg-emerald-400" : "bg-amber-400"}
        />
        <RailBtn icon={Globe} label={p.locale === "ar" ? "English" : "العربية"} onClick={p.onToggleLocale} />
        <RailBtn
          icon={p.theme === "dark" ? Sun : Moon}
          label={p.theme === "dark" ? (p.locale === "ar" ? "الوضع الفاتح" : "Light") : p.locale === "ar" ? "الوضع الداكن" : "Dark"}
          onClick={p.onToggleTheme}
        />
        {p.onCheckUpdates && (
          <RailBtn
            icon={ArrowUpCircle}
            label={t.checkUpdates}
            onClick={p.onCheckUpdates}
            dot={p.hasUpdateAvailable ? "bg-emerald-400" : undefined}
          />
        )}
        <RailBtn icon={Settings} label={ft.settings} onClick={p.onOpenSettings} />
      </aside>

      <AnimatePresence initial={false}>
        {showSubNav && (
          <motion.nav
            key="sub"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 172, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
            className="hidden md:block shrink-0 h-full overflow-hidden mx-nav-surface fl-acrylic border-e border-[var(--fl-stroke)]"
          >
            <div className="w-[172px] h-full flex flex-col gap-0.5 p-2.5">
              <div
                data-tauri-drag-region
                className="flex items-center justify-between px-1.5 pt-0.5 pb-2.5 select-none"
              >
                <div data-tauri-drag-region className="pointer-events-none px-1">
                  <BrandLockup compact showIcon={false} />
                </div>
                <button
                  type="button"
                  onClick={p.onToggleSubNav}
                  title={t.toggleSidebar}
                  aria-label={t.toggleSidebar}
                  className="fl-focus w-6 h-6 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer"
                >
                  <PanelLeftClose size={14} className="rtl:rotate-180" />
                </button>
              </div>

              <SubItem
                icon={Layers}
                label={t.all}
                count={p.tasks.length}
                active={p.stateFilter === "all" && !p.categoryFilter}
                onClick={() => go("all", null)}
              />
              <SubItem
                icon={Clock}
                label={t.incomplete}
                count={p.tasks.filter((x) => x.status !== "complete").length}
                active={p.stateFilter === "incomplete" && !p.categoryFilter}
                onClick={() => go("incomplete", null)}
              />
              <SubItem
                icon={Check}
                label={t.complete}
                count={p.tasks.filter((x) => x.status === "complete").length}
                active={p.stateFilter === "complete" && !p.categoryFilter}
                onClick={() => go("complete", null)}
              />

              {cats.length > 0 && (
                <div className="px-3 pt-4 pb-1 text-[11px] font-medium text-[var(--fl-sub)]">{t.cats}</div>
              )}
              {cats.map((c) => (
                <SubItem
                  key={c}
                  icon={CAT_ICON[c]}
                  label={ft[c]}
                  count={p.tasks.filter((x) => x.category === c).length}
                  active={p.categoryFilter === c}
                  onClick={() => go("all", c)}
                />
              ))}

              <div className="flex-1" />

              <div className="rounded-xl p-2.5 bg-[var(--fl-card)] fl-acrylic border border-[var(--fl-stroke)] space-y-1.5 shadow-xs">
                <div className="flex items-center justify-between gap-1 text-[10.5px] text-[var(--fl-sub)]">
                  <span className="truncate">{t.dl}</span>
                  <span className="tabular-nums font-medium shrink-0">
                    {activeCount} {p.locale === "ar" ? "نشط" : "active"}
                  </span>
                </div>
                <div className="text-sm font-semibold tabular-nums text-[var(--fl-text)]" dir="ltr">
                  {formatSpeed(speed)}
                </div>
                <Spark data={hist} color="var(--fl-accent)" series={p.ifaceSeries} compact />
                {p.ifaceSeries && p.ifaceSeries.length > 0 && (
                  <div className="pt-1 border-t border-[var(--fl-stroke)] space-y-1">
                    {p.ifaceSeries.slice(0, 3).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-1 text-[10px] tabular-nums"
                        title={`${s.name}: ${formatSpeed(s.speedBps ?? 0)} · ${formatBytes(s.downloadedBytes ?? 0)}`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="truncate text-[var(--fl-text)]" dir="auto">
                            {s.name}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[var(--fl-sub)] shrink-0" dir="ltr">
                          {formatSpeed(s.speedBps ?? 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}

interface BarProps {
  locale: Locale;
  activeView: WorkspaceView;
  subNavOpen: boolean;
  onToggleSubNav: () => void;
  searchQuery: string;
  onSearchChange: (v: string) => void;
  onOpenAddUrl: () => void;
  onPauseAll: () => void;
  onResumeAll: () => void;
  isMaximized: boolean;
  onMinimizeWindow: () => void;
  onToggleMaximizeWindow: () => void;
  onHideWindow: () => void;
  onQuitApp: () => void;
}

export function MotrixBar(p: BarProps) {
  const t = T[p.locale];
  const Ib = ({
    icon: I,
    label,
    onClick,
    primary,
  }: {
    icon: Ico;
    label: string;
    onClick: () => void;
    primary?: boolean;
  }) => (
    <motion.button
      type="button"
      title={label}
      aria-label={label}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 500, damping: 32 }}
      onClick={onClick}
      className={`fl-focus h-8 rounded-full flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
        primary
          ? "px-3.5 bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[12.5px] font-medium shadow-sm"
          : "w-8 hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)]"
      }`}
    >
      <I size={15} />
      {primary && <span className="hidden sm:inline">{label}</span>}
    </motion.button>
  );

  const showBrandInBar = p.activeView !== "downloads" || !p.subNavOpen;

  const handleHeaderMouseDown = (e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, input, a, select, label")) return;
    window.electronRealm?.startDragging?.().catch(() => {});
  };

  const handleHeaderDoubleClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, input, a, select, label")) return;
    p.onToggleMaximizeWindow();
  };

  return (
    <header
      data-tauri-drag-region
      onMouseDown={handleHeaderMouseDown}
      onDoubleClick={handleHeaderDoubleClick}
      className="sticky top-0 z-20 flex items-center gap-2 px-3.5 h-12 bg-[var(--fl-bg)] fl-acrylic border-b border-[var(--fl-stroke)] select-none shrink-0"
    >
      {p.activeView === "downloads" && !p.subNavOpen && (
        <button
          type="button"
          onClick={p.onToggleSubNav}
          title={t.toggleSidebar}
          aria-label={t.toggleSidebar}
          className="hidden md:grid fl-focus w-8 h-8 rounded-lg place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer shrink-0"
        >
          <PanelLeftOpen size={16} className="rtl:rotate-180" />
        </button>
      )}

      {showBrandInBar && (
        <div data-tauri-drag-region className="flex items-center gap-2.5 shrink-0 pointer-events-none">
          <BrandLockup compact showIcon={false} />
          <span className="h-4 w-px bg-[var(--fl-stroke)]" aria-hidden="true" />
        </div>
      )}

      <h1
        data-tauri-drag-region
        className="text-[14.5px] font-semibold text-[var(--fl-text)] me-auto truncate cursor-default"
      >
        {t.titles[p.activeView as keyof typeof t.titles] ?? t.tasks}
      </h1>

      {p.activeView === "downloads" && (
        <label className="relative hidden sm:block w-44 lg:w-52 focus-within:w-60 transition-[width] duration-200">
          <Search size={13.5} className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--fl-sub)] pointer-events-none" />
          <input
            value={p.searchQuery}
            onChange={(e) => p.onSearchChange(e.target.value)}
            placeholder={t.search}
            className="fl-focus w-full h-8 ps-8 pe-3 text-[12px] rounded-full bg-[var(--fl-card)] border border-[var(--fl-stroke)] focus:border-[var(--fl-accent)] focus:bg-[var(--fl-input)] text-[var(--fl-text)] placeholder:text-[var(--fl-sub)] outline-none transition-colors"
          />
        </label>
      )}

      <Ib icon={Play} label={t.resume} onClick={p.onResumeAll} />
      <Ib icon={Pause} label={t.pause} onClick={p.onPauseAll} />
      <Ib icon={Plus} label={t.add} onClick={p.onOpenAddUrl} primary />

      {/* Integrated Frameless Window Controls + Quit */}
      <div className="flex items-center gap-0.5 ps-2 ms-0.5 border-s border-[var(--fl-stroke)] shrink-0">
        <button
          type="button"
          onClick={p.onQuitApp}
          title={t.winQuit}
          aria-label={t.winQuit}
          className="fl-focus h-7 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fl-sub)] hover:text-rose-500 hover:bg-rose-500/12 transition-colors cursor-pointer"
        >
          <Power size={13.5} />
          <span className="hidden xl:inline">{p.locale === "ar" ? "خروج" : "Quit"}</span>
        </button>

        <button
          type="button"
          onClick={p.onMinimizeWindow}
          title={t.winMinimize}
          aria-label={t.winMinimize}
          className="fl-focus w-7 h-7 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer"
        >
          <Minus size={14} />
        </button>

        <button
          type="button"
          onClick={p.onToggleMaximizeWindow}
          title={p.isMaximized ? t.winRestore : t.winMaximize}
          aria-label={p.isMaximized ? t.winRestore : t.winMaximize}
          className="fl-focus w-7 h-7 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer"
        >
          {p.isMaximized ? <Copy size={12.5} /> : <Square size={12.5} />}
        </button>

        <button
          type="button"
          onClick={p.onHideWindow}
          title={t.winHide}
          aria-label={t.winHide}
          className="fl-focus w-7 h-7 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </header>
  );
}
