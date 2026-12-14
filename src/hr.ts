import { APP_ID, debugLog, Settings } from "./config";

export const HRM_NAMESPACE = "hrm";
const HR_AVG_WINDOW_MS = 30000;

type BangleEvents = typeof Bangle & {
  removeListener: (event: string, fn: (...args: never[]) => void) => void;
  emit: (event: string, value?: number) => void;
};

type BioGlobal = typeof global & {
  __bioHrAvg30?: number;
};

let isHrmListening = false;
let activeSettings: Settings | undefined;
let lastRecordedSec = -1;
let recentSamples: { tsMs: number; bpm: number }[] = [];
let lastAvg30: number | undefined;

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
    if (!activeSettings || !hrm || !(hrm.bpm! > 0) || !(hrm.confidence! >= activeSettings.minConfidence)) {
      return;
    }

    const nowMs = Date.now();
    updateRollingAvg(nowMs, hrm.bpm!);

    const nowSec = Math.floor(nowMs / 1000);
    const interval = activeSettings.sampleIntervalSec >= 1 ? activeSettings.sampleIntervalSec : 1;
    if (lastRecordedSec >= 0 && nowSec < lastRecordedSec + interval) {
      return;
    }
    lastRecordedSec = nowSec;

    debugLog(`sample bpm=${hrm.bpm} conf=${hrm.confidence}`);
    if (!DB.append(APP_ID, HRM_NAMESPACE, [hrm.bpm!, hrm.confidence!])) {
      debugLog("stopping: append failed");
      stopHRM();
    }
  } catch (e) {
    // Keep background HRM listener resilient against unexpected payloads/errors.
    debugLog(`onHRM error: ${e}`);
  }
}

export function startHRM(settings: Settings): void {
  activeSettings = settings;
  if (!DB.hasStorageSpace()) {
    debugLog("cannot start: storage below reserve");
    stopHRM();
    return;
  }
  if (!isHrmListening) {
    Bangle.setHRMPower(1, APP_ID);
    Bangle.on("HRM", onHRM as (hrm: { bpm: number; confidence: number; raw: Uint8Array }) => void);
    isHrmListening = true;
    debugLog("HRM started");
  }
}

export function stopHRM(): void {
  if (isHrmListening) {
    (Bangle as BangleEvents).removeListener("HRM", onHRM);
    Bangle.setHRMPower(0, APP_ID);
    isHrmListening = false;
    debugLog("HRM stopped");
  }
  lastRecordedSec = -1;
  recentSamples = [];
  if (lastAvg30 !== undefined) {
    lastAvg30 = undefined;
    (global as BioGlobal).__bioHrAvg30 = undefined;
    (Bangle as BangleEvents).emit("bio:hr30", undefined);
  }
  DB.close(APP_ID, HRM_NAMESPACE);
}
