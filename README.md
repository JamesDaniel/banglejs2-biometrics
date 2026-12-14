# Biometrics (`bio`)

A background biometric monitoring app for the **Bangle.js 2** smartwatch.

## Requirements

- Requires the **`0db`** storage app (`0db.boot.js` and `0db.info`) installed on the watch.

## What It Does

- **Runs in the background:** Starts automatically on boot with no launcher icon or foreground UI.
- **Records heart rate readings:** Logs `[bpm, confidence]` rows to `0db` under `appId = "bio"` and `namespace = "hrm"`. `0db` prepends UTC epoch milliseconds and stores size-rotated CSV files (`0db.<seq8>.bio.hrm.csv`).
- **Records accelerometer readings:** Aggregates firmware `accel` samples over each interval and logs `[meanX, meanY, meanZ, diffX, diffY, diffZ]` rows to `0db` under `appId = "bio"` and `namespace = "accel"`.
- **30-second HR widget (`bio.wid.js`):** Displays the rolling 30-second average heart rate on the main clock/widget bar (or `--` when HR is disabled).
- **Configurable via Watch Settings:** Adds a menu under **Settings → Apps → Biometrics** with:
  - **HR Enabled:** Turn background heart rate recording on or off immediately.
  - **Accel Enabled:** Turn background accelerometer recording on or off immediately.
  - **Sample Interval:** Choose between `1s` (default), `10s`, `20s`, `30s`, and `60s` (shared by HR and accelerometer).
  - **Min Confidence:** Filter out HR readings below a confidence threshold (`0%`–`100%`, default `50%`).
  - **Debug Log:** Print `[bio]` diagnostic logs to the console (`Off` by default).
- **Prevents duplicate timestamps:** Avoids duplicate or out-of-order entries, including after backward clock syncs.
- **Storage-full protection:** Automatically stops recording when `0db` reports storage below reserve (`64 KB`).

## Installation (Espruino Web IDE)

1. Build both `banglejs2-storage` (`0db`) and `banglejs2-biometrics` (`biometrics`):
   ```bash
   npm run check
   ```
2. Upload the contents of both `dist/` directories to your Bangle.js 2 Storage using the Espruino Web IDE:
   - `0db.info`, `0db.boot.js`
   - `bio.info`, `bio.boot.js`, `bio.settings.js`, `bio.wid.js`
3. After copying `*.boot.js` (or updating them), run these commands in the Espruino Web IDE left-hand console to rebuild `.boot0` and reload cleanly:
   ```javascript
   load("bootupdate.js")
   load()
   ```
