import React, { useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import { DEFAULT_SETTINGS, realmDb } from "../db/realmDatabase";
import { AppSettings, DownloadTask } from "../types/app";
import {
  buildPreparingTaskForMiniWindow,
  normalizeUnifiedMiniPayload,
  shouldApplySyncedMiniPayload,
  UnifiedMiniPopupPayload,
} from "../utils/miniWindowState";
import { UnifiedMiniWindow } from "./UnifiedMiniWindow";

interface StandalonePopupAppProps {
  kind: "mini" | "start" | "complete" | "progress";
}

export const StandalonePopupApp: React.FC<StandalonePopupAppProps> = ({ kind }) => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [miniPayload, setMiniPayload] = useState<UnifiedMiniPopupPayload | null>(null);
  const miniPayloadRef = useRef<UnifiedMiniPopupPayload | null>(null);
  miniPayloadRef.current = miniPayload;
  const [localFocusedId, setLocalFocusedId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [showSignal, setShowSignal] = useState(0);
  const lastHandledShowRef = useRef(0);

  useEffect(() => {
    let active = true;
    let fallbackTimer: number | null = null;
    let payloadRetryCount = 0;
    const syncTimer = window.setInterval(() => {
      if (!active || !window.electronRealm?.getPopupPayload) return;
      const currentPhase = miniPayloadRef.current?.phase ?? null;
      // Recover missed Tauri events from the native payload store. Poll progress so
      // updates and completion keep moving even if a webview event was lost at startup.
      if (currentPhase === "complete") return;
      window.electronRealm
        .getPopupPayload("mini")
        .then((raw) => {
          if (!active || !raw) return;
          const incoming = normalizeUnifiedMiniPayload("mini", raw);
          if (!incoming) return;
          const phase = miniPayloadRef.current?.phase ?? null;
          if (
            phase === null &&
            incoming.phase === "progress" &&
            (incoming.tasks?.length || 0) === 0
          ) {
            return;
          }
          if (
            phase === "progress" &&
            incoming.phase !== "progress" &&
            incoming.phase !== "complete"
          ) {
            return;
          }
          if (JSON.stringify(miniPayloadRef.current) !== JSON.stringify(incoming)) {
            applyIncoming("mini", raw);
          }
        })
        .catch(() => {});
    }, 400);

    const applyIncoming = (incomingKind: "mini" | "start" | "complete" | "progress", rawPayload: unknown) => {
      if (!active || !rawPayload) return;
      const normalized = normalizeUnifiedMiniPayload(incomingKind, rawPayload);
      if (!normalized) return;
      const explicit = Boolean((rawPayload as { explicit?: boolean })?.explicit);
      const prevPhase = miniPayloadRef.current?.phase ?? null;
      if (
        !shouldApplySyncedMiniPayload(
          prevPhase,
          normalized,
          explicit || normalized.phase !== "progress"
        )
      ) {
        return;
      }
      setMiniPayload(normalized);
      if (normalized.phase === "progress") {
        if (normalized.focusedTaskId !== undefined) {
          setLocalFocusedId(normalized.focusedTaskId ?? null);
        }
      } else {
        setLocalFocusedId(null);
      }
      if (explicit || normalized.phase !== "progress" || prevPhase === null) {
        setShowSignal((s) => s + 1);
      }
    };

    const unsubPayload = window.electronRealm?.onPopupPayload?.((ev) => {
      if (!active || !ev?.payload) return;
      applyIncoming(ev.kind || kind, ev.payload);
    });

    const unsubTheme = window.electronRealm?.onWindowThemeChanged?.((ev) => {
      if (!active) return;
      const root = document.documentElement;
      root.classList.toggle("dark", Boolean(ev.dark));
      if (ev.language) {
        root.lang = ev.language;
        root.dir = ev.language === "ar" ? "rtl" : "ltr";
      }
      setSettings((prev) => ({
        ...prev,
        theme: ev.dark ? "dark" : "light",
        language: ev.language ?? prev.language,
      }));
    });

    Promise.all([
      realmDb.objects<AppSettings>("AppSettings").catch(() => []),
      window.electronRealm?.getWindowTheme?.().catch(() => null) ?? Promise.resolve(null),
      window.electronRealm?.getPopupPayload?.(kind).catch(() => null) ?? Promise.resolve(null),
    ])
      .then(([sList, liveTheme, initialPayload]) => {
        if (!active) return;
        const base = sList[0] ? { ...DEFAULT_SETTINGS, ...sList[0] } : { ...DEFAULT_SETTINGS };
        if (liveTheme && typeof liveTheme.dark === "boolean") {
          base.theme = liveTheme.dark ? "dark" : "light";
        }
        setSettings(base);
        const normalized = normalizeUnifiedMiniPayload(kind, initialPayload);
        if (normalized) {
          applyIncoming(kind, initialPayload);
        } else if (!miniPayloadRef.current && window.electronRealm?.getPopupPayload) {
          const retryForPayload = () => {
            if (!active || miniPayloadRef.current || payloadRetryCount >= 20) return;
            payloadRetryCount += 1;
            fallbackTimer = window.setTimeout(() => {
              window.electronRealm
                ?.getPopupPayload?.(kind)
                .then((retryPayload) => {
                  if (!active || miniPayloadRef.current) return;
                  if (retryPayload) applyIncoming(kind, retryPayload);
                  else retryForPayload();
                })
                .catch(() => retryForPayload());
            }, 50);
          };
          retryForPayload();
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
      window.clearInterval(syncTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      unsubPayload?.();
      unsubTheme?.();
    };
  }, [kind]);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = settings.theme === "dark";
    root.classList.toggle("dark", isDark);
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
  }, [settings.theme, settings.language]);

  const closePopup = () => {
    const closingPhase = miniPayloadRef.current?.phase ?? null;
    setMiniPayload(null);
    setLocalFocusedId(null);
    window.electronRealm
      ?.dispatchPopupAction?.("popup:closed", { phase: closingPhase })
      .catch(() => {});
    (
      window.electronRealm?.hidePopupDialog?.("mini", false) ??
      window.electronRealm?.hideWindow?.() ??
      window.electronRealm?.closeCurrentWindow?.() ??
      Promise.resolve()
    ).catch(() => {});
  };

  useEffect(() => {
    if (!ready || !miniPayload || showSignal <= lastHandledShowRef.current) return;
    if (
      miniPayload.phase === "progress" &&
      Array.isArray(miniPayload.tasks) &&
      miniPayload.tasks.length === 0
    ) {
      return;
    }
    lastHandledShowRef.current = showSignal;
    const timer = window.setTimeout(() => {
      (
        window.electronRealm?.readyPopupDialog?.("mini") ??
        window.electronRealm?.showWindow?.() ??
        Promise.resolve()
      ).catch(() => {});
    }, 25);
    return () => window.clearTimeout(timer);
  }, [ready, miniPayload, showSignal]);

  useEffect(() => {
    if (
      ready &&
      miniPayload?.phase === "progress" &&
      Array.isArray(miniPayload.tasks) &&
      miniPayload.tasks.length === 0
    ) {
      setMiniPayload(null);
      setLocalFocusedId(null);
      window.electronRealm
        ?.dispatchPopupAction?.("popup:closed", { phase: "progress" })
        .catch(() => {});
      (
        window.electronRealm?.hidePopupDialog?.("mini", true) ??
        window.electronRealm?.hideWindow?.() ??
        window.electronRealm?.closeCurrentWindow?.() ??
        Promise.resolve()
      ).catch(() => {});
    }
  }, [ready, miniPayload]);

  if (!ready || !miniPayload) {
    return <div className="mx-root h-screen w-screen rounded-xl bg-transparent" />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <UnifiedMiniWindow
        standalone
        locale={settings.language}
        phase={miniPayload.phase}
        settings={settings}
        startItem={miniPayload.startItem ?? null}
        tasks={miniPayload.tasks || []}
        focusedTaskId={localFocusedId ?? miniPayload.focusedTaskId ?? null}
        completeTask={miniPayload.completeTask ?? null}
        onClose={closePopup}
        onConfirmStart={(confirmed, startImmediately) => {
          if (startImmediately) {
            if (settings.showIdmProgressDialog !== false) {
              const preparingTask = buildPreparingTaskForMiniWindow(confirmed, settings);
              setLocalFocusedId(preparingTask._id);
              setMiniPayload({
                phase: "progress",
                focusedTaskId: preparingTask._id,
                tasks: [preparingTask],
              });
              window.electronRealm
                ?.dispatchPopupAction?.("popup:start-confirm", {
                  confirmed,
                  startImmediately: true,
                })
                .catch(() => closePopup());
            } else {
              setMiniPayload(null);
              setLocalFocusedId(null);
              window.electronRealm
                ?.submitPopupAction?.("popup:start-confirm", {
                  confirmed,
                  startImmediately: true,
                })
                .catch(() => closePopup());
            }
          } else {
            setMiniPayload(null);
            setLocalFocusedId(null);
            window.electronRealm
              ?.submitPopupAction?.("popup:start-confirm", {
                confirmed,
                startImmediately: false,
              })
              .catch(() => closePopup());
          }
        }}
        onSelectTask={(taskId) => {
          setLocalFocusedId(taskId);
          window.electronRealm
            ?.dispatchPopupAction?.("popup:progress-select", { taskId })
            .catch(() => {});
        }}
        onPauseTask={(t: DownloadTask) => {
          window.electronRealm
            ?.dispatchPopupAction?.("popup:progress-pause", { taskId: t._id })
            .catch(() => {});
        }}
        onResumeTask={(t: DownloadTask) => {
          window.electronRealm
            ?.dispatchPopupAction?.("popup:progress-resume", { taskId: t._id })
            .catch(() => {});
        }}
        onCancelTask={(t: DownloadTask) => {
          window.electronRealm
            ?.dispatchPopupAction?.("popup:progress-cancel", { taskId: t._id })
            .catch(() => {});
        }}
        onUpdateSpeedCap={(taskId, capKbps, connections) => {
          window.electronRealm
            ?.dispatchPopupAction?.("popup:progress-cap", { taskId, capKbps, connections })
            .catch(() => {});
        }}
        onOpenFile={(t) => {
          window.electronRealm?.openDownloadedFile?.(t.savePath).catch(() => {});
        }}
        onOpenFolder={(t) => {
          window.electronRealm?.openContainingFolder?.(t.savePath).catch(() => {});
        }}
        onDisableFuturePopups={() => {
          window.electronRealm
            ?.dispatchPopupAction?.("popup:disable-complete-popups", {})
            .catch(() => {});
        }}
      />
    </MotionConfig>
  );
};
