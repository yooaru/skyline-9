import type { ArenaBounds, PhaseId, PointerInputKind, Target, TargetKind } from './types';

export const ROUND_DURATION_MS = 45_000;

export interface PhaseConfig {
  id: PhaseId;
  label: string;
  maxActive: number;
  spawnIntervalMs: number;
  standardLifetimeMs: number;
  microLifetimeMs: number;
  movingLifetimeMs: number;
  decoyLifetimeMs: number;
  weights: Record<TargetKind, number>;
}

const PHASE_CONFIGS: Record<PhaseId, PhaseConfig> = {
  calibration: {
    id: 'calibration',
    label: 'CALIBRATION',
    maxActive: 2,
    spawnIntervalMs: 820,
    standardLifetimeMs: 1800,
    microLifetimeMs: 1300,
    movingLifetimeMs: 1600,
    decoyLifetimeMs: 1400,
    weights: { standard: 1, micro: 0, moving: 0, decoy: 0 },
  },
  pressure: {
    id: 'pressure',
    label: 'TACTICAL PRESSURE',
    maxActive: 3,
    spawnIntervalMs: 620,
    standardLifetimeMs: 1350,
    microLifetimeMs: 1200,
    movingLifetimeMs: 1550,
    decoyLifetimeMs: 1400,
    weights: { standard: 0.45, micro: 0.22, moving: 0.18, decoy: 0.15 },
  },
  overdrive: {
    id: 'overdrive',
    label: 'CLUTCH OVERDRIVE',
    maxActive: 4,
    spawnIntervalMs: 430,
    standardLifetimeMs: 1050,
    microLifetimeMs: 950,
    movingLifetimeMs: 1250,
    decoyLifetimeMs: 1300,
    weights: { standard: 0.42, micro: 0.26, moving: 0.2, decoy: 0.12 },
  },
};

export function getPhaseForElapsed(elapsedMs: number): PhaseId {
  if (elapsedMs >= 35_000) return 'overdrive';
  if (elapsedMs >= 20_000) return 'pressure';
  return 'calibration';
}

export function getPhaseConfig(phase: PhaseId): PhaseConfig {
  return PHASE_CONFIGS[phase];
}

export function getTargetRadius(kind: TargetKind, inputKind: PointerInputKind): number {
  const touchBoost = inputKind === 'touch' && kind !== 'decoy' ? 8 : 0;
  switch (kind) {
    case 'standard':
      return 36 + touchBoost;
    case 'micro':
      return 22 + touchBoost;
    case 'moving':
      return 30 + touchBoost;
    case 'decoy':
      return 34;
  }
}

function pickTargetKind(phase: PhaseId, existing: readonly Target[], rng: () => number): TargetKind {
  const cfg = PHASE_CONFIGS[phase];
  const hasDecoy = existing.some((t) => t.kind === 'decoy');
  const wStandard = cfg.weights.standard;
  const wMicro = cfg.weights.micro;
  const wMoving = cfg.weights.moving;
  const wDecoy = hasDecoy ? 0 : cfg.weights.decoy;
  const total = wStandard + wMicro + wMoving + wDecoy;
  const roll = rng() * total;
  if (roll < wStandard) return 'standard';
  if (roll < wStandard + wMicro) return 'micro';
  if (roll < wStandard + wMicro + wMoving) return 'moving';
  return 'decoy';
}

export interface SpawnTargetParams {
  id: number;
  elapsedMs: number;
  arena: ArenaBounds;
  existing: readonly Target[];
  inputKind: PointerInputKind;
  rng: () => number;
}

export function spawnTarget(params: SpawnTargetParams): Target | null {
  const { id, elapsedMs, arena, existing, inputKind, rng } = params;
  const phase = getPhaseForElapsed(elapsedMs);
  const cfg = PHASE_CONFIGS[phase];
  const kind = pickTargetKind(phase, existing, rng);
  const radius = getTargetRadius(kind, inputKind);

  const margin = radius + 24;
  const minX = margin;
  const maxX = Math.max(minX + 1, arena.width - margin);
  const minY = margin;
  const maxY = Math.max(minY + 1, arena.height - margin);

  let chosenX = 0;
  let chosenY = 0;
  let placed = false;

  for (let attempt = 0; attempt < 24; attempt++) {
    const x = minX + rng() * (maxX - minX);
    const y = minY + rng() * (maxY - minY);
    const overlaps = existing.some(
      (other) => Math.hypot(x - other.x, y - other.y) < radius + other.radius + 16,
    );
    if (!overlaps) {
      chosenX = x;
      chosenY = y;
      placed = true;
      break;
    }
  }

  if (!placed) return null;

  let vx = 0;
  let vy = 0;
  if (kind === 'moving') {
    const angle = rng() * Math.PI * 2;
    const speed = phase === 'overdrive' ? 210 : 155;
    vx = Math.cos(angle) * speed;
    vy = Math.sin(angle) * speed;
  }

  const lifetimeMs =
    kind === 'standard'
      ? cfg.standardLifetimeMs
      : kind === 'micro'
        ? cfg.microLifetimeMs
        : kind === 'moving'
          ? cfg.movingLifetimeMs
          : cfg.decoyLifetimeMs;

  return {
    id,
    kind,
    x: chosenX,
    y: chosenY,
    vx,
    vy,
    radius,
    spawnedAtMs: elapsedMs,
    lifetimeMs,
    ageMs: 0,
  };
}
