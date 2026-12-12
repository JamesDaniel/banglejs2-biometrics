import { APP_ID, debugLog, Settings } from "./config";

export const ACCEL_NAMESPACE = "accel";

type BangleEvents = typeof Bangle & {
  removeListener: (event: string, fn: (...args: never[]) => void) => void;
};

let isAccelListening = false;
let activeSettings: Settings | undefined;

let windowStartSec = -1;
let count = 0;
let sumX = 0;
let sumY = 0;
let sumZ = 0;
let diffX = 0;
let diffY = 0;
let diffZ = 0;
let lastX = 0;
let lastY = 0;
let lastZ = 0;
let hasLast = false;

function resetWindow(startSec: number): void {
  windowStartSec = startSec;
  count = 0;
  sumX = 0;
  sumY = 0;
  sumZ = 0;
  diffX = 0;
  diffY = 0;
  diffZ = 0;
}

function resetAll(): void {
  resetWindow(-1);
  lastX = 0;
  lastY = 0;
  lastZ = 0;
  hasLast = false;
}

function onAccel(xyz: AccelData | undefined): void {
  try {
    if (!activeSettings || !xyz) {
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const interval = activeSettings.sampleIntervalSec >= 1 ? activeSettings.sampleIntervalSec : 1;

    if (windowStartSec < 0 || nowSec < windowStartSec) {
      // First sample or backward clock sync: start a fresh window without emitting partial data.
      resetWindow(nowSec);
    } else if (nowSec >= windowStartSec + interval) {
      if (count > 0) {
        const meanX = sumX / count;
        const meanY = sumY / count;
        const meanZ = sumZ / count;

        debugLog(
          `accel n=${count} m=(${meanX},${meanY},${meanZ}) d=(${diffX},${diffY},${diffZ})`,
        );
        if (
          !DB.append(
            APP_ID,
            ACCEL_NAMESPACE,
            [meanX, meanY, meanZ, diffX, diffY, diffZ],
            interval,
          )
        ) {
          debugLog("stopping accel: append failed");
          stopAccel();
          return;
        }
      }
      resetWindow(nowSec);
    }

    const x = xyz.x;
    const y = xyz.y;
    const z = xyz.z;

    sumX += x;
    sumY += y;
    sumZ += z;
    count += 1;

    if (hasLast) {
      diffX += Math.abs(x - lastX);
      diffY += Math.abs(y - lastY);
      diffZ += Math.abs(z - lastZ);
    } else {
      hasLast = true;
    }

    lastX = x;
    lastY = y;
    lastZ = z;
  } catch (e) {
    // Keep background accel listener resilient against unexpected payloads/errors.
    debugLog(`onAccel error: ${e}`);
  }
}

export function startAccel(settings: Settings): void {
  activeSettings = settings;
  if (!DB.hasStorageSpace()) {
    debugLog("cannot start accel: storage below reserve");
    stopAccel();
    return;
  }
  if (!isAccelListening) {
    resetAll();
    Bangle.on("accel", onAccel);
    isAccelListening = true;
    debugLog("Accel started");
  }
}

export function stopAccel(): void {
  if (isAccelListening) {
    (Bangle as BangleEvents).removeListener("accel", onAccel);
    isAccelListening = false;
    debugLog("Accel stopped");
  }
  resetAll();
  DB.close(APP_ID, ACCEL_NAMESPACE);
}
