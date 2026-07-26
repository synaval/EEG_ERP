export type QueuedOperation = { id: string; endpoint?: string; payload: Record<string, unknown>; queuedAt: string };

const key = "eeg-offline-operations";
const changedEvent = "eeg-offline-queue-changed";

function announce(count: number) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(changedEvent, { detail: { count } }));
}

export function queuedOperations(): QueuedOperation[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(key) || "[]") as QueuedOperation[]; } catch { return []; }
}

export function queueOperation(payload: Record<string, unknown>, endpoint = "/api/erp") {
  const queue = queuedOperations();
  queue.push({ id: crypto.randomUUID(), endpoint, payload, queuedAt: new Date().toISOString() });
  localStorage.setItem(key, JSON.stringify(queue.slice(-100)));
  const count = Math.min(queue.length, 100);
  announce(count);
  if ("serviceWorker" in navigator)
    void navigator.serviceWorker.ready.then((registration) => {
      const backgroundSync = registration as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      };
      return backgroundSync.sync?.register("eeg-offline-sync");
    }).catch(() => undefined);
  return count;
}

export async function flushOperations() {
  const queue = queuedOperations();
  const remaining: QueuedOperation[] = [];
  let synced = 0;
  for (const operation of queue) {
    try {
      const response = await fetch(operation.endpoint || "/api/erp", { method: "POST", headers: { "Content-Type": "application/json", "X-EEG-Offline-Id": operation.id }, body: JSON.stringify(operation.payload) });
      if (response.ok) synced += 1;
      else remaining.push(operation);
    } catch { remaining.push(operation); }
  }
  localStorage.setItem(key, JSON.stringify(remaining));
  announce(remaining.length);
  return { synced, pending: remaining.length };
}

export const offlineQueueChangedEvent = changedEvent;
