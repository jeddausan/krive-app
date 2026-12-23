#!/usr/bin/env bash
# Run KRIVÉ in an Android Studio emulator (or any adb device) and capture the launch splash.
#
#   tools/emulator-check.sh [url] [page]
#
# Needs: Android SDK platform-tools (adb) on PATH, and one running emulator or device.
# Output: ./emulator-out/  (frames every 400 ms, one screen recording, a summary)
#
# Notes
# - The splash plays once per browser tab session, so each run force-stops Chrome and opens a new tab.
# - On a Google APIs (non-Play-Store) emulator, `adb root` lets us skip Chrome's first-run screens.
#   On a Play Store image, dismiss Chrome's welcome screen once by hand and re-run.
set -euo pipefail

BASE="${1:-https://jeddausan.github.io/krive-app/app/}"
PAGE="${2:-}"
OUT="emulator-out"
PKG="com.android.chrome"

command -v adb >/dev/null || { echo "adb not found. Install Android SDK platform-tools and add it to PATH." >&2; exit 1; }

n=$(adb devices | awk 'NR>1 && $2=="device"' | wc -l | tr -d ' ')
[ "$n" -ge 1 ] || { echo "No running emulator/device. Start one in Android Studio > Device Manager first." >&2; exit 1; }
[ "$n" -eq 1 ] || echo "More than one device is connected; using the first. Set ANDROID_SERIAL to choose."

echo "Device: $(adb shell getprop ro.product.model | tr -d '\r') | Android $(adb shell getprop ro.build.version.release | tr -d '\r') | $(adb shell wm size | tail -1 | tr -d '\r')"

mkdir -p "$OUT" && rm -f "$OUT"/frame-*.png "$OUT"/splash.mp4

# Skip Chrome's welcome screens where the image allows it (emulator, userdebug).
if adb root >/dev/null 2>&1; then
  sleep 1
  adb shell "echo '_ --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"
  adb shell chmod 755 /data/local/tmp/chrome-command-line
fi

adb shell am force-stop "$PKG"
adb shell "screenrecord --time-limit 8 /sdcard/krive-splash.mp4" &
REC=$!
sleep 1
adb shell am start -a android.intent.action.VIEW -d "${BASE}${PAGE}" "$PKG" >/dev/null

# Frames every ~400 ms for the first 4 s: logo+name -> flight -> app.
for i in $(seq 1 10); do
  adb exec-out screencap -p > "$OUT/frame-$(printf '%02d' "$i").png"
  sleep 0.4
done
wait "$REC" 2>/dev/null || true
adb pull /sdcard/krive-splash.mp4 "$OUT/splash.mp4" >/dev/null 2>&1 || true
adb shell rm -f /sdcard/krive-splash.mp4

echo
echo "Saved to $OUT/: frame-01.png ... frame-10.png and splash.mp4"
echo "What to look for:"
echo "  1. Frames 1-3: cream screen, logo centred, KRIVÉ under it, then the tagline."
echo "  2. Frames 4-5: the logo shrinks and moves to the header pill while the screen fades."
echo "  3. Later frames: Home, with the logo sitting in the pill, no leftover overlay."
echo "  4. Re-run, then open the page a second time in the same tab: the splash must not replay."
