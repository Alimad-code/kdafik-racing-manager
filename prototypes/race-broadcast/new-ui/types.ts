export interface RaceStatus {
  currentLap: number;
  totalLaps: number;
  precipitation: string;
  isFinished: boolean;
  trackTemp: number;
  rainIntensity: number;
  trackWetness: number;
  gameTimeRate: number;
}

export interface LeaderboardEntry {
  id: string; // The unique car UUID
  driverId: string; // The driver ID (e.g. driver-novak)
  position: number;
  pilotName: string;
  teamId: string;
  teamColor: string;
  gap: string;
  lap: number;
  tireCompound?: string;
  tireCondition?: number;
  gridPosition?: number;
  gridRow?: number;
  gridLane?: number;
  laneOffsetMeters?: number;
  speed?: number;
  gapToAheadMs?: number | null;
  gapToLeaderMs?: number | null;
  isAttacking?: boolean;
  attackTargetId?: string | null;
  duelId?: string | null;
  duelPhase?: string | null;
  duelRole?: string | null;
  pitPhase?: string | null;
  pitServiceDurationSeconds?: number | null;
  pitServiceElapsedSeconds?: number;
  pitWaitingSeconds?: number;
  pitElapsedSeconds?: number | null;
  status: string;
  lastLapTimeMs?: number | null;
  lastLapNumber?: number | null;
  personalBestLapTimeMs?: number | null;
  personalBestLapNumber?: number | null;
  maxSpeedKph?: number;
  isFastestLap?: boolean;
}
