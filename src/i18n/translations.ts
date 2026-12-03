import { DownloadCategory, Locale } from "../types/app";

export const CATEGORY_LABELS: Record<DownloadCategory, { ar: string; en: string }> = {
  Videos: { ar: "الفيديوهات", en: "Videos" },
  Audio: { ar: "الصوتيات", en: "Audio" },
  Compressed: { ar: "الأرشيفات المضغوطة", en: "Compressed" },
  Documents: { ar: "المستندات", en: "Documents" },
  Programs: { ar: "التطبيقات", en: "Programs" },
  Other: { ar: "المتفرقات", en: "Other" },
};

export const UI_COPY: Record<
  Locale,
  {
    appName: string;
    addUrl: string;
    options: string;
    pause: string;
    resume: string;
    delete: string;
    browsers: string;
    allDownloads: string;
    complete: string;
    incomplete: string;
    toolsNav: string;
    downloadsNav: string;
    schedulerNav: string;
    exclusionsNav: string;
    electronNav: string;
    searchPlaceholder: string;
    dropHint: string;
    colName: string;
    colSize: string;
    colStatus: string;
    colSpeed: string;
    colTimeLeft: string;
    colLastTry: string;
    emptyTitle: string;
    emptySubtitle: string;
    statusDownloading: string;
    statusPaused: string;
    statusComplete: string;
    statusError410: string;
    statusQueued: string;
    statusMerging: string;
    properties: string;
    inspectStatus: string;
    saveToDisk: string;
    copyUrl: string;
    expiredLinkHint: string;
    replaceUrl: string;
    apply: string;
    ok: string;
    cancel: string;
    close: string;
    generalTab: string;
    proxyTab: string;
    exclusionsTab: string;
    maxConnections: string;
    downloadDir: string;
    tempDir: string;
    limitBandwidth: string;
    unlimitedHint: string;
    ntlmWarning: string;
    wsConnected: string;
    wsLocalReady: string;
    realmEngineLabel: string;
  }
> = {
  ar: {
    appName: "FluxGet",
    addUrl: "إضافة رابط",
    options: "الإعدادات",
    pause: "إيقاف مؤقت",
    resume: "استئناف",
    delete: "حذف",
    browsers: "المتصفحات",
    allDownloads: "كل التنزيلات",
    complete: "المكتملة",
    incomplete: "غير المكتملة",
    toolsNav: "الأدوات المتقدمة",
    downloadsNav: "إدارة التنزيلات",
    schedulerNav: "المجدول الزمني",
    exclusionsNav: "قواعد الاستبعاد",
    electronNav: "Realm DB و Electron",
    searchPlaceholder: "ابحث بالاسم أو الرابط...",
    dropHint: "أسقط أي رابط أو ملف هنا لبدء التنزيل بالتجزئة الديناميكية",
    colName: "الاسم",
    colSize: "الحجم",
    colStatus: "الحالة",
    colSpeed: "السرعة",
    colTimeLeft: "الوقت المتبقي",
    colLastTry: "آخر محاولة",
    emptyTitle: "لا توجد تنزيلات في هذا القسم",
    emptySubtitle: "أضف رابطاً جديداً أو أسقط ملفاً للبدء.",
    statusDownloading: "جاري التنزيل",
    statusPaused: "متوقف مؤقتاً",
    statusComplete: "مكتمل",
    statusError410: "انتهت صلاحية الرابط (410)",
    statusQueued: "في الانتظار",
    statusMerging: "دمج مقاطع .ts",
    properties: "الخصائص واستبدال الرابط",
    inspectStatus: "نافذة حالة التنزيل",
    saveToDisk: "حفظ الملف",
    copyUrl: "نسخ الرابط",
    expiredLinkHint: "عند انتهاء صلاحية الرابط (HTTP 410 Gone)، استبدله بالرابط الجديد دون فقدان الأجزاء المحفوظة.",
    replaceUrl: "الرابط المحدّث",
    apply: "تطبيق",
    ok: "موافق",
    cancel: "إلغاء",
    close: "إغلاق",
    generalTab: "عام",
    proxyTab: "الوكيل والمصادقة",
    exclusionsTab: "الاستبعاد والحجم",
    maxConnections: "أقصى عدد اتصالات (1–32)",
    downloadDir: "مجلد التنزيلات",
    tempDir: "مجلد التخزين المؤقت",
    limitBandwidth: "تقييد السرعة (KB/s)",
    unlimitedHint: "0 = غير محدود",
    ntlmWarning: "تم تفعيل مصادقة NTLM: خُفّضت الخيوط تلقائياً إلى 12 لتفادي اختناق المصافحة.",
    wsConnected: "جسر WebSocket نشط",
    wsLocalReady: "127.0.0.1:10007",
    realmEngineLabel: "Realm DB محلي",
  },
  en: {
    appName: "FluxGet",
    addUrl: "Add URL",
    options: "Options",
    pause: "Pause",
    resume: "Resume",
    delete: "Delete",
    browsers: "Browsers",
    allDownloads: "All Downloads",
    complete: "Complete",
    incomplete: "Incomplete",
    toolsNav: "Advanced Tools",
    downloadsNav: "Downloads",
    schedulerNav: "Scheduler",
    exclusionsNav: "Exclusion Rules",
    electronNav: "Realm DB & Electron",
    searchPlaceholder: "Filter by file name or URL...",
    dropHint: "Drop any URL or file here to queue with Dynamic Segmentation",
    colName: "Name",
    colSize: "Size",
    colStatus: "Status",
    colSpeed: "Speed",
    colTimeLeft: "Time left",
    colLastTry: "Last try",
    emptyTitle: "No downloads in this view",
    emptySubtitle: "Add a URL or drop a link to begin.",
    statusDownloading: "Downloading",
    statusPaused: "Paused",
    statusComplete: "Complete",
    statusError410: "Link Expired (410)",
    statusQueued: "Queued",
    statusMerging: "Merging .ts",
    properties: "Properties & Replace URL",
    inspectStatus: "Download Status Window",
    saveToDisk: "Save File",
    copyUrl: "Copy URL",
    expiredLinkHint: "When a link expires (HTTP 410 Gone), replace it with a fresh URL to resume without losing saved segments.",
    replaceUrl: "Updated URL",
    apply: "Apply",
    ok: "OK",
    cancel: "Cancel",
    close: "Close",
    generalTab: "General",
    proxyTab: "Proxy & Auth",
    exclusionsTab: "Exclusions & Size",
    maxConnections: "Max Connections per Download (1–32)",
    downloadDir: "Download Directory",
    tempDir: "Temporary Directory",
    limitBandwidth: "Limit Bandwidth (KB/s)",
    unlimitedHint: "0 = unlimited",
    ntlmWarning: "NTLM Auth active: threads automatically capped to 12 to prevent handshake bottleneck.",
    wsConnected: "WebSocket Bridge Ready",
    wsLocalReady: "127.0.0.1:10007",
    realmEngineLabel: "Local Realm DB",
  },
};
