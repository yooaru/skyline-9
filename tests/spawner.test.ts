import { describe, expect, it } from 'vitest';
import { createRng } from '../src/engine/rng';
import { getPhaseForElapsed, getTargetRadius, spawnTarget } from '../src/engine/spawner';
import type { Target } from '../src/engine/types';

describe('spawner', () => {
  it('maps elapsed time to calibration, pressure, and overdrive phases', () => {
    expect(getPhaseForElapsed(0)).toBe('calibration');
    expect(getPhaseForElapsed(19999)).toBe('calibration');
    expect(getPhaseForElapsed(20000)).toBe('pressure');
    expect(getPhaseForElapsed(34999)).toBe('pressure');
    expect(getPhaseForElapsed(35000)).toBe('overdrive');
    expect(getPhaseForElapsed(45000)).toBe('overdrive');
  });

  it('gives touch input +8px radius on positive targets but keeps decoy at 34px', () => {
    expect(getTargetRadius('standard', 'mouse')).toBe(36);
    expect(getTargetRadius('standard', 'touch')).toBe(44);
    expect(getTargetRadius('micro', 'touch')).toBe(30);
    expect(getTargetRadius('decoy', 'mouse')).toBe(34);
    expect(getTargetRadius('decoy', 'touch')).toBe(34);
  });

  it('only spawns standard targets during calibration', () => {
    const rng = createRng('CALIBRATION-TEST');
    for (let i = 0; i < 20; i++) {
      const t = spawnTarget({
        id: i + 1,
        elapsedMs: 5000,
        arena: { width: 800, height: 500 },
        existing: [],
        inputKind: 'mouse',
        rng,
      });
      expect(t?.kind).toBe('standard');
    }
  });

  it('spawns non-overlapping targets inside safe arena bounds', () => {
    const rng = createRng('OVERLAP-TEST');
    const existing: Target[] = [];
    const arena = { width: 800, height: 500 };

    for (let i = 0; i < 6; i++) {
      const t = spawnTarget({
        id: i + 1,
        elapsedMs: 25000,
        arena,
        existing,
        inputKind: 'mouse',
        rng,
      });
      expect(t).not.toBeNull();
      if (!t) continue;
      expect(t.x).toBeGreaterThanOrEqual(t.radius + 20);
      expect(t.x).toBeLessThanOrEqual(arena.width - t.radius - 20);
      expect(t.y).toBeGreaterThanOrEqual(t.radius + 20);
      expect(t.y).toBeLessThanOrEqual(arena.height - t.radius - 20);
      for (const other of existing) {
        const dist = Math.hypot(t.x - other.x, t.y - other.y);
        expect(dist).toBeGreaterThanOrEqual(t.radius + other.radius + 14);
      }
      existing.push(t);
    }
  });
});
