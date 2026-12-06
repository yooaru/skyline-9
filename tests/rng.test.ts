import { describe, expect, it } from 'vitest';
import { createRng, getDailyBoothSeed, sanitizeSeed } from '../src/engine/rng';

describe('seeded rng', () => {
  it('produces identical sequence for the same seed', () => {
    const a = createRng('C9-20261206');
    const b = createRng('C9-20261206');
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('produces distinct sequences for different seeds', () => {
    const a = createRng('C9-20261206');
    const b = createRng('C9-20261207');
    expect(a()).not.toEqual(b());
  });

  it('formats daily booth seed as C9-YYYYMMDD in UTC', () => {
    expect(getDailyBoothSeed(new Date('2026-12-06T08:00:00Z'))).toBe('C9-20261206');
  });

  it('sanitizes invalid or empty seeds back to daily seed', () => {
    const date = new Date('2026-12-06T08:00:00Z');
    expect(sanitizeSeed('', date)).toBe('C9-20261206');
    expect(sanitizeSeed('  c9-final!@#  ', date)).toBe('C9-FINAL');
  });
});
