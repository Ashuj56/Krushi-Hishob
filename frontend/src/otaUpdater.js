import { Capacitor } from "@capacitor/core";
import { CapacitorUpdater } from "@capgo/capacitor-updater";

const OTA_MANIFEST_URL =
  "https://github.com/Ashuj56/Krushi-Hishob/releases/download/ota-latest/version.json";
const OTA_VERSION_KEY = "kh_ota_version";

export function getOtaVersion() {
  try {
    return localStorage.getItem(OTA_VERSION_KEY) || "Built-in";
  } catch {
    return "Built-in";
  }
}

/**
 * Self-hosted Over-The-Air (OTA) live updater for Capacitor Android APK.
 * Runs once on startup on native platforms only; fails silently when offline.
 */
export async function initOtaUpdater(onUpdateReady) {
  if (!Capacitor.isNativePlatform()) return;

  // 1. Mark current bundle healthy immediately so Capgo doesn't roll back
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // ignore
  }

  // 2. Skip network check when offline
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;

  try {
    const res = await fetch(`${OTA_MANIFEST_URL}?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;

    const remote = await res.json();
    if (!remote?.version || !remote?.url) return;

    const currentVersion = localStorage.getItem(OTA_VERSION_KEY);
    if (String(remote.version) === String(currentVersion)) return;

    // 3. Download new bundle silently & stage for next app restart
    const bundle = await CapacitorUpdater.download({
      url: remote.url,
      version: String(remote.version),
    });
    await CapacitorUpdater.set(bundle);
    localStorage.setItem(OTA_VERSION_KEY, String(remote.version));
    if (typeof onUpdateReady === "function") {
      onUpdateReady(String(remote.version));
    }
  } catch {
    // Silent failure so slow/flaky field connections never affect UX
  }
}
