export interface PitTimingInterpolationInput {
  serverSeconds: number | null | undefined;
  syncedAtMs: number;
  nowMs: number;
  gameTimeRate: number;
  active: boolean;
}

export function interpolatePitGameSeconds(input: PitTimingInterpolationInput) {
  const base = Math.max(0, input.serverSeconds ?? 0);
  if (!input.active) return base;
  const elapsedSeconds = Math.max(0, input.nowMs - input.syncedAtMs) / 1000;
  return base + elapsedSeconds * Math.max(0, input.gameTimeRate);
}
