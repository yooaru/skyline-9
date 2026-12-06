import type { GameSnapshot, Target } from '../engine/types';

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 900;
  private height = 560;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(320, Math.floor(width));
    this.height = Math.max(320, Math.floor(height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  public render(snapshot: GameSnapshot, nowMs: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle screen shake
    if (snapshot.shakeMs > 0) {
      const mag = Math.min(7, (snapshot.shakeMs / 220) * 7);
      const sx = (Math.sin(nowMs * 0.09) + Math.cos(nowMs * 0.13)) * 0.5 * mag;
      const sy = (Math.cos(nowMs * 0.11) - Math.sin(nowMs * 0.07)) * 0.5 * mag;
      ctx.translate(sx, sy);
    }

    this.drawBackground(snapshot, nowMs);

    for (const target of snapshot.targets) {
      this.drawTarget(target, nowMs);
    }

    this.drawParticles(snapshot);
    this.drawFloatingTexts(snapshot);

    if (snapshot.screen === 'countdown' && snapshot.countdownValue > 0) {
      this.drawCountdown(snapshot.countdownValue);
    }

    if (snapshot.flashAlpha > 0 && snapshot.flashColor) {
      ctx.fillStyle = snapshot.flashColor;
      ctx.globalAlpha = snapshot.flashAlpha;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawBackground(snapshot: GameSnapshot, nowMs: number): void {
    const ctx = this.ctx;
    const isOverdrive = snapshot.screen === 'playing' && snapshot.phase === 'overdrive';

    const grad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.75,
    );
    grad.addColorStop(0, isOverdrive ? '#0B2340' : '#0A1629');
    grad.addColorStop(1, '#050A14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Tactical cyber grid
    const spacing = 48;
    ctx.strokeStyle = isOverdrive ? 'rgba(0, 174, 239, 0.16)' : 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = spacing / 2; x < this.width; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = spacing / 2; y < this.height; y += spacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Center watermark reticle
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;
    ctx.strokeStyle = 'rgba(0, 174, 239, 0.09)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.stroke();

    // Overdrive pulsing arena border
    if (isOverdrive) {
      const pulse = 0.45 + 0.4 * Math.sin(nowMs * 0.014);
      ctx.strokeStyle = `rgba(0, 174, 239, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, this.width - 6, this.height - 6);
    }
  }

  private drawTarget(t: Target, nowMs: number): void {
    const ctx = this.ctx;
    const progress = Math.min(1, t.ageMs / Math.max(1, t.lifetimeMs));
    const remaining = 1 - progress;
    const popScale = t.ageMs < 90 ? 0.55 + (t.ageMs / 90) * 0.45 : 1;
    const r = t.radius * popScale;

    ctx.save();
    ctx.translate(t.x, t.y);

    if (t.kind === 'decoy') {
      // Crimson warning octagon with X
      const pulse = 0.85 + 0.15 * Math.sin(nowMs * 0.025);
      ctx.shadowColor = '#FF3B5C';
      ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(255, 59, 92, ${(0.22 * pulse).toFixed(3)})`;
      ctx.strokeStyle = '#FF3B5C';
      ctx.lineWidth = 3;

      ctx.beginPath();
      const sides = 8;
      for (let i = 0; i < sides; i++) {
        const ang = (Math.PI * 2 * i) / sides + Math.PI / 8;
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // X glyph
      const arm = r * 0.42;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-arm, -arm);
      ctx.lineTo(arm, arm);
      ctx.moveTo(arm, -arm);
      ctx.lineTo(-arm, arm);
      ctx.stroke();

      ctx.restore();
      return;
    }

    const accent =
      t.kind === 'micro' ? '#F8FAFC' : t.kind === 'moving' ? '#38BDF8' : '#00AEEF';

    // Motion trail for moving orbs
    if (t.kind === 'moving' && (t.vx !== 0 || t.vy !== 0)) {
      const mag = Math.hypot(t.vx, t.vy) || 1;
      const tx = -(t.vx / mag) * r * 1.45;
      const ty = -(t.vy / mag) * r * 1.45;
      const trail = ctx.createLinearGradient(0, 0, tx, ty);
      trail.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      trail.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = r * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    // Outer glow disc
    ctx.shadowColor = accent;
    ctx.shadowBlur = t.kind === 'micro' ? 20 : 14;
    ctx.fillStyle =
      t.kind === 'micro' ? 'rgba(248, 250, 252, 0.22)' : 'rgba(0, 174, 239, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Countdown arc ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = t.kind === 'micro' ? 3.5 : 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining);
    ctx.stroke();

    // Inner core
    ctx.shadowBlur = 0;
    ctx.fillStyle = accent;
    if (t.kind === 'micro') {
      // Diamond core
      const d = r * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, -d);
      ctx.lineTo(d, 0);
      ctx.lineTo(0, d);
      ctx.lineTo(-d, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();

      // Precision crosshair ticks
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.lineWidth = 1.5;
      const inner = r * 0.42;
      const outer = r * 0.72;
      ctx.beginPath();
      ctx.moveTo(-outer, 0);
      ctx.lineTo(-inner, 0);
      ctx.moveTo(inner, 0);
      ctx.lineTo(outer, 0);
      ctx.moveTo(0, -outer);
      ctx.lineTo(0, -inner);
      ctx.moveTo(0, inner);
      ctx.lineTo(0, outer);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(snapshot: GameSnapshot): void {
    const ctx = this.ctx;
    for (const p of snapshot.particles) {
      const alpha = Math.max(0, 1 - p.ageMs / p.lifetimeMs);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawFloatingTexts(snapshot: GameSnapshot): void {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    for (const ft of snapshot.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.ageMs / ft.lifetimeMs);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ft.color;
      ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(ft.text, ft.x, ft.y);
      if (ft.subtext) {
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(ft.subtext, ft.x, ft.y + 15);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawCountdown(value: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#00AEEF';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '900 112px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(String(value), this.width * 0.5, this.height * 0.48);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('LOCK IN — AVOID RED DECOYS', this.width * 0.5, this.height * 0.48 + 78);
    ctx.restore();
  }
}
