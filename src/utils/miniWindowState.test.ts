import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPreparingTaskForMiniWindow,
  computeMiniWindowDimensions,
  normalizeUnifiedMiniPayload,
  selectMiniProgressTasks,
  shouldApplySyncedMiniPayload,
} from "./miniWindowState";
import { extensionFromMimeType, hasFileExtension } from "./formatters";
import { DEFAULT_SETTINGS } from "../db/realmDatabase";
import type { DownloadTask } from "../types/app";

test("computeMiniWindowDimensions adjusts smoothly per phase and minimized state", () => {
  assert.deepEqual(computeMiniWindowDimensions({ phase: "start", minimized: false }), {
    width: 388,
    height: 390,
  });
  assert.deepEqual(
    computeMiniWindowDimensions({ phase: "start", minimized: false, torrentFileCount: 4 }),
    { width: 420, height: 540 }
  );
  assert.deepEqual(computeMiniWindowDimensions({ phase: "progress", minimized: false }), {
    width: 388,
    height: 252,
  });
  assert.deepEqual(
    computeMiniWindowDimensions({
      phase: "progress",
      minimized: false,
      activeListCount: 3,
      confirmingCancel: true,
    }),
    { width: 388, height: 334 }
  );
  assert.deepEqual(
    computeMiniWindowDimensions({
      phase: "progress",
      minimized: false,
      hasError: true,
    }),
    { width: 388, height: 288 }
  );
  assert.deepEqual(computeMiniWindowDimensions({ phase: "complete", minimized: false }), {
    width: 388,
    height: 268,
  });
  assert.deepEqual(computeMiniWindowDimensions({ phase: "complete", minimized: true }), {
    width: 388,
    height: 44,
  });
});

test("hasFileExtension and extensionFromMimeType detect missing and installer extensions", () => {
  assert.equal(hasFileExtension("Setup.EXE"), true);
  assert.equal(hasFileExtension("NeatDM_Installer"), false);
  assert.equal(hasFileExtension("download"), false);
  assert.equal(extensionFromMimeType("application/x-dosexec"), "exe");
  assert.equal(extensionFromMimeType("application/x-msdownload; charset=binary"), "exe");
  assert.equal(extensionFromMimeType("application/vnd.microsoft.portable-executable"), "exe");
  assert.equal(extensionFromMimeType("application/x-msi"), "msi");
});

test("shouldApplySyncedMiniPayload protects start and complete phases from background progress syncs", () => {
  const progressPayload = { phase: "progress" as const, focusedTaskId: "t1", tasks: [] };
  assert.equal(shouldApplySyncedMiniPayload("start", progressPayload, false), false);
  assert.equal(shouldApplySyncedMiniPayload("complete", progressPayload, false), false);
  assert.equal(shouldApplySyncedMiniPayload("progress", progressPayload, false), true);
  // Explicit phase transitions (e.g. clicking Start or completing download) always apply
  assert.equal(shouldApplySyncedMiniPayload("start", progressPayload, true), true);
  assert.equal(
    shouldApplySyncedMiniPayload("progress", { phase: "complete", completeTask: null }, false),
    true
  );
  // New incoming download prompt always overrides progress or complete
  assert.equal(
    shouldApplySyncedMiniPayload(
      "progress",
      { phase: "start", explicit: true, startItem: { url: "https://example.com/2.mp4" } },
      true
    ),
    true
  );
});

test("normalizeUnifiedMiniPayload handles both unified and legacy payloads", () => {
  const u = normalizeUnifiedMiniPayload("mini", {
    phase: "start",
    startItem: { url: "https://example.com/a.mp4", fileName: "a.mp4" },
  });
  assert.equal(u?.phase, "start");
  assert.equal(u?.startItem?.fileName, "a.mp4");

  const legacyComplete = normalizeUnifiedMiniPayload("complete", {
    _id: "t1",
    fileName: "video.mp4",
    status: "complete",
  });
  assert.equal(legacyComplete?.phase, "complete");
  assert.equal(legacyComplete?.completeTask?.fileName, "video.mp4");
});

test("buildPreparingTaskForMiniWindow creates immediate preparing task on Start Download", () => {
  const task = buildPreparingTaskForMiniWindow(
    {
      url: "https://cdn.example.com/movie.mp4",
      fileName: "movie.mp4",
      totalBytes: 10485760,
      acceptRanges: true,
    },
    DEFAULT_SETTINGS
  );
  assert.equal(task.fileName, "movie.mp4");
  assert.equal(task.status, "downloading");
  assert.equal(task.totalBytes, 10485760);
  assert.equal(task.category, "Videos");
});

test("selectMiniProgressTasks drops completed/errored focused tasks so progress never gets stuck", () => {
  const base = buildPreparingTaskForMiniWindow(
    { url: "https://cdn.example.com/a.mp4", fileName: "a.mp4", totalBytes: 1000 },
    DEFAULT_SETTINGS
  );
  const doneTask: DownloadTask = { ...base, _id: "done-1", status: "complete" };
  const errTask: DownloadTask = { ...base, _id: "err-1", status: "error_410" };
  const pausedTask: DownloadTask = { ...base, _id: "pause-1", status: "paused" };
  const runningTask: DownloadTask = { ...base, _id: "run-1", status: "downloading" };

  assert.deepEqual(selectMiniProgressTasks([doneTask], "done-1"), []);
  assert.deepEqual(selectMiniProgressTasks([errTask], "err-1"), []);
  assert.equal(selectMiniProgressTasks([pausedTask], "pause-1").length, 1);
  assert.equal(selectMiniProgressTasks([doneTask, runningTask], "done-1")[0]._id, "run-1");
});
