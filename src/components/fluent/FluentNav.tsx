import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AppWindow, Archive, CalendarClock, ChevronDown, Database, Download, File, FileText,
  Film, Globe, Menu, Moon, Music, Pause, Play, Plus, Search, Settings, ShieldBan, Sun, Wifi, WifiOff,
} from "lucide-react";
import { DownloadCategory, DownloadTask, Locale, WorkspaceView } from "../../types/app";

export const FL_TEXT = {
  ar: { downloads: "التنزيلات", scheduler: "المجدول", exclusions: "الاستبعادات",
    electron: "قاعدة البيانات", all: "الكل", settings: "الإعدادات", browsers: "المتصفحات", search: "بحث في التنزيلات…",
    add: "إضافة رابط", pauseAll: "إيقاف الكل", resumeAll: "استئناف الكل", connected: "الجسر متصل", offline: "الجسر غير متصل",
    Videos: "فيديو", Audio: "صوت", Compressed: "مضغوطات", Documents: "مستندات", Programs: "برامج", Other: "أخرى" },
  en: { downloads: "Downloads", scheduler: "Scheduler", exclusions: "Exclusions",
    electron: "Database", all: "All", settings: "Settings", browsers: "Browsers", search: "Search downloads…",
    add: "Add URL", pauseAll: "Pause all", resumeAll: "Resume all", connected: "Bridge connected", offline: "Bridge offline",
    Videos: "Videos", Audio: "Audio", Compressed: "Compressed", Documents: "Documents", Programs: "Programs", Other: "Other" },
} as const;

export const CAT_ICON: Record<DownloadCategory, typeof File> = {
  Videos: Film, Audio: Music, Compressed: Archive, Documents: FileText, Programs: AppWindow, Other: File,
};

interface NavProps {
  locale: Locale; theme: "light" | "dark"; tasks: DownloadTask[]; activeView: WorkspaceView;
  categoryFilter: DownloadCategory | null; wsConnected: boolean; developerMode?: boolean;
  onChangeView: (v: WorkspaceView) => void; onSelectCategory: (c: DownloadCategory | null) => void;
  onOpenBrowsers: () => void; onOpenSettings: () => void;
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
    <motion.aside initial={false} animate={{ width: open ? 216 : 52 }} transition={{ type: "spring", stiffness: 420, damping: 38 }}
      className="fl-acrylic shrink-0 h-screen sticky top-0 flex flex-col gap-0.5 p-1.5 bg-[var(--fl-nav)] border-e border-[var(--fl-stroke)] overflow-hidden">
      <button onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}
        className="fl-focus h-9 w-9 rounded-md grid place-items-center hover:bg-[var(--fl-stroke)] mb-1"><Menu size={17} /></button>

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

      <Item icon={CalendarClock} label={t.scheduler} active={p.activeView === "scheduler"} onClick={() => p.onChangeView("scheduler")} />
      <Item icon={ShieldBan} label={t.exclusions} active={p.activeView === "exclusions"} onClick={() => p.onChangeView("exclusions")} />
      {p.developerMode && (
        <Item icon={Database} label={t.electron} active={p.activeView === "electron"} onClick={() => p.onChangeView("electron")} />
      )}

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
