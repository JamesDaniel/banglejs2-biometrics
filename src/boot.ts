import { startAccel, stopAccel } from "./accel";
import { loadSettings, setDebugLog } from "./config";
import { startHRM, stopHRM } from "./hr";

type BangleEvents = typeof Bangle & {
  removeListener: (event: string, fn: (...args: never[]) => void) => void;
};

function stopAll(): void {
  stopHRM();
  stopAccel();
}

function applySettings(): void {
  const currentSettings = loadSettings();
  setDebugLog(!!currentSettings.debugLog);
  if (currentSettings.hrEnabled) {
    startHRM(currentSettings);
  } else {
    stopHRM();
  }
  if (currentSettings.accelEnabled) {
    startAccel(currentSettings);
  } else {
    stopAccel();
  }
}

function teardown(): void {
  stopAll();
  (Bangle as BangleEvents).removeListener("bio:reload", applySettings);
  (Bangle as BangleEvents).removeListener("0db:low_space", stopAll);
  (E as unknown as { removeListener: (e: string, fn: () => void) => void }).removeListener(
    "kill",
    teardown,
  );
}

function init(): void {
  // If bio.boot.js is re-evaluated (e.g. from Web IDE), clean up the previous instance first.
  // Wrap in try/catch because bootupdate.js rewrites .boot0 without resetting RAM, which can
  // invalidate flash-mapped function code from the old .boot0.
  const prev = (global as unknown as { __bioTeardown?: () => void }).__bioTeardown;
  if (typeof prev === "function") {
    try {
      prev();
    } catch (_e) {
      // Ignore stale flash-mapped teardown from a replaced .boot0
    }
  }
  (global as unknown as { __bioTeardown?: () => void }).__bioTeardown = teardown;

  applySettings();
  Bangle.on("bio:reload" as "HRM", applySettings);
  Bangle.on("0db:low_space" as "HRM", stopAll);
  E.on("kill", teardown);
}

init();
