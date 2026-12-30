"use client";

const CHANNEL_NAME = "nikdarman_realtime_v1";
const STORAGE_KEY = "nikdarman_last_sync_ts";

export function notifyClinicSync(reason: string = "update") {
  if (typeof window === "undefined") return;
  const payload = { reason, ts: Date.now() };
  try {
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {
    // Fallback below
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private mode storage errors
  }
}

export function subscribeClinicSync(onSync: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  let bc: BroadcastChannel | null = null;
  try {
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = () => onSync();
    }
  } catch {
    bc = null;
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      onSync();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    if (bc) bc.close();
    window.removeEventListener("storage", handleStorage);
  };
}
