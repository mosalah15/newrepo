import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileOutput,
  Filter,
  FolderSearch,
  Inbox,
  Layers,
  Link2,
  Pause,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { CATEGORY_LABELS } from "../../i18n/translations";
import { DownloadCategory, DownloadTask, StateFilter } from "../../types/app";
import { formatBytes, formatEta, formatSpeed } from "../../utils/formatters";
import { CAT_ICON } from "./FluentNav";
import { Expanded, L, ST_COLOR, type Props } from "./FluentTransfers";

type SortMode = "newest" | "progress" | "speed" | "name";

const EXTRA_COPY = {
  ar: {
    compact: "عرض مبسط",
    detailed: "عرض مفصل",
    clearDone: "مسح المكتمل",
    sortNewest: "الأحدث",
    sortProgress: "التقدم",
    sortSpeed: "السرعة",
    sortName: "الاسم",
    all: "الكل",
    incomplete: "قيد التنفيذ",
    complete: "المكتملة",
    filterByType: "تصفية حسب النوع",
    allTypes: "كل الأنواع",
  },
  en: {
    compact: "Compact",
    detailed: "Detailed",
    clearDone: "Clear done",
    sortNewest: "Newest",
    sortProgress: "Progress",
    sortSpeed: "Speed",
    sortName: "Name",
    all: "All",
    incomplete: "Active",
    complete: "Done",
    filterByType: "Filter by type",
    allTypes: "All types",
  },
} as const;

const ALL_CATEGORIES: DownloadCategory[] = [
  "Videos",
  "Programs",
  "Compressed",
  "Documents",
  "Audio",
  "Other",
];

export function MotrixTasks(p: Props) {
  const l = L[p.locale];
  const ex = EXTRA_COPY[p.locale];
  const [dragging, setDragging] = useState(false);
  const [showSummaryAll, setShowSummaryAll] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterMenuOpen]);

  const sortedTasks = useMemo(() => {
    const arr = [...p.tasks];
    if (sortMode === "name") {
      arr.sort((a, b) => a.fileName.localeCompare(b.fileName));
    } else if (sortMode === "progress") {
      arr.sort((a, b) => {
        const pa = a.totalBytes > 0 ? a.downloadedBytes / a.totalBytes : 0;
        const pb = b.totalBytes > 0 ? b.downloadedBytes / b.totalBytes : 0;
        return pb - pa;
      });
    } else if (sortMode === "speed") {
      arr.sort((a, b) => b.speedBps - a.speedBps);
    } else {
      arr.sort((a, b) => b.createdAt - a.createdAt);
    }
    return arr;
  }, [p.tasks, sortMode]);

  const completedCount = p.allTasks.filter((t) => t.status === "complete").length;
  const tabs: StateFilter[] = ["all", "incomplete", "complete"];

  const cycleSort = () => {
    const order: SortMode[] = ["newest", "progress", "speed", "name"];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
  };

  const sortLabel =
    sortMode === "newest"
      ? ex.sortNewest
      : sortMode === "progress"
      ? ex.sortProgress
      : sortMode === "speed"
      ? ex.sortSpeed
      : ex.sortName;

  return (
    <div
      className="relative flex-1 px-4 py-3 overflow-y-auto"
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
          .filter((u) => /^(https?:\/\/|magnet:\?)/i.test(u));
        if (urls.length) p.onDropUrls(urls);
      }}
    >
      {/* Sleek Task Toolbar: Filter Segmented Tabs + Sort + Compact/Detailed Toggle + Clear Done */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-3 border-b border-[var(--fl-stroke)]">
        <div role="tablist" className="inline-flex p-0.5 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
          {tabs.map((tab) => {
            const active = p.stateFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => p.onChangeStateFilter(tab)}
                className={`fl-focus relative h-7 px-3 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active ? "text-[var(--fl-text)] font-semibold" : "text-[var(--fl-sub)] hover:text-[var(--fl-text)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mx-tab-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-[var(--fl-bg)] shadow-xs"
                  />
                )}
                <span className="relative">{ex[tab]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {/* Icon-based Category Filter Dropdown */}
          {p.onSelectCategory && (
            <div ref={filterWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setFilterMenuOpen((o) => !o)}
                title={
                  p.categoryFilter
                    ? `${ex.filterByType}: ${CATEGORY_LABELS[p.categoryFilter][p.locale]}`
                    : ex.filterByType
                }
                aria-label={ex.filterByType}
                aria-expanded={filterMenuOpen}
                className={`fl-focus relative h-8 w-8 rounded-lg grid place-items-center border transition-colors cursor-pointer ${
                  p.categoryFilter
                    ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] border-[var(--fl-accent)]/35"
                    : "bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] border-[var(--fl-stroke)]"
                }`}
              >
                {p.categoryFilter ? (
                  (() => {
                    const ActiveCatIcon = CAT_ICON[p.categoryFilter];
                    return <ActiveCatIcon size={14} />;
                  })()
                ) : (
                  <Filter size={14} />
                )}
                {p.categoryFilter && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 end-1 w-1.5 h-1.5 rounded-full bg-[var(--fl-accent)]"
                  />
                )}
              </button>

              <AnimatePresence>
                {filterMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute end-0 mt-1.5 z-30 w-52 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic shadow-xl py-1.5 text-xs"
                  >
                    <div className="px-3 py-1 text-[11px] font-medium text-[var(--fl-sub)] border-b border-[var(--fl-stroke)] mb-1">
                      {ex.filterByType}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        p.onSelectCategory?.(null);
                        setFilterMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-start hover:bg-[var(--fl-card-hover)] transition-colors cursor-pointer ${
                        !p.categoryFilter ? "text-[var(--fl-accent)] font-semibold" : "text-[var(--fl-text)]"
                      }`}
                    >
                      <Layers size={14} className="shrink-0" />
                      <span className="flex-1 truncate">{ex.allTypes}</span>
                      <span className="text-[11px] text-[var(--fl-sub)] tabular-nums">{p.allTasks.length}</span>
                      {!p.categoryFilter && <Check size={13} className="shrink-0" />}
                    </button>
                    {ALL_CATEGORIES.map((cat) => {
                      const CatIcon = CAT_ICON[cat];
                      const active = p.categoryFilter === cat;
                      const count = p.allTasks.filter((t) => t.category === cat).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            p.onSelectCategory?.(active ? null : cat);
                            setFilterMenuOpen(false);
                          }}
                          className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-start hover:bg-[var(--fl-card-hover)] transition-colors cursor-pointer ${
                            active ? "text-[var(--fl-accent)] font-semibold" : "text-[var(--fl-text)]"
                          }`}
                        >
                          <CatIcon size={14} className="shrink-0" />
                          <span className="flex-1 truncate">{CATEGORY_LABELS[cat][p.locale]}</span>
                          <span className="text-[11px] text-[var(--fl-sub)] tabular-nums">{count}</span>
                          {active && <Check size={13} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <button
            type="button"
            onClick={cycleSort}
            className="fl-focus h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[var(--fl-sub)] hover:text-[var(--fl-text)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowDownUp size={13} />
            <span>{sortLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSummaryAll((v) => !v)}
            className={`fl-focus h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs border transition-colors cursor-pointer whitespace-nowrap ${
              showSummaryAll
                ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] border-[var(--fl-accent)]/30 font-medium"
                : "bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] border-[var(--fl-stroke)]"
            }`}
          >
            {showSummaryAll ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{showSummaryAll ? ex.detailed : ex.compact}</span>
          </button>

          {completedCount > 0 && p.onClearCompleted && (
            <button
              type="button"
              onClick={p.onClearCompleted}
              className="fl-focus h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[var(--fl-sub)] hover:text-rose-500 bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 size={13} />
              <span>{ex.clearDone}</span>
            </button>
          )}
        </div>
      </div>

      {sortedTasks.length === 0 && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={p.onOpenAddUrl}
          className="mx-auto mt-20 flex flex-col items-center gap-3 text-sm text-[var(--fl-sub)] hover:text-[var(--fl-accent)] transition cursor-pointer"
        >
          <Inbox size={52} strokeWidth={1.25} />
          <span>{l.empty}</span>
        </motion.button>
      )}

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {sortedTasks.map((task: DownloadTask) => {
            const open = p.expandedId === task._id;
            const pct = task.totalBytes > 0 ? Math.min(100, (task.downloadedBytes / task.totalBytes) * 100) : 0;
            const Icon = CAT_ICON[task.category];
            const color = ST_COLOR[task.status];
            const running = task.status === "downloading";

            return (
              <motion.li
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                key={task._id}
                className={`rounded-xl border transition-colors ${
                  open
                    ? "bg-[var(--fl-card-hover)] border-[var(--fl-accent)]/35 shadow-sm"
                    : "bg-[var(--fl-card)]/70 hover:bg-[var(--fl-card)] border-[var(--fl-stroke)]"
                }`}
              >
                {/* Clean Minimal Row: File Icon + Name + Progress Bar + Play/Pause + Percentage + Expand Arrow */}
                <div className="flex items-center gap-3 px-3.5 py-2.5">
                  <div
                    className="w-9 h-9 rounded-lg grid place-items-center shrink-0"
                    style={{ background: `${color}18`, color }}
                  >
                    <Icon size={17.5} />
                  </div>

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
                    className="fl-focus flex-1 min-w-0 cursor-pointer rounded-md py-0.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-medium truncate text-[var(--fl-text)]" dir="auto">
                        {task.fileName}
                      </span>
                    </div>

                    <div className="mt-2 relative h-[3.5px] rounded-full bg-[var(--fl-stroke)] overflow-hidden">
                      <motion.div
                        className="h-full rounded-full relative overflow-hidden"
                        style={{ background: color }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.38, ease: "easeOut" }}
                      >
                        {running && (
                          <span
                            aria-hidden="true"
                            className="mx-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                          />
                        )}
                      </motion.div>
                    </div>

                    {/* Optional inline summary ONLY when user explicitly toggles Detailed Mode, or error */}
                    {task.errorMessage && !open && (
                      <div className="mt-1 text-[11px] text-rose-500 truncate" dir="auto">
                        {task.errorMessage}
                      </div>
                    )}
                    <AnimatePresence initial={false}>
                      {showSummaryAll && !open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.16 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--fl-sub)] tabular-nums">
                            <span style={{ color }}>{l.st[task.status]}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}
                            </span>
                            {running && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatSpeed(task.speedBps)}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {l.eta} {formatEta(task.etaSeconds)}
                                </span>
                              </>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Uniform 3-button action bar:
                      - Complete: Open File + Show in Folder + Delete
                      - Incomplete: Pause/Resume + Show in Folder + Delete */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {task.status === "complete" ? (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.9 }}
                        title={l.openFile}
                        aria-label={l.openFile}
                        onClick={(e) => {
                          e.stopPropagation();
                          p.onSaveFile(task);
                        }}
                        className="fl-focus w-8 h-8 rounded-full grid place-items-center bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-text)] hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)] transition-colors cursor-pointer shrink-0"
                      >
                        <FileOutput size={14.5} />
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.9 }}
                        title={running ? l.pause : l.resume}
                        aria-label={running ? l.pause : l.resume}
                        onClick={(e) => {
                          e.stopPropagation();
                          running ? p.onPauseTask(task) : p.onResumeTask(task);
                        }}
                        className={`fl-focus w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer shrink-0 ${
                          running
                            ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] hover:bg-[var(--fl-accent)] hover:text-white"
                            : "bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-text)] hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)]"
                        }`}
                      >
                        {running ? <Pause size={14} /> : <Play size={14} className="ms-0.5" />}
                      </motion.button>
                    )}

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.9 }}
                      title={l.showInFolder}
                      aria-label={l.showInFolder}
                      onClick={(e) => {
                        e.stopPropagation();
                        p.onOpenFolder?.(task);
                      }}
                      className="fl-focus w-8 h-8 rounded-full grid place-items-center bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-text)] hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)] transition-colors cursor-pointer shrink-0"
                    >
                      <FolderSearch size={14.5} />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.9 }}
                      title={l.del}
                      aria-label={l.del}
                      onClick={(e) => {
                        e.stopPropagation();
                        p.onDeleteTask(task);
                      }}
                      className="fl-focus w-8 h-8 rounded-full grid place-items-center bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-sub)] hover:border-rose-500/60 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={14.5} />
                    </motion.button>
                  </div>

                  {/* Percentage */}
                  <span className="w-10 text-end text-xs font-semibold tabular-nums shrink-0" style={{ color }}>
                    {pct.toFixed(0)}%
                  </span>

                  {/* Show More / Hide Details Arrow Button */}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.9 }}
                    aria-expanded={open}
                    aria-label={open ? l.showLess : l.showMore}
                    title={open ? l.showLess : l.showMore}
                    onClick={(e) => {
                      e.stopPropagation();
                      p.onExpand(open ? null : task._id);
                    }}
                    className={`fl-focus w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer shrink-0 ${
                      open
                        ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)]"
                        : "hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)]"
                    }`}
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    />
                  </motion.button>
                </div>

                {/* Expandable Details Drawer */}
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 36 }}
                      className="overflow-hidden border-t border-[var(--fl-stroke)]"
                    >
                      <Expanded task={task} p={p} l={l} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-3 rounded-2xl border-2 border-dashed border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] grid place-items-center pointer-events-none"
          >
            <div className="flex items-center gap-2 text-[var(--fl-accent)] font-medium">
              <Link2 size={18} />
              <span>{l.drop}</span>
              <Sparkles size={15} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
