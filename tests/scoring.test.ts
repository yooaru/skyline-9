import { describe, expect, it } from 'vitest';
import {
  applyDecoyPenalty,
  calculateAccuracy,
  calculateAvgReactionMs,
  calculateHitPoints,
  getComboMultiplier,
  getOverdriveMultiplier,
  getTierRank,
} from '../src/engine/scoring';

describe('scoring', () => {
  it('computes combo multipliers at streak thresholds 1/5/10/18', () => {
    expect(getComboMultiplier(1)).toBe(1);
    expect(getComboMultiplier(4)).toBe(1);
    expect(getComboMultiplier(5)).toBe(2);
    expect(getComboMultiplier(9)).toBe(2);
    expect(getComboMultiplier(10)).toBe(3);
    expect(getComboMultiplier(17)).toBe(3);
    expect(getComboMultiplier(18)).toBe(4);
  });

  it('applies 2x overdrive multiplier only in overdrive phase', () => {
    expect(getOverdriveMultiplier('calibration')).toBe(1);
    expect(getOverdriveMultiplier('pressure')).toBe(1);
    expect(getOverdriveMultiplier('overdrive')).toBe(2);
  });

  it('calculates hit points with speed bonus, combo, and overdrive', () => {
    expect(calculateHitPoints('standard', 0, 1800, 1, 'calibration')).toBe(200);
    expect(calculateHitPoints('micro', 500, 1000, 6, 'overdrive')).toBe(1080);
    expect(calculateHitPoints('moving', 2000, 1500, 1, 'pressure')).toBe(180);
  });

  it('floors score at 0 on decoy penalty', () => {
    expect(applyDecoyPenalty(500)).toBe(350);
    expect(applyDecoyPenalty(100)).toBe(0);
  });

  it('calculates accuracy and average reaction time safely', () => {
    expect(calculateAccuracy(0, 0, 0)).toBe(0);
    expect(calculateAccuracy(8, 1, 1)).toBe(80);
    expect(calculateAvgReactionMs([])).toBe(0);
    expect(calculateAvgReactionMs([200, 300, 250])).toBe(250);
  });

  it('assigns tier ranks across exact boundaries', () => {
    expect(getTierRank(0)).toBe('ROOKIE');
    expect(getTierRank(3999)).toBe('ROOKIE');
    expect(getTierRank(4000)).toBe('CHALLENGER');
    expect(getTierRank(8000)).toBe('PRO');
    expect(getTierRank(13000)).toBe('ALL-STAR');
    expect(getTierRank(19000)).toBe('SKYLINE LEGEND');
  });
});
