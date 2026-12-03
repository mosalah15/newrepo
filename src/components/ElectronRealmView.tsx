import React, { useEffect, useState } from "react";
import { Check, Copy, Database, Download, RotateCcw, Terminal } from "lucide-react";
import { REALM_SCHEMAS, realmDb } from "../db/realmDatabase";
import { Locale } from "../types/app";
import { InfoHint } from "./InfoHint";

interface ElectronRealmViewProps {
  locale: Locale;
  counts: Record<string, number>;
  onResetDatabase: () => void;
}

export const ElectronRealmView: React.FC<ElectronRealmViewProps> = ({
  locale,
  counts,
  onResetDatabase,
}) => {
  const [kitFiles, setKitFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState("browser-extension/manifest.json");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/kit-files")
      .then((r) => r.json())
      .then((data) => {
        if (data?.files) {
          setKitFiles(data.files);
        }
      })
      .catch(() => {});
  }, []);

  const handleExportRealmJson = async () => {
    const snapshot = await realmDb.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fluxget_realm_snapshot_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const handleCopyCode = async () => {
    const content = kitFiles[selectedFile];
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const fileKeys = Object.keys(kitFiles);

  return (
    <div className="flex-1 overflow-y-auto p-6 text-[var(--fl-text)]">
      <div className="max-w-5xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--fl-stroke)]">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[var(--fl-text)]">
              {locale === "ar" ? "قاعدة البيانات ومحرك Tauri v2" : "Local Store & Tauri v2 Engine"}
            </h2>
            <InfoHint
              text={
                locale === "ar"
                  ? `وضع التشغيل: ${realmDb.runtimeMode === "electron-realm" ? "Tauri v2 Rust Native Engine" : "متصفح (IndexedDB متوافق مع Realm)"}`
                  : `Active Runtime: ${realmDb.runtimeMode === "electron-realm" ? "Tauri v2 Rust Native" : realmDb.runtimeMode}`
              }
              side="bottom"
              align="start"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportRealmJson}
              className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{locale === "ar" ? "تصدير Realm JSON" : "Export Snapshot"}</span>
            </button>

            <button
              type="button"
              onClick={onResetDatabase}
              className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 text-rose-500 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{locale === "ar" ? "إعادة تهيئة القاعدة" : "Reset DB"}</span>
            </button>
          </div>
        </div>

        {/* Realm Schemas Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {REALM_SCHEMAS.map((schema) => (
            <div
              key={schema.name}
              className="p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fl-text)]">
                  <Database className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                  <span>{schema.name}</span>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[var(--fl-accent)]">
                  {counts[schema.name] ?? 0}
                </span>
              </div>
              <div className="text-[11px] font-mono-tabular text-[var(--fl-sub)]">
                primaryKey: {schema.primaryKey} · {Object.keys(schema.properties).length} fields
              </div>
            </div>
          ))}
        </div>

        {/* Tauri Packaging Guide */}
        <div className="p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/80 fl-acrylic space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fl-text)]">
            <Terminal className="w-4 h-4 text-[var(--fl-accent)]" />
            <span>
              {locale === "ar"
                ? "خطوات البناء والتغليف لتطبيق سطح المكتب Tauri v2 + Rust"
                : "Build & Package as Desktop App (Tauri v2 + Rust Native Engine)"}
            </span>
          </div>
          <pre
            dir="ltr"
            className="p-3.5 rounded-xl bg-[#15161f]/90 text-[#ececf4] text-xs font-mono-tabular overflow-x-auto leading-relaxed border border-white/10"
          >
{`# 1. Install Node & Tauri CLI dependencies
npm install

# 2. Run FluxGet in Tauri v2 Dev Mode (WebView2 + Rust HTTP/WS Bridge :10007)
npx tauri dev

# 3. Build optimized Windows installer (.exe / .msi)
npm run build && npx tauri build`}
          </pre>
        </div>

        {/* Live Source Inspector */}
        {fileKeys.length > 0 && (
          <div className="rounded-xl border border-[var(--fl-stroke)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[var(--fl-card)] border-b border-[var(--fl-stroke)]">
              <div className="flex flex-wrap items-center gap-1.5">
                {fileKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedFile(key)}
                    className={`fl-focus px-2.5 py-1 text-[11px] font-mono-tabular rounded-lg cursor-pointer transition ${
                      selectedFile === key
                        ? "bg-[var(--fl-accent)] text-white font-semibold"
                        : "text-[var(--fl-sub)] hover:bg-[var(--fl-stroke)] hover:text-[var(--fl-text)]"
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (locale === "ar" ? "تم النسخ" : "Copied") : locale === "ar" ? "نسخ" : "Copy"}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-4 max-h-80 overflow-auto bg-[#15161f] text-[#ececf4] text-xs font-mono-tabular leading-relaxed"
            >
              {kitFiles[selectedFile] || ""}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
