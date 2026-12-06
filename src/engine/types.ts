export type GameScreen = 'attract' | 'ready' | 'countdown' | 'playing' | 'results';

export type PhaseId = 'calibration' | 'pressure' | 'overdrive';

export type TargetKind = 'standard' | 'micro' | 'moving' | 'decoy';

export type PointerInputKind = 'mouse' | 'touch';

export type TierRank =
  | 'ROOKIE'
  | 'CHALLENGER'
  | 'PRO'
  | 'ALL-STAR'
  | 'SKYLINE LEGEND';

export interface ArenaBounds {
  width: number;
  height: number;
}

export interface Target {
  id: number;
  kind: TargetKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spawnedAtMs: number;
  lifetimeMs: number;
  ageMs: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  ageMs: number;
  lifetimeMs: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  ageMs: number;
  lifetimeMs: number;
}

export type EngineEvent =
  | { type: 'countdown_tick'; value: number }
  | { type: 'phase_change'; phase: PhaseId }
  | {
      type: 'hit';
      kind: Exclude<TargetKind, 'decoy'>;
      points: number;
      rtMs: number;
      streak: number;
      multiplier: number;
    }
  | { type: 'decoy_hit'; penalty: number }
  | { type: 'miss'; reason: 'empty_click' | 'timeout' }
  | { type: 'run_end'; result: RunResult };

export interface RunStats {
  score: number;
  streak: number;
  bestStreak: number;
  positiveHits: number;
  decoyHits: number;
  emptyMisses: number;
  expiredMisses: number;
  reactionTimesMs: number[];
}

export interface RunResult {
  callsign: string;
  seed: string;
  score: number;
  tier: TierRank;
  accuracy: number;
  avgReactionMs: number;
  bestStreak: number;
  positiveHits: number;
  decoyHits: number;
  completedAt: string;
}

export interface GameSnapshot {
  screen: GameScreen;
  seed: string;
  callsign: string;
  phase: PhaseId;
  elapsedMs: number;
  remainingMs: number;
  countdownValue: number;
  score: number;
  streak: number;
  bestStreak: number;
  comboMultiplier: number;
  overdriveMultiplier: number;
  accuracy: number;
  avgReactionMs: number;
  targets: readonly Target[];
  particles: readonly Particle[];
  floatingTexts: readonly FloatingText[];
  shakeMs: number;
  flashColor: string | null;
  flashAlpha: number;
  arena: ArenaBounds;
  lastResult: RunResult | null;
}
