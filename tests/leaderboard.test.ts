import { describe, expect, it } from 'vitest';
import { BoothLeaderboard } from '../src/booth/leaderboard';
import type { RunResult } from '../src/engine/types';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  key(i: number) {
    return Array.from(this.map.keys())[i] ?? null;
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
}

describe('BoothLeaderboard', () => {
  it('seeds 5 pro benchmarks sorted descending by score', () => {
    const lb = new BoothLeaderboard(new MemoryStorage());
    const entries = lb.getEntries();
    expect(entries.length).toBe(5);
    expect(entries[0].score).toBeGreaterThanOrEqual(entries[1].score);
    expect(entries.every((e) => e.isBenchmark)).toBe(true);
  });

  it('inserts player run in sorted rank order and persists to storage', () => {
    const storage = new MemoryStorage();
    const lb = new BoothLeaderboard(storage);
    const run: RunResult = {
      callsign: 'YOOARU',
      seed: 'C9-20261206',
      score: 14500,
      tier: 'ALL-STAR',
      accuracy: 92,
      avgReactionMs: 312,
      bestStreak: 16,
      positiveHits: 38,
      decoyHits: 0,
      completedAt: '2026-12-06T08:00:00Z',
    };
    const { entry, rank } = lb.recordRun(run);
    expect(rank).toBeLessThanOrEqual(3);
    expect(entry.isBenchmark).toBe(false);

    const lb2 = new BoothLeaderboard(storage);
    expect(lb2.getEntries().some((e) => e.callsign === 'YOOARU' && e.score === 14500)).toBe(true);
  });

  it('recovers gracefully from corrupt storage JSON', () => {
    const storage = new MemoryStorage();
    storage.setItem('skyline9_booth_leaderboard_v1', '{not valid json');
    const lb = new BoothLeaderboard(storage);
    expect(lb.getEntries().length).toBe(5);
  });
});
