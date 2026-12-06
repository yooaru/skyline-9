import type { RunResult, TierRank } from '../engine/types';

export interface LeaderboardEntry {
  id: string;
  callsign: string;
  score: number;
  tier: TierRank;
  accuracy: number;
  avgReactionMs: number;
  seed: string;
  isBenchmark: boolean;
  completedAt: string;
}

const STORAGE_KEY = 'skyline9_booth_leaderboard_v1';
const MAX_ENTRIES = 25;

const PRO_BENCHMARKS: LeaderboardEntry[] = [
  {
    id: 'bench-1',
    callsign: 'STRATOS-9',
    score: 19400,
    tier: 'SKYLINE LEGEND',
    accuracy: 96,
    avgReactionMs: 245,
    seed: 'BENCHMARK',
    isBenchmark: true,
    completedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'bench-2',
    callsign: 'NOVA-CORE',
    score: 14200,
    tier: 'ALL-STAR',
    accuracy: 91,
    avgReactionMs: 298,
    seed: 'BENCHMARK',
    isBenchmark: true,
    completedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'bench-3',
    callsign: 'APEX-DRIFT',
    score: 10300,
    tier: 'PRO',
    accuracy: 88,
    avgReactionMs: 340,
    seed: 'BENCHMARK',
    isBenchmark: true,
    completedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'bench-4',
    callsign: 'VOLT-K9',
    score: 6800,
    tier: 'CHALLENGER',
    accuracy: 83,
    avgReactionMs: 410,
    seed: 'BENCHMARK',
    isBenchmark: true,
    completedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'bench-5',
    callsign: 'PULSE-01',
    score: 3600,
    tier: 'ROOKIE',
    accuracy: 76,
    avgReactionMs: 485,
    seed: 'BENCHMARK',
    isBenchmark: true,
    completedAt: '2026-12-01T00:00:00Z',
  },
];

function sortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.avgReactionMs - b.avgReactionMs;
  });
}

export class BoothLeaderboard {
  private entries: LeaderboardEntry[];
  private storage: Storage | null;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : this.resolveBrowserStorage();
    this.entries = this.load();
  }

  private resolveBrowserStorage(): Storage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  private load(): LeaderboardEntry[] {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return sortEntries(PRO_BENCHMARKS);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return sortEntries(PRO_BENCHMARKS);
      const valid = parsed.filter(
        (x): x is LeaderboardEntry =>
          x &&
          typeof x.id === 'string' &&
          typeof x.callsign === 'string' &&
          typeof x.score === 'number',
      );
      return valid.length > 0 ? sortEntries(valid).slice(0, MAX_ENTRIES) : sortEntries(PRO_BENCHMARKS);
    } catch {
      return sortEntries(PRO_BENCHMARKS);
    }
  }

  private save(): void {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.entries));
    } catch {
      // Silently fall back to in-memory leaderboard when storage is unavailable
    }
  }

  public getEntries(limit?: number): LeaderboardEntry[] {
    return limit ? this.entries.slice(0, limit) : [...this.entries];
  }

  public recordRun(result: RunResult): { entry: LeaderboardEntry; rank: number } {
    const entry: LeaderboardEntry = {
      id: `run-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      callsign: result.callsign,
      score: result.score,
      tier: result.tier,
      accuracy: result.accuracy,
      avgReactionMs: result.avgReactionMs,
      seed: result.seed,
      isBenchmark: false,
      completedAt: result.completedAt,
    };
    this.entries = sortEntries([...this.entries, entry]).slice(0, MAX_ENTRIES);
    this.save();
    const idx = this.entries.findIndex((e) => e.id === entry.id);
    return { entry, rank: idx === -1 ? this.entries.length + 1 : idx + 1 };
  }

  public reset(): void {
    this.entries = sortEntries(PRO_BENCHMARKS);
    this.save();
  }
}
