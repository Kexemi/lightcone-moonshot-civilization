# LIGHTCONE — A Civilization of Moonshots

A complete, unofficial fan-made answer to the nonviolent “Civilization tech tree game” challenge spoken in [Peter H. Diamandis, Episode 272](https://www.youtube.com/watch?v=pSUyLfirP8Y&t=3589s).

You guide a young civilization through 30 epochs. Focus one discovery each epoch, collect Insight, Energy, and Trust, adapt to illustrated dilemmas, keep Muddle below 100, and unite any three endgame pillars to open the Future Light Cone.

## Core loop

1. **Focus** — choose one glowing discovery and inspect its costs, prerequisites, and consequence.
2. **Advance** — collect civilization yield while Muddle pressure grows.
3. **Adapt** — resolve dilemmas, change routes, and keep capability connected to public trust.

## Play locally

This is a static web game. Serve the project root because browsers restrict ES modules opened directly from `file://`.

```bash
python -m http.server 8000
```

Then open `http://127.0.0.1:8000/`.

## Controls

### Desktop

- Click a technology to inspect it; choose **Focus discovery** to research.
- Drag the constellation to pan.
- Mouse wheel or `+` / `−` buttons to zoom.
- Arrow keys pan; `F` focuses the next available discovery; `A` opens the Signal Archive.
- Choose **Advance epoch** after focusing, or wait when resources are short.

### Phone

- Drag with one finger to pan; pinch or use `+` / `−` to zoom.
- Tap **next** for an available discovery.
- Technology details open as a bottom sheet.
- All primary targets are at least 44 CSS pixels at the verified 390×665 viewport.

## What is included

- 36 technologies across six eras and six interdependent lanes.
- Three real-cost, machine-proven victory routes within the 30-epoch horizon.
- Ten illustrated two-choice dilemmas with no strictly dominant option.
- Nine hidden illustrated signals and a persistent Signal Archive.
- Deterministic engine, local save/resume, victory, Muddle defeat, and horizon defeat.
- Persistent Focus → Advance → Adapt mission guidance and causal ending receipts.
- Original SVG art, procedural sound, reduced-motion support, desktop and phone controls.

## Verification

```bash
npm run verify
```

The release gate runs:

- deterministic engine, graph, economy, balance, persistence, and outcome-cause tests;
- static accessibility/product-contract checks;
- a real headless-Chrome journey at 1366×768 and 390×665;
- research arithmetic, save/reload/continue, event choice, signal discovery, victory, defeat, camera controls, tap targets, mission-state transitions, causal ending receipts, and overflow checks.

Immutable local release evidence is under `artifacts/release-candidate-20260719-r3/`.

## Source and originality boundary

Direct inspection of the source clip found no game mockup or technology-tree UI. The source supplied the challenge, tone, and jokes; this project’s mechanics, code, interface, copy, illustrations, and sound are original.

**Unofficial fan-made tribute.** Not affiliated with or endorsed by Moonshots, Peter Diamandis, Sid Meier’s Civilization, Firaxis, 2K, or their owners.

## Public release

The static deploy root is:

- `index.html`
- `src/`
- `assets/`

Public repository creation, push, and deployment remain owner-gated.
