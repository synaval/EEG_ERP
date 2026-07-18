export type QueuedOperation = { id: string; endpoint?: string; payload: Record<string, unknown>; queuedAt: string };

const key = "eeg-offline-operations";

export function queuedOperations(): QueuedOperation[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(key) || "[]") as QueuedOperation[]; } catch { return []; }
}

export function queueOperation(payload: Record<string, unknown>, endpoint = "/api/erp") {
  const queue = queuedOperations();
  queue.push({ id: crypto.randomUUID(), endpoint, payload, queuedAt: new Date().toISOString() });
  localStorage.setItem(key, JSON.stringify(queue.slice(-100)));
  return queue.length;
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
  return { synced, pending: remaining.length };
}
