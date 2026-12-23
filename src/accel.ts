import { APP_ID, SAMPLE_INTERVAL_SEC } from "./config";
import { isWorn } from "./hr";

export const ACCEL_NAMESPACE = "accel";
const ACCEL_BIN_SCHEMA: BinSchema = {
  format: "bin",
  cols: ["int16_3", "int16_3", "int16_3", "int16_3", "int16_3", "int16_3"],
};

type BangleEvents = typeof Bangle & {
  removeListener: (event: string, fn: (...args: never[]) => void) => void;
};

let isAccelListening = false;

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
    if (!xyz) {
      return;
    }

    const nowMs = Date.now();
    if (!isWorn(nowMs)) {
      if (windowStartSec >= 0 || hasLast) {
        resetAll();
      }
      return;
    }

    const nowSec = Math.floor(nowMs / 1000);

    if (windowStartSec < 0 || nowSec < windowStartSec) {
      // First sample or backward clock sync: start a fresh window without emitting partial data.
      resetWindow(nowSec);
    } else if (nowSec >= windowStartSec + SAMPLE_INTERVAL_SEC) {
      if (count > 0) {
        const meanX = sumX / count;
        const meanY = sumY / count;
        const meanZ = sumZ / count;

        const row = [meanX, meanY, meanZ, diffX, diffY, diffZ];
        if (!DB.append(APP_ID, ACCEL_NAMESPACE, row, ACCEL_BIN_SCHEMA)) {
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
  } catch (_e) {
    // Keep background accel listener resilient against unexpected payloads/errors.
  }
}

export function isAccelActive(): boolean {
  return isAccelListening;
}

export function startAccel(): void {
  if (!isAccelListening) {
    resetAll();
    Bangle.on("accel", onAccel);
    isAccelListening = true;
  }
}

export function stopAccel(): void {
  if (isAccelListening) {
    (Bangle as BangleEvents).removeListener("accel", onAccel);
    isAccelListening = false;
  }
  resetAll();
}
