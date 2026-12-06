# SKYLINE 9 — Cloud9 Booth Reflex Arena Design Spec

**Date:** 2026-12-06  
**Hackathon:** Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 (Category 3: Event Mini Game)  
**Target Directory:** `/home/yooardana/hackathon/skyline-9`  
**License:** MIT (OSI Open Source)

---

## 1. Purpose & Success Criteria

**SKYLINE 9** is a zero-friction, 45-second browser/kiosk esports reflex mini-game built specifically for Cloud9 live event booths (LCS, VCT, conventions) and mobile queue play via QR scan.

### Core Hackathon & Booth Requirements
- **Instant Engagement:** Playable immediately in any modern desktop or mobile browser with zero accounts, zero backend dependencies, and zero onboarding wall.
- **100% Original IP & Assets:** All visuals, names, icons, and procedural sound effects are 100% original (cyber-tactical neon blue/white arena inspired by Cloud9's competitive spirit; zero Riot/VALORANT/League of Legends trademarks or assets).
- **Two Seamless Modes in One URL:**
  1. **Play Mode** (default for desktop/mobile players).
  2. **Booth Kiosk Mode** (`?mode=kiosk` or in-app toggle) with automated Attract Screen, locally generated QR Code synced to a deterministic Daily Booth Seed (`?seed=C9-YYYYMMDD`), and instant reset between players.
- **High-Contrast Arcade Feel:** Crisp 60fps HTML5 Canvas rendering, Web Audio procedural sound effects, combo multipliers, reaction time telemetry (`ms`), and a downloadable PNG Booth Result Card.
- **JetBrains Ready:** Clean TypeScript + Vite codebase structured for seamless opening, inspection, and polish in JetBrains WebStorm / Junie.

---

## 2. Gameplay Loop & Mechanics

### 2.1 Round Structure (45.0 Seconds)
Every run lasts exactly `45.0` seconds after a snappy `3-2-1-GO` countdown (`1.8` seconds total: `0.6s` per beat) and progresses through 3 escalating phases:

| Phase | Time Window | Label | Behavior |
|---|---:|---|---|
| 1 | `0.0s – 20.0s` | `CALIBRATION` | Standard **Pulse Nodes** spawn steadily (`1.8s` lifetime, max `2` active). Fast learning curve in `< 2` seconds. |
| 2 | `20.0s – 35.0s` | `PRESSURE` | Faster spawns (`1.35s` lifetime, max `3` active). Introduces **Micro Nodes** (smaller, `2x` base points), **Moving Orbs** (drifting velocity vectors, high bonus), and **Decoy Flashes** (crimson hazard cross — must NOT be clicked/tapped). |
| 3 | `35.0s – 45.0s` | `CLUTCH OVERDRIVE` | Final 10 seconds! Global `2x` score multiplier, pulsing electric-blue arena border, heightened audio pulse, rapid target cadence (max `4` active, `1.05s` lifetime) for a hype booth finish. |

### 2.2 Target Types

| Type | Visual | Base Radius (Desktop / Touch) | Lifetime | Base Points | Effect on Hit | Effect on Timeout |
|---|---|---:|---:|---:|---|---|
| `standard` | Neon cyan concentric pulse ring (`#00AEEF`) | `36px` / `44px` | `1.8s` → `1.05s` | `100` | `+pts`, streak `+1`, record reaction `ms` | Streak resets to `0`, counted as missed target |
| `micro` | High-glow white-cyan diamond core | `22px` / `30px` | `1.25s` → `0.95s` | `220` | `+pts`, streak `+1`, record reaction `ms` | Streak resets to `0`, counted as missed target |
| `moving` | Electric sky orb with motion trail | `30px` / `38px` | `1.6s` → `1.2s` | `180` | `+pts`, streak `+1`, record reaction `ms` | Streak resets to `0`, counted as missed target |
| `decoy` | Crimson warning octagon with `X` glyph (`#FF3B5C`) | `34px` / `34px` | `1.4s` | `-150` | Score `-150` (floored at `0`), streak resets to `0`, screen shake + flash warning | Safely vanishes (no penalty; rewarded implicitly by keeping streak alive) |

*Note on Touch Fairness:* When pointer input is `touch` (or viewport width `< 768px`), positive targets get a `+8px` hit-radius boost while `decoy` targets keep their standard radius so mobile players never suffer unfair decoy hits.

### 2.3 Scoring, Combo, Accuracy & Tiers
- **Speed Bonus:** Linear bonus based on reaction time `rtMs` from target spawn:
  - `speedBonus = Math.round(Math.max(0, 1 - rtMs / lifetimeMs) * 100)` (up to `+100` pts per hit).
- **Combo Multiplier:** Based on current streak *after* incrementing:
  - Streak `1–4`: `x1`
  - Streak `5–9`: `x2`
  - Streak `10–17`: `x3`
  - Streak `18+`: `x4`
- **Overdrive Multiplier:** During `CLUTCH OVERDRIVE` (`elapsed >= 35.0s`), total hit points multiply by `2` (so max effective multiplier is `x8`).
- **Hit Score Formula:** `Math.round((basePoints + speedBonus) * comboMultiplier * overdriveMultiplier)`.
- **Misclick Penalty (Empty Arena Click):** Clicking/tapping empty space resets streak to `0` and counts as a missed shot for accuracy, without subtracting points.
- **Accuracy (`%`):** `Math.round((positiveHits / (positiveHits + emptyMisses + decoyHits)) * 100)` (`0%` if zero clicks).
- **Tier Ranks:**
  - `< 4,000`: `ROOKIE`
  - `4,000 – 7,999`: `CHALLENGER`
  - `8,000 – 12,999`: `PRO`
  - `13,000 – 18,999`: `ALL-STAR`
  - `>= 19,000`: `SKYLINE LEGEND`

---

## 3. Booth Experience & User Flows

### 3.1 Screens & State Machine
`attract` (Kiosk idle) / `ready` (Start screen) → `countdown` (`1.8s`) → `playing` (`45.0s`) → `results` (Scorecard + Leaderboard + PNG Download + Next Player reset).

1. **Start / Ready Overlay:**
   - Bold **SKYLINE 9** branding, optional 3–12 character **Callsign** input (defaults to `AGENT-9`), single primary CTA **`START 45s RUN`**, Seed indicator (`C9-YYYYMMDD` or custom), Audio toggle, and **`BOOTH MODE`** switch.
2. **Booth Kiosk Mode (`?mode=kiosk` or toggle):**
   - Displays a crisp **QR Code Panel** generated locally (zero external API) pointing to the current live URL with `?seed=<activeSeed>` so fans in line scan and play the exact same target pattern on their phones.
   - Enters **Attract Mode** automatically after `20s` of inactivity on the Ready screen (animated background target showcase + rotating Top 5 Booth Leaderboard). Any pointer click/tap or keypress exits Attract Mode cleanly.
   - On the Results screen, shows a prominent **`NEXT PLAYER`** button plus a visible `15s` auto-reset countdown (pausable when user interacts with Download Card / Leaderboard).
3. **Results & Shareable Booth Card:**
   - Displays Final Score, Tier Badge, Average Reaction Time (`ms`), Accuracy (`%`), Best Streak, and Comparison Delta against the next Pro Benchmark.
   - Automatically records the run into the **Booth Session Leaderboard** (`localStorage`, pre-seeded with 5 realistic Cloud9-themed benchmark bots such as `STRATOS-AI`, `NOVA-9`, `APEX-DRIFT`, `VOLT-K`, `PULSE-01` that real players can beat and climb past).
   - **Download Booth Card (PNG):** Generates a `1200x630` esports-style collectible result card via offscreen HTML5 Canvas showing Callsign, Score, Tier, Avg `ms`, Accuracy, Seed, and SKYLINE 9 branding.

---

## 4. Technical Architecture & File Layout

**Stack:** Vite `6` + TypeScript `5` (strict mode) + HTML5 Canvas 2D + Web Audio API + Vitest. Zero runtime backend and zero external network calls at runtime.

```text
/home/yooardana/hackathon/skyline-9/
├── LICENSE                         # MIT Open Source License
├── README.md                       # Setup, architecture, booth guide, JetBrains workflow notes
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── src/
│   ├── main.ts                     # App bootstrap, URL params (?mode=kiosk, ?seed=...), event wiring
│   ├── styles/
│   │   └── main.css                # High-contrast cyber-tactical Cloud9 palette & responsive layout
│   ├── engine/
│   │   ├── types.ts                # Core interfaces (Target, GameState, RunResult, Phase, Config)
│   │   ├── rng.ts                  # Deterministic seed hash + mulberry32 PRNG + daily seed helper
│   │   ├── scoring.ts              # Pure functions: hit score, multipliers, accuracy, avg RT, tier
│   │   ├── spawner.ts              # Phase schedules, target factories, anti-overlap coordinate picker
│   │   └── gameEngine.ts           # Headless state machine, fixed/dt update loop, hit testing, particles
│   ├── audio/
│   │   └── sfx.ts                  # Procedural Web Audio synthesizer (hit/combo/decoy/countdown/overdrive)
│   ├── render/
│   │   └── canvasRenderer.ts       # High-DPI Canvas 2D renderer (grid, targets, trails, particles, HUD fx)
│   ├── booth/
│   │   ├── leaderboard.ts          # Safe localStorage store + 5 pro benchmarks + sorting/reset
│   │   ├── qr.ts                   # Pure local QR SVG generator (using lightweight qrcode package bundled offline)
│   │   └── shareCard.ts            # Offscreen Canvas 1200x630 PNG generator & browser download trigger
│   └── ui/
│       └── uiController.ts         # DOM overlays (Start, HUD, Results, Booth Kiosk controls, Attract loop)
└── tests/
    ├── rng.test.ts
    ├── scoring.test.ts
    ├── spawner.test.ts
    ├── gameEngine.test.ts
    └── leaderboard.test.ts
```

### Module Boundaries & Isolation
- **`src/engine/*` has ZERO DOM or Canvas imports.** It operates strictly on normalized/logical arena dimensions (`width`, `height`) and deterministic timestamps/dt so every mechanic is 100% unit-testable in Node via Vitest.
- **`src/render/canvasRenderer.ts`** is a pure read-only visual consumer of `GameSnapshot`.
- **`src/audio/sfx.ts`** subscribes to engine events (`hit`, `micro_hit`, `decoy_hit`, `miss`, `phase_change`, `countdown_tick`, `run_end`) and gracefully degrades to no-op if Web Audio is unavailable or muted.
- **`src/booth/leaderboard.ts`** accepts an optional `Storage` interface for testability and falls back to an in-memory array if `localStorage` throws (e.g., private browsing/kiosk restrictions).

---

## 5. Error Handling & Edge Cases

1. **Mobile Audio Unlock:** `AudioContext` initializes lazily on the first user pointer/keyboard interaction and calls `resume()` safely inside `try/catch`.
2. **Canvas Resize & High-DPI:** Uses `ResizeObserver` + `window.devicePixelRatio` (capped at `2` for smooth mobile performance) while clamping active targets inside safe margins (`padding = 56px`) if the viewport rotates mid-run.
3. **Touch & Mouse Double-Fire Prevention:** Uses unified **Pointer Events** (`pointerdown`) with `touch-action: none` on the arena canvas so touch screens never trigger duplicate click events or accidental page zoom/scroll.
4. **Long Tab Backgrounding (`dt` Clamping):** Frame delta `dt` is clamped to `<= 0.1s` (`100ms`) so switching browser tabs never explodes target physics or skips phases unexpectedly.
5. **Storage Restrictions:** `localStorage` read/write wrapped in `try/catch` with in-memory fallback and schema validation so corrupt data never breaks the leaderboard.

---

## 6. Verification & Testing Plan

1. **Automated Unit Tests (`Vitest`):**
   - Deterministic RNG produces identical target sequences for the same seed (`C9-20261206`) and distinct sequences for different seeds.
   - Scoring formulas verify speed bonus bounds, streak thresholds (`5/10/18`), Overdrive `2x` stacking, decoy `-150` floor at `0`, accuracy calculation, and tier rank boundaries.
   - Spawner guarantees zero overlapping targets, safe arena padding, and proper target-type progression across all 3 phases.
   - GameEngine state transitions (`ready` → `countdown` → `playing` → `results`), hit/miss/decoy events, and clean instant reset.
   - Leaderboard insertion, sorting, max-entry cap, pro benchmark seeding, and corrupt-storage resilience.
2. **Build Verification:** `npm run typecheck` (`tsc --noEmit`), `npm test`, and `npm run build` must all pass with zero errors or warnings.
3. **JetBrains & Submission Readiness:** Repo initialized with MIT `LICENSE`, polished `README.md`, and clean TypeScript project files ready to open in JetBrains WebStorm on the user's laptop for final polish + 3-minute demo video recording.
