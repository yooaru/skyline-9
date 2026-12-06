import './styles/main.css';
import { SoundEngine } from './audio/sfx';
import { BoothLeaderboard } from './booth/leaderboard';
import { GameEngine } from './engine/gameEngine';
import { getDailyBoothSeed, sanitizeSeed } from './engine/rng';
import { CanvasRenderer } from './render/canvasRenderer';
import { UiController } from './ui/uiController';

function bootstrap(): void {
  const params = new URLSearchParams(window.location.search);
  const initialKioskMode = params.get('mode') === 'kiosk';
  const initialSeed = sanitizeSeed(params.get('seed') ?? getDailyBoothSeed());

  const arenaWrap = document.getElementById('arena-wrap') as HTMLElement;
  const canvas = document.getElementById('arena-canvas') as HTMLCanvasElement;

  const rect = arenaWrap.getBoundingClientRect();
  const initialBounds = {
    width: Math.max(320, rect.width || 900),
    height: Math.max(320, rect.height || 540),
  };

  const engine = new GameEngine(initialBounds, initialSeed);
  const leaderboard = new BoothLeaderboard();
  const sound = new SoundEngine();
  const renderer = new CanvasRenderer(canvas);
  renderer.resize(initialBounds.width, initialBounds.height);

  const ui = new UiController(engine, leaderboard, sound, initialKioskMode, initialSeed);

  engine.onEvent((event) => {
    sound.handleEvent(event);
    if (event.type === 'run_end') {
      ui.onRunCompleted(event.result);
    }
  });

  // Responsive canvas sizing
  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        renderer.resize(width, height);
        engine.setArena({ width, height });
      }
    }
  });
  resizeObserver.observe(arenaWrap);

  // Unified pointer input (mouse + touch without double-firing)
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.unlock();
    const isTouch = e.pointerType === 'touch' || window.innerWidth < 768;
    engine.setInputKind(isTouch ? 'touch' : 'mouse');
    const cRect = canvas.getBoundingClientRect();
    const x = e.clientX - cRect.left;
    const y = e.clientY - cRect.top;
    engine.handlePointerDown(x, y);
  });

  // Main 60fps loop
  let lastTs = performance.now();
  const frame = (now: number) => {
    const dtMs = now - lastTs;
    lastTs = now;
    engine.update(dtMs);
    const snapshot = engine.getSnapshot();
    renderer.render(snapshot, now);
    ui.render(snapshot);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

bootstrap();
