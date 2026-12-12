import { APP_ID, debugLog, Settings } from "./config";

export const HRM_NAMESPACE = "hrm";

type BangleEvents = typeof Bangle & {
  removeListener: (event: string, fn: (...args: never[]) => void) => void;
};

let isHrmListening = false;
let activeSettings: Settings | undefined;

function onHRM(hrm: { bpm?: number; confidence?: number } | undefined): void {
  try {
    if (!activeSettings || !hrm || !(hrm.bpm! > 0) || !(hrm.confidence! >= activeSettings.minConfidence)) {
      return;
    }

    debugLog(`sample bpm=${hrm.bpm} conf=${hrm.confidence}`);
    if (!DB.append(APP_ID, HRM_NAMESPACE, [hrm.bpm!, hrm.confidence!], activeSettings.sampleIntervalSec)) {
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
  DB.close(APP_ID, HRM_NAMESPACE);
}
