import { createRng, getDailyBoothSeed, sanitizeSeed } from './rng';
import {
  applyDecoyPenalty,
  calculateAccuracy,
  calculateAvgReactionMs,
  calculateHitPoints,
  DECOY_PENALTY,
  getComboMultiplier,
  getOverdriveMultiplier,
  getTierRank,
} from './scoring';
import { getPhaseConfig, getPhaseForElapsed, ROUND_DURATION_MS, spawnTarget } from './spawner';
import type {
  ArenaBounds,
  EngineEvent,
  FloatingText,
  GameScreen,
  GameSnapshot,
  Particle,
  PhaseId,
  PointerInputKind,
  RunResult,
  RunStats,
  Target,
} from './types';

const COUNTDOWN_STEP_MS = 600;
const COUNTDOWN_TOTAL_MS = COUNTDOWN_STEP_MS * 3;
const MAX_DT_MS = 100;

type EventListener = (event: EngineEvent) => void;

function sanitizeCallsign(raw?: string): string {
  const cleaned = (raw ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
  return cleaned.length > 0 ? cleaned : 'AGENT-9';
}

export class GameEngine {
  private screen: GameScreen = 'ready';
  private arena: ArenaBounds;
  private inputKind: PointerInputKind = 'mouse';
  private seed: string;
  private callsign = 'AGENT-9';
  private rng: () => number;

  private countdownRemainingMs = 0;
  private lastCountdownTick = 0;
  private elapsedMs = 0;
  private phase: PhaseId = 'calibration';
  private spawnCooldownMs = 0;
  private nextTargetId = 1;

  private targets: Target[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private shakeMs = 0;
  private flashColor: string | null = null;
  private flashAlpha = 0;

  private stats: RunStats = this.emptyStats();
  private lastResult: RunResult | null = null;
  private listeners = new Set<EventListener>();

  constructor(arena: ArenaBounds, initialSeed?: string) {
    this.arena = { width: Math.max(320, arena.width), height: Math.max(320, arena.height) };
    this.seed = sanitizeSeed(initialSeed ?? getDailyBoothSeed());
    this.rng = createRng(this.seed);
  }

  private emptyStats(): RunStats {
    return {
      score: 0,
      streak: 0,
      bestStreak: 0,
      positiveHits: 0,
      decoyHits: 0,
      emptyMisses: 0,
      expiredMisses: 0,
      reactionTimesMs: [],
    };
  }

  public onEvent(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: EngineEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  public setArena(bounds: ArenaBounds): void {
    this.arena = {
      width: Math.max(320, bounds.width),
      height: Math.max(320, bounds.height),
    };
    for (const t of this.targets) {
      const pad = t.radius + 20;
      t.x = Math.min(Math.max(t.x, pad), Math.max(pad, this.arena.width - pad));
      t.y = Math.min(Math.max(t.y, pad), Math.max(pad, this.arena.height - pad));
    }
  }

  public setInputKind(kind: PointerInputKind): void {
    this.inputKind = kind;
  }

  public setSeed(seed: string): void {
    this.seed = sanitizeSeed(seed);
  }

  public enterAttract(): void {
    this.screen = 'attract';
    this.targets = [];
    this.particles = [];
    this.floatingTexts = [];
    this.spawnCooldownMs = 0;
    this.rng = createRng(`${this.seed}-ATTRACT`);
  }

  public returnToReady(): void {
    this.screen = 'ready';
    this.targets = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shakeMs = 0;
    this.flashAlpha = 0;
  }

  public startRun(callsign?: string, seed?: string): void {
    this.callsign = sanitizeCallsign(callsign ?? this.callsign);
    if (seed !== undefined) {
      this.seed = sanitizeSeed(seed);
    }
    this.rng = createRng(this.seed);
    this.stats = this.emptyStats();
    this.lastResult = null;
    this.targets = [];
    this.particles = [];
    this.floatingTexts = [];
    this.elapsedMs = 0;
    this.phase = 'calibration';
    this.spawnCooldownMs = 0;
    this.nextTargetId = 1;
    this.shakeMs = 0;
    this.flashColor = null;
    this.flashAlpha = 0;

    this.screen = 'countdown';
    this.countdownRemainingMs = COUNTDOWN_TOTAL_MS;
    this.lastCountdownTick = 3;
    this.emit({ type: 'countdown_tick', value: 3 });
  }

  public update(rawDtMs: number): void {
    const dtMs = Math.max(0, Math.min(MAX_DT_MS, rawDtMs));
    this.updateEffects(dtMs);

    if (this.screen === 'attract') {
      this.updateAttract(dtMs);
      return;
    }

    if (this.screen === 'countdown') {
      this.countdownRemainingMs -= dtMs;
      if (this.countdownRemainingMs <= 0) {
        this.screen = 'playing';
        this.spawnNextTarget();
        return;
      }
      const tick = Math.ceil(this.countdownRemainingMs / COUNTDOWN_STEP_MS);
      if (tick !== this.lastCountdownTick && tick >= 1) {
        this.lastCountdownTick = tick;
        this.emit({ type: 'countdown_tick', value: tick });
      }
      return;
    }

    if (this.screen !== 'playing') return;

    this.elapsedMs += dtMs;
    const nextPhase = getPhaseForElapsed(this.elapsedMs);
    if (nextPhase !== this.phase) {
      this.phase = nextPhase;
      this.emit({ type: 'phase_change', phase: nextPhase });
      if (nextPhase === 'overdrive') {
        this.flashColor = '#00AEEF';
        this.flashAlpha = 0.28;
        this.shakeMs = 180;
      }
    }

    const survivors: Target[] = [];
    for (const target of this.targets) {
      target.ageMs += dtMs;
      if (target.vx !== 0 || target.vy !== 0) {
        target.x += (target.vx * dtMs) / 1000;
        target.y += (target.vy * dtMs) / 1000;
        const pad = target.radius + 16;
        if (target.x < pad) {
          target.x = pad;
          target.vx = Math.abs(target.vx);
        } else if (target.x > this.arena.width - pad) {
          target.x = this.arena.width - pad;
          target.vx = -Math.abs(target.vx);
        }
        if (target.y < pad) {
          target.y = pad;
          target.vy = Math.abs(target.vy);
        } else if (target.y > this.arena.height - pad) {
          target.y = this.arena.height - pad;
          target.vy = -Math.abs(target.vy);
        }
      }

      if (target.ageMs >= target.lifetimeMs) {
        if (target.kind !== 'decoy') {
          this.stats.streak = 0;
          this.stats.expiredMisses += 1;
          this.emit({ type: 'miss', reason: 'timeout' });
        }
      } else {
        survivors.push(target);
      }
    }
    this.targets = survivors;

    if (this.elapsedMs >= ROUND_DURATION_MS) {
      this.finishRun();
      return;
    }

    const phaseCfg = getPhaseConfig(this.phase);
    this.spawnCooldownMs -= dtMs;
    const positiveCount = this.targets.filter((t) => t.kind !== 'decoy').length;
    if (
      (positiveCount === 0 && this.targets.length < phaseCfg.maxActive) ||
      (this.spawnCooldownMs <= 0 && this.targets.length < phaseCfg.maxActive)
    ) {
      this.spawnNextTarget();
    }
  }

  private updateAttract(dtMs: number): void {
    this.spawnCooldownMs -= dtMs;
    const nextTargets: Target[] = [];
    for (const t of this.targets) {
      t.ageMs += dtMs;
      t.x += (t.vx * dtMs) / 1000;
      t.y += (t.vy * dtMs) / 1000;
      if (t.ageMs >= t.lifetimeMs * 0.68) {
        this.spawnParticles(t.x, t.y, t.kind === 'decoy' ? '#FF3B5C' : '#00AEEF', 10);
      } else {
        nextTargets.push(t);
      }
    }
    this.targets = nextTargets;
    if (this.spawnCooldownMs <= 0 && this.targets.length < 3) {
      const demoTarget = spawnTarget({
        id: this.nextTargetId++,
        elapsedMs: 25_000,
        arena: this.arena,
        existing: this.targets,
        inputKind: 'mouse',
        rng: this.rng,
      });
      if (demoTarget) this.targets.push(demoTarget);
      this.spawnCooldownMs = 680;
    }
  }

  private spawnNextTarget(): void {
    const target = spawnTarget({
      id: this.nextTargetId++,
      elapsedMs: this.elapsedMs,
      arena: this.arena,
      existing: this.targets,
      inputKind: this.inputKind,
      rng: this.rng,
    });
    if (target) {
      this.targets.push(target);
    }
    this.spawnCooldownMs = getPhaseConfig(this.phase).spawnIntervalMs;
  }

  public handlePointerDown(x: number, y: number): void {
    if (this.screen !== 'playing') return;

    let hitIndex = -1;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const dist = Math.hypot(x - t.x, y - t.y);
      if (dist <= t.radius) {
        hitIndex = i;
        break;
      }
    }

    if (hitIndex === -1) {
      this.stats.streak = 0;
      this.stats.emptyMisses += 1;
      this.floatingTexts.push({
        x,
        y,
        text: 'MISS',
        color: '#64748B',
        ageMs: 0,
        lifetimeMs: 420,
      });
      this.emit({ type: 'miss', reason: 'empty_click' });
      return;
    }

    const [hit] = this.targets.splice(hitIndex, 1);

    if (hit.kind === 'decoy') {
      this.stats.score = applyDecoyPenalty(this.stats.score);
      this.stats.streak = 0;
      this.stats.decoyHits += 1;
      this.shakeMs = 240;
      this.flashColor = '#FF3B5C';
      this.flashAlpha = 0.35;
      this.spawnParticles(hit.x, hit.y, '#FF3B5C', 18);
      this.floatingTexts.push({
        x: hit.x,
        y: hit.y,
        text: `-${DECOY_PENALTY}`,
        subtext: 'DECOY!',
        color: '#FF3B5C',
        ageMs: 0,
        lifetimeMs: 750,
      });
      this.emit({ type: 'decoy_hit', penalty: DECOY_PENALTY });
      return;
    }

    const rtMs = Math.max(1, Math.round(hit.ageMs));
    this.stats.positiveHits += 1;
    this.stats.streak += 1;
    this.stats.bestStreak = Math.max(this.stats.bestStreak, this.stats.streak);
    this.stats.reactionTimesMs.push(rtMs);

    const points = calculateHitPoints(hit.kind, rtMs, hit.lifetimeMs, this.stats.streak, this.phase);
    const multiplier = getComboMultiplier(this.stats.streak) * getOverdriveMultiplier(this.phase);
    this.stats.score += points;

    const color = hit.kind === 'micro' ? '#F8FAFC' : hit.kind === 'moving' ? '#38BDF8' : '#00AEEF';
    this.spawnParticles(hit.x, hit.y, color, hit.kind === 'micro' ? 18 : 13);
    if (this.stats.streak >= 10 || hit.kind === 'micro') {
      this.shakeMs = Math.max(this.shakeMs, 90);
    }
    this.floatingTexts.push({
      x: hit.x,
      y: hit.y - 8,
      text: `+${points}`,
      subtext: `${rtMs}ms`,
      color,
      ageMs: 0,
      lifetimeMs: 650,
    });

    this.emit({
      type: 'hit',
      kind: hit.kind,
      points,
      rtMs,
      streak: this.stats.streak,
      multiplier,
    });

    if (this.targets.filter((t) => t.kind !== 'decoy').length === 0) {
      this.spawnNextTarget();
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (this.rng() - 0.5) * 0.4;
      const speed = 90 + this.rng() * 220;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 2.5 + this.rng() * 3.5,
        ageMs: 0,
        lifetimeMs: 320 + this.rng() * 240,
      });
    }
  }

  private updateEffects(dtMs: number): void {
    if (this.shakeMs > 0) this.shakeMs = Math.max(0, this.shakeMs - dtMs);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dtMs / 700);

    const nextParticles: Particle[] = [];
    for (const p of this.particles) {
      p.ageMs += dtMs;
      if (p.ageMs < p.lifetimeMs) {
        p.x += (p.vx * dtMs) / 1000;
        p.y += (p.vy * dtMs) / 1000;
        p.vx *= 0.94;
        p.vy *= 0.94;
        nextParticles.push(p);
      }
    }
    this.particles = nextParticles;

    const nextTexts: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.ageMs += dtMs;
      if (ft.ageMs < ft.lifetimeMs) {
        ft.y -= (48 * dtMs) / 1000;
        nextTexts.push(ft);
      }
    }
    this.floatingTexts = nextTexts;
  }

  private finishRun(): void {
    this.screen = 'results';
    this.targets = [];
    const result: RunResult = {
      callsign: this.callsign,
      seed: this.seed,
      score: this.stats.score,
      tier: getTierRank(this.stats.score),
      accuracy: calculateAccuracy(
        this.stats.positiveHits,
        this.stats.emptyMisses,
        this.stats.decoyHits,
      ),
      avgReactionMs: calculateAvgReactionMs(this.stats.reactionTimesMs),
      bestStreak: this.stats.bestStreak,
      positiveHits: this.stats.positiveHits,
      decoyHits: this.stats.decoyHits,
      completedAt: new Date().toISOString(),
    };
    this.lastResult = result;
    this.emit({ type: 'run_end', result });
  }

  public getSnapshot(): GameSnapshot {
    const accuracy = calculateAccuracy(
      this.stats.positiveHits,
      this.stats.emptyMisses,
      this.stats.decoyHits,
    );
    const avgReactionMs = calculateAvgReactionMs(this.stats.reactionTimesMs);
    return {
      screen: this.screen,
      seed: this.seed,
      callsign: this.callsign,
      phase: this.phase,
      elapsedMs: Math.min(this.elapsedMs, ROUND_DURATION_MS),
      remainingMs: Math.max(0, ROUND_DURATION_MS - this.elapsedMs),
      countdownValue: Math.max(0, Math.ceil(this.countdownRemainingMs / COUNTDOWN_STEP_MS)),
      score: this.stats.score,
      streak: this.stats.streak,
      bestStreak: this.stats.bestStreak,
      comboMultiplier: getComboMultiplier(this.stats.streak),
      overdriveMultiplier: getOverdriveMultiplier(this.phase),
      accuracy,
      avgReactionMs,
      targets: this.targets,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      shakeMs: this.shakeMs,
      flashColor: this.flashColor,
      flashAlpha: this.flashAlpha,
      arena: this.arena,
      lastResult: this.lastResult,
    };
  }
}
