import type { RunResult } from '../engine/types';

export function downloadBoothCardPng(result: RunResult, rank: number): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#060C18');
  bg.addColorStop(1, '#0D223D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle diagonal glow
  const glow = ctx.createRadialGradient(980, 130, 20, 980, 130, 420);
  glow.addColorStop(0, 'rgba(0, 174, 239, 0.25)');
  glow.addColorStop(1, 'rgba(0, 174, 239, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);

  // Grid
  ctx.strokeStyle = 'rgba(0, 174, 239, 0.1)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1200; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 630);
    ctx.stroke();
  }
  for (let y = 0; y <= 630; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }

  // Outer neon frame
  ctx.strokeStyle = '#00AEEF';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 1144, 574);

  // Header
  ctx.fillStyle = '#00AEEF';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('SKYLINE 9 // EVENT BOOTH REFLEX ARENA', 72, 94);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`SEED: ${result.seed}  •  SKY'S THE LIMIT`, 780, 94);

  // Callsign
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 68px system-ui, -apple-system, sans-serif';
  ctx.fillText(result.callsign, 72, 180);

  // Tier pill
  ctx.fillStyle = 'rgba(0, 174, 239, 0.16)';
  ctx.fillRect(72, 206, 390, 48);
  ctx.strokeStyle = '#00AEEF';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 206, 390, 48);
  ctx.fillStyle = '#38BDF8';
  ctx.font = '800 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`TIER: ${result.tier}`, 92, 238);

  // Final Score
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('FINAL SCORE', 72, 320);

  ctx.fillStyle = '#00AEEF';
  ctx.font = '900 108px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(result.score.toLocaleString('en-US'), 72, 426);

  // Metrics
  const metrics = [
    { label: 'BOOTH RANK', value: `#${rank}` },
    { label: 'AVG REACTION', value: `${result.avgReactionMs}ms` },
    { label: 'ACCURACY', value: `${result.accuracy}%` },
    { label: 'BEST STREAK', value: `${result.bestStreak}x` },
  ];
  metrics.forEach((m, i) => {
    const mx = 72 + i * 270;
    ctx.fillStyle = 'rgba(11, 18, 32, 0.9)';
    ctx.fillRect(mx, 468, 245, 96);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, 468, 245, 96);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(m.label, mx + 18, 498);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 34px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(m.value, mx + 18, 544);
  });

  const link = document.createElement('a');
  link.download = `skyline9-${result.callsign.toLowerCase()}-${result.score}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
