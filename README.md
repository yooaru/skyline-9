# SKYLINE 9 — Cloud9 Event Booth Reflex Arena

> Built for **Cloud9 x JetBrains: Sky's The Limit Hackathon 2026** (Category 3: Event Mini Game)

**SKYLINE 9** is a zero-friction, 45-second cyber-tactical esports reflex mini-game engineered for Cloud9 live event booths (LCS, VCT, conventions) and instant mobile queue play via QR scan.

## Highlights

- **45-Second 3-Phase Arcade Loop:**
  - `0–20s` **CALIBRATION**: Fast-learn standard pulse targets.
  - `20–35s` **TACTICAL PRESSURE**: Introduces high-value **Micro Nodes** (`+220`), drifting **Moving Orbs** (`+180`), and crimson **Decoy Flashes** (`-150` + streak reset — do not click).
  - `35–45s` **CLUTCH OVERDRIVE**: Final 10 seconds trigger a global `2x` multiplier (stacking up to `x8` with combo streaks), pulsing arena border, and heightened procedural audio.
- **Built for Live Event Booths (`?mode=kiosk`):**
  - **Zero login, zero backend, zero external API calls** — instant load and immune to venue Wi-Fi drops.
  - **Attract Mode**: Auto-launches animated background gameplay after 20 seconds of inactivity to pull passing fans in.
  - **Offline Queue QR Code**: Generates a local SVG QR code tied to a deterministic **Daily Booth Seed** (`?seed=C9-YYYYMMDD`) so fans in line scan and play the exact same target sequence on their phones.
  - **Instant Reset**: One-click `NEXT PLAYER` plus a 15-second kiosk auto-reset countdown.
- **Shareable Booth Result Card (PNG):** Downloads a `1200×630` esports scorecard with Callsign, Final Score, Tier (`ROOKIE` → `SKYLINE LEGEND`), Booth Rank, Avg Reaction (`ms`), Accuracy (`%`), and Best Streak.
- **100% Original IP & Assets:** Every graphic, procedural Web Audio SFX, and icon is generated natively with Canvas 2D and Web Audio API.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` for Standard Play Mode, or `http://localhost:5173/?mode=kiosk` for Event Booth Kiosk Mode.

### Scripts

- `npm run dev` — Start local Vite dev server
- `npm run test` — Run Vitest unit test suite (`rng`, `scoring`, `spawner`, `gameEngine`, `leaderboard`)
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm run build` — Typecheck and emit production static bundle into `dist/`

## Architecture

```text
src/
├── engine/      # Pure, DOM-free TypeScript game logic (100% unit-tested in Node)
│   ├── types.ts
│   ├── rng.ts           # Deterministic mulberry32 PRNG + Daily Booth Seed
│   ├── scoring.ts       # Speed bonus, combo & overdrive multipliers, tiers
│   ├── spawner.ts       # 3-phase cadence + anti-overlap placement + touch fairness
│   └── gameEngine.ts    # State machine (attract/ready/countdown/playing/results)
├── audio/
│   └── sfx.ts           # Procedural Web Audio synthesizer (zero external audio files)
├── render/
│   └── canvasRenderer.ts # High-DPI 60fps Canvas 2D renderer
├── booth/
│   ├── leaderboard.ts   # Safe localStorage booth leaderboard + pro benchmarks
│   ├── qr.ts            # Local offline SVG QR generator
│   └── shareCard.ts     # Offscreen Canvas 1200x630 PNG scorecard exporter
└── ui/
    └── uiController.ts  # HUD, overlays, kiosk attract & auto-reset orchestration
```

## JetBrains Workflow

This project is structured as a strict TypeScript + Vite + Vitest workspace designed to open cleanly in **JetBrains WebStorm** (and accelerate iteration with **JetBrains Junie / Air**):
1. Open the `skyline-9/` folder directly in **WebStorm**.
2. Run built-in **Vitest** run configurations on `tests/` and live debugging via **Vite** dev server.
3. Leverage WebStorm's TypeScript inspections and Junie refactoring to polish target feel, booth layouts, and custom event seeds.

## License

MIT — see [LICENSE](./LICENSE).
