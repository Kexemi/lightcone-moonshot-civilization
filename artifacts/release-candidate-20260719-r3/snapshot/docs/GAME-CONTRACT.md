# LIGHTCONE — Game Contract

Status: RELEASE CANDIDATE / LOCAL GATES GREEN / PUBLICATION AWAITING OWNER APPROVAL
Date: 2026-07-19
Working title: LIGHTCONE — A Civilization of Moonshots
Claim: a complete 10–15 minute, nonviolent civilization technology-tree strategy run, not a static tree viewer or quiz shell.

## 1. Source truth

Primary source: https://www.youtube.com/watch?v=pSUyLfirP8Y
Episode: “Urgent Update- AI Sputnik Moment: Kimi K3 Released w/ Emad Mostaque | Ep. 272”
Channel: Peter H. Diamandis

Verified transcript window:

- 00:59:24–00:59:38 — audience invitation to casually create an outro game in the theme of the Moonshots podcast.
- 00:59:39–00:59:48 — a shooter is proposed and immediately rejected in favor of a nonviolent game.
- 00:59:49–00:59:52 — explicit request: “Civilization tech tree game.”
- 01:00:00–01:00:56 — intended fantasy: optimism, abundance, purpose-driven creation, improving humanity at scale.
- 01:01:16–01:01:31 — production team asks for audience examples and a short roadmap.
- 01:01:35–01:02:05 — comic alternate framing: a cyberpunk, nonviolent “first-person solver” where the player “cooks every problem” and tickles bunny rabbits.

Direct frame evidence:

- 15 frames sampled every three seconds from 00:59:25–01:00:10 show talking heads, a five-person call, an ABUNDANCE shirt, a warm studio, bookshelves, a small rocket/astronaut, orchids and a lamp.
- No technology-tree diagram, game mockup, HUD, rules screen, or gameplay appears.
- Contact sheet: `Obsidian Vault/System/Automation/Logs/video-media-processor/youtube-pSUyLfirP8Y/tease-contact-sheet.jpg`.
- An automated whole-clip analysis returned unrelated footage and was explicitly rejected; direct frame pixels and the cleaned transcript are authoritative.

Interpretation boundary: the source supplies theme, tone and an invitation—not mechanics or art. This project uses original branding, copy, vectors, interface and sound. It must not copy Civilization, Moonshots or creator-owned artwork/UI.

## 2. Player fantasy

You are the Solver of a young civilization. You do not conquer. You decide which discoveries deserve civilization’s scarce attention, keep Muddle from swallowing public agency, and open a humane Future Light Cone.

Emotional arc:

1. Curiosity — a starry tree full of possibilities.
2. Responsibility — every breakthrough consumes resources and changes pressure.
3. Acceleration — pathways light up, the horizon evolves, problems arrive faster.
4. Stewardship — raw capability is insufficient without trust and verification.
5. Abundance — three different pillars converge into a civilization-level future.

The intended feeling is “optimistic pressure”: hopeful, funny and consequential, never sterile techno-utopia or doom.

## 3. Core loop

```text
inspect constellation → choose one affordable available discovery → apply immediate effects
→ advance one epoch → collect Insight / Energy / Trust → Muddle rises
→ resolve illustrated choice event when one appears → discover optional hidden signals
→ adapt the research path → complete three endgame pillars → research Future Light Cone
```

One research focus is permitted per epoch. Waiting is legal. Every research action and event choice must change state.

## 4. Run model

- Target first-run duration: 10–15 minutes.
- Hard horizon: 30 epochs.
- Primary loss: Muddle reaches 100.
- Secondary loss: epoch 30 ends without Future Light Cone.
- Win: complete any three of five endgame pillars, then research `future-light-cone`.
- Score: remaining horizon + low Muddle + Trust + solved discoveries + hidden signals.
- Deterministic seeded event order for repeatable tests; a fresh run may use a new seed.
- Local save/resume with schema version and defensive invalid-save fallback.

## 5. State and resources

Resources:

- Insight — capacity to understand and evaluate.
- Energy — physical ability to build and operate.
- Trust — social permission, coordination and legitimacy.

Pressure:

- Muddle (0–100) — compounded institutional friction, unmanaged side effects and review backlog.
- Muddle rises each epoch by a rate that technology and events can change.

State includes:

- epoch, era, resources, production rates, Muddle, Muddle rate
- completed technologies, selected node, research-used flag
- pending/resolved events and event history
- discovered signal IDs
- tutorial stage, seed, score, victory/defeat, save schema version

## 6. Technology graph

36 technologies, six eras, six visual lanes.

Eras:

0. Spark
1. Acceleration
2. Takeoff
3. Abundance Engine
4. Stewardship
5. Light Cone

Lanes:

- Mind — cognition, compute, models, forecasting.
- Power — fire, electricity, fusion, clean grids.
- Life — healing, vaccines, programmable biology, longevity.
- Reach — navigation, flight, launch, orbital industry.
- Agency — stories, institutions, prizes, proof markets.
- Plenty — cultivation, industrial ecology, closed-loop abundance.

Node schema:

```js
{
  id, title, era, lane, x, y,
  prerequisites: [],
  requiresAny: { ids: [], count: 0 } | null,
  costs: { insight, energy, trust },
  effects: { rates, resources, muddle, muddleRate },
  summary, consequence, eureka, icon
}
```

Availability is derived from prerequisites, `requiresAny`, affordability, run status and one-focus-per-epoch. It is never hardcoded by button ID.

Node states are visually and semantically distinct: locked, available, unaffordable, selected, completed, capstone-ready.

## 7. Meaningful branch rules

- Each technology changes at least one real number or rule.
- Every era after Spark contains cross-lane prerequisites so a single vertical beeline is insufficient.
- The player cannot complete all 36 nodes in one normal run.
- At least three mechanically viable victory routes must exist.
- Completing three technologies in a lane awards one non-repeatable lane resonance bonus.
- Events create real trade-offs; no option may be strictly better on every tracked dimension.

## 8. Events

A run sees roughly five from a pool of at least ten. Each event has an original illustration, two choices, explicit stakes, and deterministic effects.

Event seeds:

1. Model Monday — hardwire the champion or fund a hot-swap standard.
2. The Giant RFP — wait for consensus or run a bounded trial.
3. Ten Percent / Ten Times — optimize the incumbent or fund a moonshot.
4. The Bunny Protocol — compassionate robotics or maximum throughput.
5. Orchid in the Server Room — biomimetic cooling or another server hall.
6. Prize Beacon — grant committee or outcome prize.
7. The Muddle Hearing — hide a failure or publish the receipt.
8. The Forecast That Heard Itself — deploy the forecast or preserve an independent control.
9. Abundance Paradox — consume the surplus or reinvest it in access.
10. The Last Switch — bind to one model or preserve exit rights.

## 9. Hidden signal system

At least nine original illustrated Easter eggs live inside the evolving world. They are optional, tap/click discoverable, keyboard accessible and never required to win. Discovery is idempotent, persisted and rewarded with a small one-time Trust bonus plus a Signal Archive entry.

Initial signal set:

- spacesuit bunny — “first-person solver” / bunny joke
- golden problem pan — “cook every problem”
- orchid coolant — source-call set
- warm lamp of long calls — source-call set
- tiny rocket and astronaut — source studio set
- 10× die — moonshot over incrementalism
- six-D cassette — exponential-technology lore
- three small moons — K3 wink
- hot-swap cartridge — episode’s model-swapping thesis

Signals become visible in different eras. An optional Signal Lens can reveal a subtle shimmer; no hover-only discovery.

## 10. Visual and interaction contract

Art direction: original solarpunk editorial science fiction crossed with a luminous constellation atlas. Dark indigo void, sunrise gold, cyan, mint and coral. Hand-authored SVG illustrations; no copied logos or character likenesses.

The browser is a fixed stage, not a document:

- full-viewport animated world horizon behind the research constellation
- civilization silhouette changes with era
- SVG dependency paths glow as knowledge moves
- cinematic but short era transition (respect reduced-motion)
- minimal diegetic HUD; no navbar, card dashboard wall or long scrolling page
- procedural chimes only after user interaction; visible mute control

Desktop:

- drag-to-pan, wheel/buttons to zoom, keyboard arrows, focus-available action
- node inspector as a right-side observatory panel

Phone (390×665 minimum target):

- one stable viewport, no body scroll or horizontal overflow
- single-finger drag, pinch zoom plus explicit + / – alternatives
- ≥44 CSS-pixel primary tap targets
- compact resource rail and Muddle meter
- node inspector as a bottom sheet
- no hover requirement, no tiny edge labels, no scroll-in-card trap

## 11. Tutorial

No instruction wall. Three contextual steps:

1. “Open the Light Cone before Muddle reaches 100.”
2. Focus one available discovery and explain costs/prerequisites in the inspector.
3. After research, point to “Advance epoch” and explain income/pressure.

Tutorial can be skipped and does not reappear after completion unless reset.

## 12. Acceptance tests

Engine:

- exactly 36 unique acyclic technologies across six eras and six lanes
- expected initial availability
- prerequisite and threshold prerequisites derive correctly
- locked, unaffordable and second-research attempts fail without mutation
- effects and epoch arithmetic are exact
- events are deterministic by seed and choices are one-shot
- lane resonance is one-shot
- Easter egg discovery is idempotent
- win, both loss modes, restart and score are covered
- save roundtrip and malformed-save fallback are covered

Browser:

- start → research → advance → event choice → victory and defeat are executable
- camera drag, explicit zoom and focus work
- reload restores exact state
- 390×665 and 1366×768 have no overflow or blocked primary controls
- node state is not color-only
- reduced motion and sound mute work
- at least nine hidden SVG images load and are discoverable
- screenshots: opening, active tree, inspector, event, era transition, victory, defeat, signal discovery at phone and desktop

Game-dev release bar (0–3 each; minimum 2 each, total ≥25/30):

- core-loop clarity
- meaningful agency
- input grammar
- state hierarchy
- feedback/juice
- pacing
- progression
- challenge fairness
- diegesis
- accessibility/readability

Stop-ship:

- static tree viewer without pressure, failure and state-changing choices
- branch labels that do not alter mechanics
- victory reachable through one trivial beeline
- random event that can cause unavoidable immediate defeat
- inaccessible capstone caused by graph/cost deadlock
- phone overlap, clipped primary action, hover-only mechanic or body scrolling
- save reload changes resource totals or replays one-shot rewards
- copied branding/art/UI or missing unofficial-fan disclaimer
- automated green without screenshot and independent game-design critic

## 13. Non-goals for this release

- map conquest, combat, military units or violence
- multiplayer, accounts, backend or monetization
- exact Civilization rules/UI
- portrait likenesses or official Moonshots branding
- AI-OS live control-plane integration; the architecture may leave clean hooks for a later hybrid

## 14. Delivery and gates

Local completion requires tests, browser playthrough, screenshots, critic reconciliation and one reversible local commit.

Public GitHub Pages deployment is a hard gate. Prepare a deployable static artifact and exact URL target, but do not push/publish until the owner sees the completed candidate and explicitly approves publication.

Disclaimer shown in-game:

“Unofficial fan-made tribute inspired by a public podcast challenge. Not affiliated with or endorsed by Moonshots, Peter Diamandis, Sid Meier’s Civilization, Firaxis, 2K, or their owners. All game art, code and copy are original.”
