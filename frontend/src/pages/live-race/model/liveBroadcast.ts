import type { BroadcastEvent } from "./useLiveRace";

export const BROADCAST_DURATION_MS = 4000;

export interface ActiveBroadcast {
  event: BroadcastEvent;
  startedAtMs: number;
}

export interface BroadcastQueueState {
  active: ActiveBroadcast | null;
  pending: BroadcastEvent[];
}

export function createBroadcastQueue(): BroadcastQueueState {
  return { active: null, pending: [] };
}

export function enqueueBroadcastEvents(
  state: BroadcastQueueState,
  incoming: BroadcastEvent[],
  nowMs: number
): BroadcastQueueState {
  if (!state.active && incoming.length) {
    return {
      ...state,
      active: { event: incoming[0], startedAtMs: nowMs },
      pending: [...state.pending, ...incoming.slice(1)]
    };
  }
  return { ...state, pending: [...state.pending, ...incoming] };
}

export function advanceBroadcastQueue(
  state: BroadcastQueueState,
  nowMs: number
): BroadcastQueueState {
  let active = state.active;
  const pending = [...state.pending];
  while (active && nowMs - active.startedAtMs >= BROADCAST_DURATION_MS) {
    const next = pending.shift();
    active = next ? { event: next, startedAtMs: active.startedAtMs + BROADCAST_DURATION_MS } : null;
  }
  return { active, pending };
}

export function formatBroadcastLapTime(milliseconds: number) {
  const safe = Math.max(0, Math.round(milliseconds));
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}
