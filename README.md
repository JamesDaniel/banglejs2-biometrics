# Biometrics (`bio`)

A background biometric monitoring app for the **Bangle.js 2** smartwatch.

## Requirements

- Requires the **`0db`** storage app (`0db.boot.js` and `0db.info`) installed on the watch.

## What It Does

- **Runs in the background:** Registers `global.BIO` on boot with no launcher icon or foreground UI; sensors start when `BIO.start()` is called (e.g. via `BLE.startBio()`).
- **Records heart rate readings:** Logs `[bpm, confidence]` rows to `0db` under `appId = "bio"` and `namespace = "hrm"`. `0db` prepends UTC epoch milliseconds and stores record-rotated (1,000 records per file) binary files (`0db.<ts36>.bio.hrm.bin`).
- **Records accelerometer readings:** Aggregates firmware `accel` samples over each interval and logs `[meanX, meanY, meanZ, diffX, diffY, diffZ]` rows to `0db` under `appId = "bio"` and `namespace = "accel"` as record-rotated binary files (`0db.<ts36>.bio.accel.bin`).
- **30-second HR widget (`bio.wid.js`):** Displays the rolling 30-second average heart rate on the main clock/widget bar (or `--` when HR is disabled).
- **Prevents duplicate timestamps:** Avoids duplicate or out-of-order entries, including after backward clock syncs.
- **Sensor control API (`global.BIO`):** Exposes `BIO.start()` and `BIO.stop()` so an external orchestrator can turn all sensors on or off.

## Build

```bash
npm install
npm run check
```

Outputs `dist/bio.boot.js`, `dist/bio.wid.js`, and `dist/bio.info`.

## Uploading / Updating on Bangle.js 2

1. Stop running apps and clear RAM (but runs .boot0)
   ```js
   reset()
   ```
2. Remove all listeners from reloaded .boot0
   ```js
   E.removeAllListeners()  // removes kill, init, errorFlag, etc.
   Bangle.removeAllListeners()  // removes HRM, accel, touch, lock, lcdPower, charging, etc.
   NRF.removeAllListeners()  // removes connect, disconnect, etc.
   clearInterval(); clearTimeout(); clearWatch();  // stops any active timers or button watches that might fire while bootupdate.js is rewriting .boot0.
   ```
3. Upload the new `dist/bio.boot.js` (and `dist/bio.wid.js` / `dist/bio.info` if changed) to Storage.
4. Rebuild `.boot0` without executing the old `.boot0`.
   ```js
   eval(require("Storage").read("bootupdate.js"))
   ```
5. Cleanly boot
   ```js
   load()
   ```
