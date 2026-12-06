import { describe, expect, it } from 'vitest';
import { GameEngine } from '../src/engine/gameEngine';
import type { EngineEvent } from '../src/engine/types';

describe('GameEngine', () => {
  it('transitions ready -> countdown -> playing -> results and emits run_end', () => {
    const engine = new GameEngine({ width: 900, height: 600 }, 'C9-TEST');
    const events: EngineEvent[] = [];
    engine.onEvent((e) => events.push(e));

    expect(engine.getSnapshot().screen).toBe('ready');

    engine.startRun('CLOUDY', 'C9-TEST');
    expect(engine.getSnapshot().screen).toBe('countdown');
    expect(engine.getSnapshot().countdownValue).toBe(3);

    for (let i = 0; i < 18; i++) engine.update(100);
    expect(engine.getSnapshot().screen).toBe('playing');

    for (let i = 0; i < 450; i++) engine.update(100);
    const snap = engine.getSnapshot();
    expect(snap.screen).toBe('results');
    expect(snap.lastResult?.callsign).toBe('CLOUDY');
    expect(events.some((e) => e.type === 'run_end')).toBe(true);
    expect(events.some((e) => e.type === 'phase_change' && e.phase === 'overdrive')).toBe(true);
  });

  it('scores a positive target hit, increments streak, and records reaction time', () => {
    const engine = new GameEngine({ width: 900, height: 600 }, 'C9-HIT');
    engine.startRun('PILOT', 'C9-HIT');
    for (let i = 0; i < 19; i++) engine.update(100);

    const before = engine.getSnapshot();
    expect(before.targets.length).toBeGreaterThan(0);
    const target = before.targets[0];

    engine.handlePointerDown(target.x, target.y);
    const after = engine.getSnapshot();
    expect(after.score).toBeGreaterThan(0);
    expect(after.streak).toBe(1);
    expect(after.accuracy).toBe(100);
    expect(after.targets.find((t) => t.id === target.id)).toBeUndefined();
  });

  it('resets streak on empty arena miss', () => {
    const engine = new GameEngine({ width: 900, height: 600 }, 'C9-MISS');
    engine.startRun('PILOT', 'C9-MISS');
    for (let i = 0; i < 19; i++) engine.update(100);
    const t = engine.getSnapshot().targets[0];
    engine.handlePointerDown(t.x, t.y);
    expect(engine.getSnapshot().streak).toBe(1);

    engine.handlePointerDown(2, 2);
    expect(engine.getSnapshot().streak).toBe(0);
    expect(engine.getSnapshot().accuracy).toBe(50);
  });

  it('clamps huge dt spikes to 100ms so background tabs never skip the run', () => {
    const engine = new GameEngine({ width: 900, height: 600 }, 'C9-CLAMP');
    engine.startRun('PILOT', 'C9-CLAMP');
    for (let i = 0; i < 18; i++) engine.update(100);
    engine.update(60_000);
    expect(engine.getSnapshot().elapsedMs).toBeLessThanOrEqual(100);
    expect(engine.getSnapshot().screen).toBe('playing');
  });
});
