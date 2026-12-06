import type { SoundEngine } from '../audio/sfx';
import type { BoothLeaderboard } from '../booth/leaderboard';
import { generateBoothQrSvg } from '../booth/qr';
import { downloadBoothCardPng } from '../booth/shareCard';
import type { GameEngine } from '../engine/gameEngine';
import { getDailyBoothSeed, sanitizeSeed } from '../engine/rng';
import { getPhaseConfig } from '../engine/spawner';
import type { GameSnapshot, RunResult } from '../engine/types';

const KIOSK_IDLE_MS = 20_000;
const KIOSK_RESULT_RESET_SEC = 15;

export class UiController {
  private hudTime = document.getElementById('hud-time')!;
  private hudScore = document.getElementById('hud-score')!;
  private hudCombo = document.getElementById('hud-combo')!;
  private hudTelemetry = document.getElementById('hud-telemetry')!;
  private hudPhase = document.getElementById('hud-phase')!;

  private overlayReady = document.getElementById('overlay-ready')!;
  private overlayAttract = document.getElementById('overlay-attract')!;
  private overlayResults = document.getElementById('overlay-results')!;

  private inputCallsign = document.getElementById('input-callsign') as HTMLInputElement;
  private inputSeed = document.getElementById('input-seed') as HTMLInputElement;
  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnBoothMode = document.getElementById('btn-booth-mode') as HTMLButtonElement;
  private btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  private btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;
  private btnNextPlayer = document.getElementById('btn-next-player') as HTMLButtonElement;
  private btnDownloadCard = document.getElementById('btn-download-card') as HTMLButtonElement;
  private btnResetLb = document.getElementById('btn-reset-lb') as HTMLButtonElement;
  private btnCopySeedLink = document.getElementById('btn-copy-seed-link') as HTMLButtonElement;

  private resSeed = document.getElementById('res-seed')!;
  private resCallsign = document.getElementById('res-callsign')!;
  private resTier = document.getElementById('res-tier')!;
  private resScore = document.getElementById('res-score')!;
  private resRank = document.getElementById('res-rank')!;
  private resRt = document.getElementById('res-rt')!;
  private resAcc = document.getElementById('res-acc')!;
  private resStreak = document.getElementById('res-streak')!;
  private resHits = document.getElementById('res-hits')!;
  private kioskResetNote = document.getElementById('kiosk-reset-note')!;

  private lbList = document.getElementById('lb-list')!;
  private qrBox = document.getElementById('qr-box')!;
  private qrSeedPill = document.getElementById('qr-seed-pill')!;

  private kioskMode: boolean;
  private lastScreen = '';
  private lastRecordedRunId: string | null = null;
  private lastResultRank = 1;
  private lastRunResult: RunResult | null = null;
  private idleTimer: number | null = null;
  private resultResetTimer: number | null = null;
  private resultResetSecLeft = KIOSK_RESULT_RESET_SEC;

  constructor(
    private engine: GameEngine,
    private leaderboard: BoothLeaderboard,
    private sound: SoundEngine,
    initialKioskMode: boolean,
    initialSeed: string,
  ) {
    this.kioskMode = initialKioskMode;
    this.inputSeed.value = initialSeed;
    this.bindEvents();
    this.syncBoothModeUi();
    this.renderLeaderboard();
    void this.refreshQr(initialSeed);
    this.scheduleKioskIdle();
  }

  private bindEvents(): void {
    this.btnStart.addEventListener('click', () => {
      this.sound.unlock();
      this.startRunFromInputs();
    });

    this.inputCallsign.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.sound.unlock();
        this.startRunFromInputs();
      }
    });

    this.inputSeed.addEventListener('change', () => {
      const seed = sanitizeSeed(this.inputSeed.value);
      this.inputSeed.value = seed;
      this.engine.setSeed(seed);
      void this.refreshQr(seed);
    });

    this.overlayAttract.addEventListener('pointerdown', () => {
      this.sound.unlock();
      this.engine.returnToReady();
      this.scheduleKioskIdle();
    });

    this.btnBoothMode.addEventListener('click', () => {
      this.kioskMode = !this.kioskMode;
      this.syncBoothModeUi();
      if (this.kioskMode) {
        this.scheduleKioskIdle();
      } else {
        this.clearKioskTimers();
        if (this.engine.getSnapshot().screen === 'attract') {
          this.engine.returnToReady();
        }
      }
    });

    this.btnMute.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      this.btnMute.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
    });

    this.btnPlayAgain.addEventListener('click', () => {
      this.clearResultResetTimer();
      this.sound.unlock();
      this.startRunFromInputs();
    });

    this.btnNextPlayer.addEventListener('click', () => {
      this.resetForNextPlayer();
    });

    this.btnDownloadCard.addEventListener('click', () => {
      this.clearResultResetTimer();
      if (this.lastRunResult) {
        downloadBoothCardPng(this.lastRunResult, this.lastResultRank);
      }
    });

    this.btnResetLb.addEventListener('click', () => {
      this.leaderboard.reset();
      this.lastRecordedRunId = null;
      this.renderLeaderboard();
    });

    this.btnCopySeedLink.addEventListener('click', async () => {
      const url = this.buildSeedUrl(sanitizeSeed(this.inputSeed.value));
      try {
        await navigator.clipboard.writeText(url);
        this.btnCopySeedLink.textContent = 'COPIED!';
        window.setTimeout(() => {
          this.btnCopySeedLink.textContent = 'COPY SEED LINK';
        }, 1500);
      } catch {
        this.btnCopySeedLink.textContent = 'LINK READY IN URL';
      }
    });

    window.addEventListener('pointerdown', () => {
      if (this.kioskMode && this.engine.getSnapshot().screen === 'ready') {
        this.scheduleKioskIdle();
      }
    });
  }

  private startRunFromInputs(): void {
    this.clearKioskTimers();
    const seed = sanitizeSeed(this.inputSeed.value || getDailyBoothSeed());
    this.inputSeed.value = seed;
    void this.refreshQr(seed);
    this.engine.startRun(this.inputCallsign.value, seed);
  }

  private resetForNextPlayer(): void {
    this.clearResultResetTimer();
    this.inputCallsign.value = '';
    this.engine.returnToReady();
    this.inputCallsign.focus();
    this.scheduleKioskIdle();
  }

  private syncBoothModeUi(): void {
    this.btnBoothMode.classList.toggle('active', this.kioskMode);
    this.btnBoothMode.textContent = this.kioskMode ? 'BOOTH MODE: ON' : 'BOOTH MODE';
  }

  private buildSeedUrl(seed: string): string {
    const url = new URL(window.location.href);
    url.searchParams.delete('mode');
    url.searchParams.set('seed', seed);
    return url.toString();
  }

  private async refreshQr(seed: string): Promise<void> {
    this.qrSeedPill.textContent = seed;
    try {
      const svg = await generateBoothQrSvg(this.buildSeedUrl(seed));
      this.qrBox.innerHTML = svg;
    } catch {
      this.qrBox.textContent = seed;
    }
  }

  public onRunCompleted(result: RunResult): void {
    this.lastRunResult = result;
    const { entry, rank } = this.leaderboard.recordRun(result);
    this.lastRecordedRunId = entry.id;
    this.lastResultRank = rank;

    this.resSeed.textContent = `SEED: ${result.seed}`;
    this.resCallsign.textContent = result.callsign;
    this.resTier.textContent = result.tier;
    this.resScore.textContent = result.score.toLocaleString('en-US');
    this.resRank.textContent = `BOOTH RANK #${rank}`;
    this.resRt.textContent = `${result.avgReactionMs}ms`;
    this.resAcc.textContent = `${result.accuracy}%`;
    this.resStreak.textContent = `${result.bestStreak}x`;
    this.resHits.textContent = `${result.positiveHits} / ${result.decoyHits}`;

    this.renderLeaderboard();

    if (this.kioskMode) {
      this.startResultResetCountdown();
    } else {
      this.kioskResetNote.classList.add('hidden');
    }
  }

  public render(snapshot: GameSnapshot): void {
    this.hudTime.textContent = `${(snapshot.remainingMs / 1000).toFixed(1)}s`;
    this.hudScore.textContent = snapshot.score.toLocaleString('en-US');
    const totalMult = snapshot.comboMultiplier * snapshot.overdriveMultiplier;
    this.hudCombo.textContent = `x${totalMult}${snapshot.streak > 0 ? ` (${snapshot.streak})` : ''}`;
    this.hudTelemetry.textContent = `${snapshot.accuracy}% · ${snapshot.avgReactionMs}ms`;

    const phaseCfg = getPhaseConfig(snapshot.phase);
    this.hudPhase.textContent =
      snapshot.phase === 'overdrive' ? `${phaseCfg.label} 2X` : phaseCfg.label;
    this.hudPhase.classList.toggle(
      'overdrive',
      snapshot.screen === 'playing' && snapshot.phase === 'overdrive',
    );

    if (snapshot.screen !== this.lastScreen) {
      this.lastScreen = snapshot.screen;
      this.overlayReady.classList.toggle('hidden', snapshot.screen !== 'ready');
      this.overlayAttract.classList.toggle('hidden', snapshot.screen !== 'attract');
      this.overlayResults.classList.toggle('hidden', snapshot.screen !== 'results');
    }
  }

  private renderLeaderboard(): void {
    const entries = this.leaderboard.getEntries(8);
    this.lbList.innerHTML = '';
    entries.forEach((entry, index) => {
      const li = document.createElement('li');
      li.className = `lb-item${entry.id === this.lastRecordedRunId ? ' highlight' : ''}`;

      const rankSpan = document.createElement('span');
      rankSpan.className = 'lb-rank';
      rankSpan.textContent = `#${index + 1}`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'lb-name';
      nameSpan.textContent = entry.callsign;
      if (entry.isBenchmark) {
        const tag = document.createElement('span');
        tag.className = 'lb-tag';
        tag.textContent = 'PRO';
        nameSpan.appendChild(tag);
      }

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'lb-score';
      scoreSpan.textContent = entry.score.toLocaleString('en-US');

      li.append(rankSpan, nameSpan, scoreSpan);
      this.lbList.appendChild(li);
    });
  }

  private scheduleKioskIdle(): void {
    this.clearIdleTimer();
    if (!this.kioskMode) return;
    this.idleTimer = window.setTimeout(() => {
      if (this.kioskMode && this.engine.getSnapshot().screen === 'ready') {
        this.engine.enterAttract();
      }
    }, KIOSK_IDLE_MS);
  }

  private startResultResetCountdown(): void {
    this.clearResultResetTimer();
    this.resultResetSecLeft = KIOSK_RESULT_RESET_SEC;
    this.kioskResetNote.classList.remove('hidden');
    this.kioskResetNote.textContent = `Booth auto-reset for next player in ${this.resultResetSecLeft}s...`;
    this.resultResetTimer = window.setInterval(() => {
      this.resultResetSecLeft -= 1;
      if (this.resultResetSecLeft <= 0) {
        this.resetForNextPlayer();
      } else {
        this.kioskResetNote.textContent = `Booth auto-reset for next player in ${this.resultResetSecLeft}s...`;
      }
    }, 1000);
  }

  private clearIdleTimer(): void {
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private clearResultResetTimer(): void {
    if (this.resultResetTimer !== null) {
      window.clearInterval(this.resultResetTimer);
      this.resultResetTimer = null;
    }
    this.kioskResetNote.classList.add('hidden');
  }

  private clearKioskTimers(): void {
    this.clearIdleTimer();
    this.clearResultResetTimer();
  }
}
