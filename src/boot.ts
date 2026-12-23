import { isAccelActive, startAccel, stopAccel } from "./accel";
import { isHrmActive, isWorn, startHRM, stopHRM } from "./hr";

export interface BioStatus {
  hrm: boolean;
  accel: boolean;
  worn: boolean;
  accelRecording: boolean;
}

export interface BioAPI {
  start(): void;
  stop(): void;
  getStatus(): BioStatus;
}

function startAll(): void {
  startHRM();
  startAccel();
}

function stopAll(): void {
  stopHRM();
  stopAccel();
}

function getStatus(): BioStatus {
  const worn = isWorn(Date.now());
  const accel = isAccelActive();
  return {
    hrm: isHrmActive(),
    accel,
    worn,
    accelRecording: accel && worn,
  };
}

const bio: BioAPI = {
  start: startAll,
  stop: stopAll,
  getStatus,
};

function teardown(): void {
  stopAll();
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
  (global as unknown as { BIO: BioAPI }).BIO = bio;

  E.on("kill", teardown);
}

init();
