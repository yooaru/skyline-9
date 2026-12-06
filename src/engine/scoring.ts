import type { PhaseId, TargetKind, TierRank } from './types';

export const BASE_POINTS: Record<Exclude<TargetKind, 'decoy'>, number> = {
  standard: 100,
  micro: 220,
  moving: 180,
};

export const DECOY_PENALTY = 150;

export function getComboMultiplier(streak: number): number {
  if (streak >= 18) return 4;
  if (streak >= 10) return 3;
  if (streak >= 5) return 2;
  return 1;
}

export function getOverdriveMultiplier(phase: PhaseId): number {
  return phase === 'overdrive' ? 2 : 1;
}

export function calculateHitPoints(
  kind: Exclude<TargetKind, 'decoy'>,
  rtMs: number,
  lifetimeMs: number,
  streakAfterHit: number,
  phase: PhaseId,
): number {
  const safeLifetime = Math.max(1, lifetimeMs);
  const speedRatio = Math.max(0, Math.min(1, 1 - rtMs / safeLifetime));
  const speedBonus = Math.round(speedRatio * 100);
  const combo = getComboMultiplier(streakAfterHit);
  const overdrive = getOverdriveMultiplier(phase);
  return Math.round((BASE_POINTS[kind] + speedBonus) * combo * overdrive);
}

export function applyDecoyPenalty(currentScore: number): number {
  return Math.max(0, currentScore - DECOY_PENALTY);
}

export function calculateAccuracy(
  positiveHits: number,
  emptyMisses: number,
  decoyHits: number,
): number {
  const totalClicks = positiveHits + emptyMisses + decoyHits;
  if (totalClicks <= 0) return 0;
  return Math.round((positiveHits / totalClicks) * 100);
}

export function calculateAvgReactionMs(reactionTimesMs: readonly number[]): number {
  if (reactionTimesMs.length === 0) return 0;
  const sum = reactionTimesMs.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / reactionTimesMs.length);
}

export function getTierRank(score: number): TierRank {
  if (score >= 19000) return 'SKYLINE LEGEND';
  if (score >= 13000) return 'ALL-STAR';
  if (score >= 8000) return 'PRO';
  if (score >= 4000) return 'CHALLENGER';
  return 'ROOKIE';
}
