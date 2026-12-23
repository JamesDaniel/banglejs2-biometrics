import { APP_ID, SAMPLE_INTERVAL_SEC } from "./config";

export const HRM_NAMESPACE = "hrm";
const HRM_BIN_SCHEMA: BinSchema = {
  format: "bin",
  cols: ["uint8", "uint8"],
};
const HR_AVG_WINDOW_MS = 30000;
const WORN_TIMEOUT_MS = 15000;
const MIN_CONFIDENCE = 50;

type BangleEvents = typeof Bangle & {
  removeListener: (event: string, fn: (...args: never[]) => void) => void;
  emit: (event: string, value?: number) => void;
};

type BioGlobal = typeof global & {
  __bioHrAvg30?: number;
};

let isHrmListening = false;
let lastRecordedSec = -1;
let lastValidHrmMs = 0;
let recentSamples: { tsMs: number; bpm: number }[] = [];
let lastAvg30: number | undefined;

export function isHrmActive(): boolean {
  return isHrmListening;
}

/**
 * Returns true when the watch is not charging and has produced a confident HRM reading
 * within `WORN_TIMEOUT_MS` (relying on Bangle.js 2's built-in HRM wear detection).
 */
export function isWorn(nowMs: number): boolean {
  if (Bangle.isCharging()) {
    return false;
  }
  return lastValidHrmMs > 0 && nowMs >= lastValidHrmMs && nowMs - lastValidHrmMs <= WORN_TIMEOUT_MS;
}

function updateRollingAvg(nowMs: number, bpm: number): void {
  if (recentSamples.length > 0 && nowMs < recentSamples[recentSamples.length - 1].tsMs) {
    recentSamples = [];
  }
  recentSamples.push({ tsMs: nowMs, bpm });

  const cutoff = nowMs - HR_AVG_WINDOW_MS;
  while (recentSamples.length > 0 && recentSamples[0].tsMs < cutoff) {
    recentSamples.shift();
  }

  let sum = 0;
  for (let i = 0; i < recentSamples.length; i++) {
    sum += recentSamples[i].bpm;
  }
  const avg = Math.round(sum / recentSamples.length);
  (global as BioGlobal).__bioHrAvg30 = avg;
  if (avg !== lastAvg30) {
    lastAvg30 = avg;
    (Bangle as BangleEvents).emit("bio:hr30", avg);
  }
}

function onHRM(hrm: { bpm?: number; confidence?: number } | undefined): void {
  try {
    if (!hrm || !(hrm.bpm! > 0) || !(hrm.confidence! >= MIN_CONFIDENCE)) {
      return;
    }

    const nowMs = Date.now();
    lastValidHrmMs = nowMs;
    updateRollingAvg(nowMs, hrm.bpm!);

    const nowSec = Math.floor(nowMs / 1000);
    if (lastRecordedSec >= 0 && nowSec < lastRecordedSec + SAMPLE_INTERVAL_SEC) {
      return;
    }
    lastRecordedSec = nowSec;

    const row = [hrm.bpm!, hrm.confidence!];
    if (!DB.append(APP_ID, HRM_NAMESPACE, row, HRM_BIN_SCHEMA)) {
      stopHRM();
    }
  } catch (_e) {
    // Keep background HRM listener resilient against unexpected payloads/errors.
  }
}

export function startHRM(): void {
  if (!isHrmListening) {
    Bangle.setHRMPower(1, APP_ID);
    Bangle.on("HRM", onHRM as (hrm: { bpm: number; confidence: number; raw: Uint8Array }) => void);
    isHrmListening = true;
  }
}

export function stopHRM(): void {
  if (isHrmListening) {
    (Bangle as BangleEvents).removeListener("HRM", onHRM);
    Bangle.setHRMPower(0, APP_ID);
    isHrmListening = false;
  }
  lastRecordedSec = -1;
  lastValidHrmMs = 0;
  recentSamples = [];
  if (lastAvg30 !== undefined) {
    lastAvg30 = undefined;
    (global as BioGlobal).__bioHrAvg30 = undefined;
    (Bangle as BangleEvents).emit("bio:hr30", undefined);
  }
}
