import { ERAS, LANES, TECHNOLOGIES, EVENTS, SIGNALS, PILLAR_IDS, techById, eventById } from "./content.js";
import {
  createGame,
  deriveTechState,
  researchTech,
  advanceEpoch,
  chooseEvent,
  discoverSignal,
  availableTechnologies,
  computeScore,
  explainOutcome,
  serializeGame,
  restoreGame,
} from "./game-engine.js";

const SAVE_KEY = "lightcone-civilization-v1";
const WORLD = { width: 2440, height: 1260 };
const $ = (id) => document.getElementById(id);
const dom = Object.fromEntries([
  "game", "treeViewport", "treeWorld", "eraBands", "laneLabels", "edgeLayer", "signalLayer", "nodeLayer",
  "laneKey", "insightValue", "energyValue", "trustValue", "insightRate", "energyRate", "trustRate",
  "missionHud", "missionIntent", "pillarProgress", "loopHint",
  "epochValue", "eraName", "muddleValue", "muddleRate", "muddleFill", "advanceEpoch", "advanceKicker",
  "advanceLabel", "actionWhisper", "nodeInspector", "closeInspector", "inspectorLane", "inspectorIcon",
  "inspectorTitle", "inspectorStatus", "inspectorSummary", "inspectorCosts", "inspectorEffect", "inspectorPrereqs",
  "inspectorEureka", "researchButton", "zoomOut", "zoomIn", "focusAvailable", "signalLens", "eventStage",
  "eventImage", "eventKicker", "eventTitle", "eventBody", "eventChoices", "eraCurtain", "eraNumber",
  "eraCurtainName", "eraCurtainSubtitle", "signalArchive", "closeArchive", "archiveGrid", "endingScreen",
  "endingKicker", "endingTitle", "endingBody", "endingLessons", "endingScore", "endingStats", "restartButton", "openingScreen",
  "startButton", "continueButton", "tutorial", "tutorialStep", "tutorialTitle", "tutorialCopy", "skipTutorial",
  "nextTutorial", "aboutPanel", "openAbout", "closeAbout", "soundToggle", "resetTutorial", "toast", "dragHint",
].map((id) => [id, $(id)]));

const laneById = new Map(LANES.map((lane) => [lane.id, lane]));
const hadStoredGame = Boolean(localStorage.getItem(SAVE_KEY));
let state = restoreGame(localStorage.getItem(SAVE_KEY));
let selectedId = state.selectedTech && techById.has(state.selectedTech) ? state.selectedTech : null;
let camera = { x: 44, y: 102, scale: 0.72 };
let pointerMap = new Map();
let dragOrigin = null;
let pinchOrigin = null;
let lensActive = false;
let toastTimer = null;
let eraTimer = null;
let audioContext = null;

const tutorials = [
  { title: "Open the Light Cone.", copy: "Reach three endgame pillars, then focus the final discovery before Muddle reaches 100." },
  { title: "Focus one discovery.", copy: "Available nodes glow. Open one to see its true cost, prerequisite and consequence before committing." },
  { title: "Advance the epoch.", copy: "Each epoch pays your rates, raises Muddle and may deliver an illustrated dilemma. Waiting is allowed." },
];

function save() {
  localStorage.setItem(SAVE_KEY, serializeGame(state));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function cameraBounds(next = camera) {
  const viewport = dom.treeViewport.getBoundingClientRect();
  const scaledWidth = WORLD.width * next.scale;
  const scaledHeight = WORLD.height * next.scale;
  const padding = Math.min(viewport.width, viewport.height) * 0.14;
  const minX = Math.min(padding, viewport.width - scaledWidth - padding);
  const maxX = Math.max(padding, viewport.width - scaledWidth + padding);
  const minY = Math.min(112, viewport.height - scaledHeight - padding);
  const maxY = Math.max(112, viewport.height - scaledHeight + 112);
  return { minX, maxX, minY, maxY };
}

function setCamera(next, { animate = false } = {}) {
  const scale = clamp(next.scale ?? camera.scale, 0.42, 1.35);
  const tentative = { x: next.x ?? camera.x, y: next.y ?? camera.y, scale };
  const bounds = cameraBounds(tentative);
  camera = {
    x: clamp(tentative.x, bounds.minX, bounds.maxX),
    y: clamp(tentative.y, bounds.minY, bounds.maxY),
    scale,
  };
  dom.treeWorld.style.transition = animate ? "transform .55s cubic-bezier(.2,.8,.2,1)" : "none";
  dom.treeWorld.style.transform = `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`;
  if (animate) window.setTimeout(() => { dom.treeWorld.style.transition = "none"; }, 600);
}

function focusTechnology(technology, scale = null) {
  if (!technology) return;
  const viewport = dom.treeViewport.getBoundingClientRect();
  const nextScale = scale ?? clamp(viewport.width < 700 ? 0.7 : 0.78, 0.42, 1.35);
  const reservedX = viewport.width < 700 ? viewport.width * 0.5 : viewport.width * 0.43;
  const reservedY = viewport.height < 700 ? viewport.height * 0.37 : viewport.height * 0.5;
  setCamera({
    scale: nextScale,
    x: reservedX - technology.x * nextScale,
    y: reservedY - technology.y * nextScale,
  }, { animate: true });
}

function formatSigned(value) {
  return `${value >= 0 ? "+" : ""}${value}`;
}

function effectText(technology) {
  const effects = [];
  for (const key of ["insight", "energy", "trust"]) {
    if (technology.effects.rates[key]) effects.push(`${formatSigned(technology.effects.rates[key])} ${key} / epoch`);
    if (technology.effects.resources[key]) effects.push(`${formatSigned(technology.effects.resources[key])} ${key} now`);
  }
  if (technology.effects.muddle) effects.push(`${formatSigned(technology.effects.muddle)} Muddle now`);
  if (technology.effects.muddleRate) effects.push(`${formatSigned(technology.effects.muddleRate)} Muddle / epoch`);
  return `${technology.consequence}${effects.length ? ` (${effects.join(" · ")})` : ""}`;
}

function prerequisiteText(technology) {
  const names = technology.prerequisites.map((id) => techById.get(id)?.title || id);
  if (technology.requiresAny) {
    return `Complete any ${technology.requiresAny.count}: ${technology.requiresAny.ids.map((id) => techById.get(id)?.title || id).join(" · ")}`;
  }
  return names.length ? names.join(" + ") : "No prerequisite. This is where the path can begin.";
}

function statusLabel(status) {
  return ({
    locked: "locked path",
    unaffordable: "resources needed",
    available: "available now",
    "focus-spent": "next epoch",
    completed: "discovery complete",
    closed: "run complete",
  })[status] || status;
}

function renderStaticWorld() {
  dom.eraBands.innerHTML = ERAS.map((era) => `
    <div class="era-band" data-era-band="${era.id}" style="left:${92 + era.id * 390}px">
      <b>ERA ${String(era.id + 1).padStart(2, "0")}</b><span>${era.name}</span>
    </div>`).join("");
  dom.laneLabels.innerHTML = LANES.map((lane, index) => `
    <div class="lane-label" style="top:${145 + index * 190}px;--lane:${lane.color}"><i></i>${lane.name}</div>`).join("");
  dom.laneKey.innerHTML = LANES.map((lane) => `<span class="lane-chip" style="--lane:${lane.color}"><i></i>${lane.name}</span>`).join("");

  dom.nodeLayer.innerHTML = TECHNOLOGIES.map((technology) => {
    const lane = laneById.get(technology.lane);
    return `<button type="button" class="tech-node" role="treeitem" data-tech-id="${technology.id}" data-status="locked" style="left:${technology.x}px;top:${technology.y}px;--lane:${lane.color}" aria-label="${technology.title}">
      <span class="node-top"><i class="node-icon" aria-hidden="true">${technology.icon}</i><strong class="node-title">${technology.title}</strong><em class="node-state">locked</em></span>
      <span class="node-cost"><i class="i">◉ ${technology.costs.insight}</i><i class="e">ϟ ${technology.costs.energy}</i><i class="t">◇ ${technology.costs.trust}</i></span>
    </button>`;
  }).join("");
  for (const node of dom.nodeLayer.querySelectorAll(".tech-node")) {
    node.addEventListener("click", () => selectTechnology(node.dataset.techId));
  }

  dom.signalLayer.innerHTML = SIGNALS.map((signal) => `<button type="button" class="signal-token" data-signal-id="${signal.id}" style="left:${signal.x}px;top:${signal.y}px" aria-label="Hidden signal: ${signal.title}"><img src="${signal.image}" alt="" /></button>`).join("");
  for (const token of dom.signalLayer.querySelectorAll(".signal-token")) {
    token.addEventListener("click", (event) => {
      event.stopPropagation();
      const result = discoverSignal(state, token.dataset.signalId);
      if (result.ok) {
        chime("signal");
        toast(`${result.signal.title} found · +${result.signal.rewardTrust} Trust`);
        save();
        render();
        openArchive(result.signal.id);
      } else if (result.reason === "already-discovered") {
        openArchive(token.dataset.signalId);
      }
    });
  }
  renderEdges();
}

function curve(from, to) {
  const startX = from.x + 82;
  const endX = to.x - 82;
  const delta = Math.max(45, Math.abs(endX - startX) * 0.5);
  return `M ${startX} ${from.y} C ${startX + delta} ${from.y}, ${endX - delta} ${to.y}, ${endX} ${to.y}`;
}

function renderEdges() {
  const paths = [];
  for (const technology of TECHNOLOGIES) {
    const dependencies = [...technology.prerequisites, ...(technology.requiresAny?.ids || [])];
    for (const dependencyId of dependencies) {
      const dependency = techById.get(dependencyId);
      if (!dependency) continue;
      const lane = laneById.get(technology.lane);
      const active = state.completed.includes(dependencyId) && state.completed.includes(technology.id);
      const reachable = state.completed.includes(dependencyId) && !state.completed.includes(technology.id);
      paths.push(`<path class="tech-edge ${active ? "is-active" : reachable ? "is-reachable" : ""}" data-edge-from="${dependencyId}" data-edge-to="${technology.id}" style="--edge-color:${lane.color}" d="${curve(dependency, technology)}" />`);
    }
  }
  dom.edgeLayer.innerHTML = paths.join("");
}

function renderNodes() {
  for (const technology of TECHNOLOGIES) {
    const node = dom.nodeLayer.querySelector(`[data-tech-id="${technology.id}"]`);
    const derived = deriveTechState(state, technology);
    node.dataset.status = derived.status;
    node.classList.toggle("is-selected", selectedId === technology.id);
    node.setAttribute("aria-selected", String(selectedId === technology.id));
    node.setAttribute("aria-disabled", String(["locked", "focus-spent", "closed"].includes(derived.status)));
    node.querySelector(".node-state").textContent = statusLabel(derived.status);
  }
  renderEdges();
}

function renderSignals() {
  for (const signal of SIGNALS) {
    const token = dom.signalLayer.querySelector(`[data-signal-id="${signal.id}"]`);
    const eraVisible = state.era >= signal.era;
    const discovered = state.discoveredSignals.includes(signal.id);
    token.classList.toggle("is-era-visible", eraVisible);
    token.classList.toggle("is-discovered", discovered);
    token.setAttribute("aria-hidden", String(!eraVisible));
    token.tabIndex = eraVisible ? 0 : -1;
  }
}

function renderResources() {
  for (const key of ["insight", "energy", "trust"]) {
    dom[`${key}Value`].textContent = Math.floor(state.resources[key]);
    dom[`${key}Rate`].textContent = formatSigned(state.rates[key]);
  }
  dom.epochValue.textContent = state.epoch;
  dom.eraName.textContent = ERAS[state.era].name.toUpperCase();
  dom.muddleValue.textContent = Math.round(state.muddle);
  dom.muddleRate.textContent = `${formatSigned(state.muddleRate)} / epoch`;
  dom.muddleFill.style.width = `${clamp(state.muddle, 0, 100)}%`;
  dom.game.dataset.era = String(state.era);
  dom.game.dataset.status = state.status;
  for (const band of document.querySelectorAll("[data-era-band]")) band.classList.toggle("is-current", Number(band.dataset.eraBand) === state.era);
}

function renderMission() {
  const pillarCount = PILLAR_IDS.filter((id) => state.completed.includes(id)).length;
  dom.pillarProgress.textContent = `${pillarCount} / 3 pillars`;

  let intent = `Focus a discovery · Open the Light Cone`;
  let loop = "Focus → Advance → Adapt";
  let step = "focus";
  if (state.status !== "playing") {
    intent = state.status === "victory" ? "Future opened · Review what worked" : "Path closed · Review what caused it";
    loop = "Review → Restart";
    step = "review";
  } else if (state.pendingEvent) {
    intent = "Adapt under pressure · Open the Light Cone";
    loop = "Choose → Absorb → Continue";
    step = "adapt";
  } else if (state.researchUsed) {
    intent = "Advance the epoch · Open the Light Cone";
    loop = "Advance → Collect → Adapt";
    step = "advance";
  } else if (pillarCount >= 3) {
    intent = "Focus the Future Light Cone";
    loop = "Focus → Open the future";
    step = "focus";
  } else if (state.muddle >= 70) {
    intent = "Relieve Muddle · Open the Light Cone";
    loop = "Focus relief → Advance carefully";
    step = "focus";
  }

  dom.missionIntent.textContent = intent;
  dom.loopHint.textContent = loop;
  dom.missionHud.dataset.step = step;
  dom.missionHud.dataset.pressure = state.muddle >= 70 ? "high" : state.muddle >= 40 ? "mid" : "low";
}

function renderAdvance() {
  const disabled = state.status !== "playing" || Boolean(state.pendingEvent);
  dom.advanceEpoch.disabled = disabled;
  dom.advanceKicker.textContent = state.pendingEvent ? "CHOICE PENDING" : state.researchUsed ? "FOCUS SPENT" : "FOCUS OPEN";
  dom.advanceLabel.textContent = state.epoch >= 29 ? "Face the horizon" : "Advance epoch";
  dom.actionWhisper.textContent = state.lastAction;
}

function renderInspector() {
  const technology = techById.get(selectedId);
  if (!technology) {
    dom.nodeInspector.dataset.open = "false";
    return;
  }
  const lane = laneById.get(technology.lane);
  const derived = deriveTechState(state, technology);
  dom.nodeInspector.style.setProperty("--lane", lane.color);
  dom.inspectorLane.textContent = `${lane.name.toUpperCase()} · ${ERAS[technology.era].name.toUpperCase()}`;
  dom.inspectorIcon.textContent = technology.icon;
  dom.inspectorTitle.textContent = technology.title;
  dom.inspectorStatus.textContent = statusLabel(derived.status);
  dom.inspectorSummary.textContent = technology.summary;
  dom.inspectorCosts.innerHTML = ["insight", "energy", "trust"].map((key) => `<span class="cost-pill ${key} ${(state.resources[key] || 0) < technology.costs[key] ? "is-short" : ""}"><i>${key === "insight" ? "◉" : key === "energy" ? "ϟ" : "◇"}</i><b>${technology.costs[key]}</b></span>`).join("");
  dom.inspectorEffect.textContent = effectText(technology);
  dom.inspectorPrereqs.textContent = derived.missing?.length ? `Still needed: ${derived.missing.map((id) => techById.get(id)?.title || id).join(" · ")}` : prerequisiteText(technology);
  dom.inspectorEureka.textContent = technology.eureka;
  dom.researchButton.disabled = derived.status !== "available";
  dom.researchButton.querySelector("span").textContent = ({
    available: "Focus discovery",
    completed: "Discovery complete",
    locked: "Path still locked",
    unaffordable: "Resources needed",
    "focus-spent": "Focus spent this epoch",
    closed: "Run complete",
  })[derived.status] || "Unavailable";
  dom.nodeInspector.dataset.open = "true";
}

function renderArchive() {
  dom.archiveGrid.innerHTML = SIGNALS.map((signal) => {
    const found = state.discoveredSignals.includes(signal.id);
    return `<article class="archive-card ${found ? "is-found" : ""}" data-archive-signal="${signal.id}">
      <img src="${signal.image}" alt="${found ? signal.title : "Undiscovered signal silhouette"}" />
      <div><h3>${found ? signal.title : "Unknown transmission"}</h3><p>${found ? signal.note : `Hidden somewhere in ${ERAS[signal.era].name}. Activate the Signal Lens and inspect the world.`}</p></div>
    </article>`;
  }).join("");
}

function renderEvent() {
  if (!state.pendingEvent || state.status !== "playing") {
    dom.eventStage.dataset.open = "false";
    dom.eventStage.hidden = true;
    return;
  }
  const event = eventById.get(state.pendingEvent);
  if (!event) return;
  dom.eventImage.src = event.image;
  dom.eventImage.alt = `Original illustration for ${event.title}`;
  dom.eventKicker.textContent = event.kicker;
  dom.eventTitle.textContent = event.title;
  dom.eventBody.textContent = event.body;
  dom.eventChoices.innerHTML = event.choices.map((choice) => `<button type="button" class="event-choice" data-choice-id="${choice.id}"><strong>${choice.label}</strong><small>${choice.stakes}</small><i aria-hidden="true">→</i></button>`).join("");
  for (const button of dom.eventChoices.querySelectorAll(".event-choice")) {
    button.addEventListener("click", () => {
      const result = chooseEvent(state, button.dataset.choiceId);
      if (!result.ok) return;
      chime("choice");
      toast(result.choice.outcome);
      save();
      render();
      if (state.status !== "playing") showEnding();
    });
  }
  dom.eventStage.hidden = false;
  dom.eventStage.dataset.open = "true";
}

function render() {
  renderResources();
  renderMission();
  renderNodes();
  renderSignals();
  renderAdvance();
  renderInspector();
  renderArchive();
  renderEvent();
  if (state.status !== "playing") showEnding();
}

function selectTechnology(id) {
  const technology = techById.get(id);
  if (!technology) return;
  selectedId = id;
  state.selectedTech = id;
  save();
  renderNodes();
  renderInspector();
  chime("select");
}

function researchSelected() {
  if (!selectedId) return;
  const oldEra = state.era;
  const result = researchTech(state, selectedId);
  if (!result.ok) {
    toast(({ locked: "That path is still locked.", unaffordable: "Civilization lacks the resources.", "focus-spent": "One focus per epoch. Advance when ready." })[result.reason] || "That discovery cannot be focused now.");
    chime("deny");
    return;
  }
  chime("research");
  toast(result.technology.consequence);
  if (state.tutorialStage === 1) advanceTutorial();
  save();
  render();
  if (state.era > oldEra) showEra(state.era);
  if (state.status === "victory") showEnding();
}

function doAdvance() {
  const result = advanceEpoch(state);
  if (!result.ok) {
    toast(result.reason === "event-pending" ? "Resolve the dilemma first." : "This run has ended.");
    return;
  }
  if (state.tutorialStage === 2) advanceTutorial();
  selectedId = null;
  chime("epoch");
  save();
  render();
  const next = availableTechnologies(state)[0];
  if (next) focusTechnology(next);
  if (state.status !== "playing") showEnding();
}

function showEra(eraIndex) {
  window.clearTimeout(eraTimer);
  const era = ERAS[eraIndex];
  dom.eraNumber.textContent = `ERA ${String(eraIndex + 1).padStart(2, "0")}`;
  dom.eraCurtainName.textContent = era.name.toUpperCase();
  dom.eraCurtainSubtitle.textContent = era.subtitle;
  dom.eraCurtain.hidden = false;
  dom.eraCurtain.dataset.open = "true";
  chime("era");
  eraTimer = window.setTimeout(() => {
    dom.eraCurtain.dataset.open = "false";
    dom.eraCurtain.hidden = true;
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 350 : 1750);
}

function showEnding() {
  if (state.status === "playing") return;
  closeArchive();
  closeAbout();
  dom.tutorial.dataset.open = "false";
  dom.tutorial.hidden = true;
  dom.game.classList.remove("tutorial-active");
  dom.nodeInspector.dataset.open = "false";
  state.score = computeScore(state);
  const victory = state.status === "victory";
  dom.endingKicker.textContent = victory ? "THE LIGHT CONE OPENS" : state.status === "defeat-muddle" ? "THE MUDDLE CLOSES IN" : "THE HORIZON ARRIVES";
  dom.endingTitle.textContent = victory ? "A future remains reachable." : state.status === "defeat-muddle" ? "Capability lost the public path." : "The moonshots did not converge in time.";
  dom.endingBody.textContent = victory
    ? "Three unlike moonshots became one civilization-level promise. The world is not solved; it has more humane choices available."
    : state.status === "defeat-muddle"
      ? "The civilization created more capability than it could verify, coordinate and trust. The receipt below names what raised the pressure."
      : "The final epoch passed before three pillars could join. The receipt below names the paths that remained unfinished.";

  dom.endingLessons.replaceChildren(...explainOutcome(state).map((lesson) => {
    const card = document.createElement("article");
    card.className = "ending-lesson";
    const label = document.createElement("small");
    label.textContent = victory ? "OPENING PILLAR" : "WHAT SHAPED THIS";
    const cause = document.createElement("strong");
    cause.textContent = lesson.cause;
    const remedy = document.createElement("p");
    remedy.textContent = lesson.remedy;
    card.append(label, cause, remedy);
    return card;
  }));
  dom.endingScore.textContent = state.score.toLocaleString();
  dom.endingStats.innerHTML = [
    `${state.completed.length} discoveries`,
    `${PILLAR_IDS.filter((id) => state.completed.includes(id)).length} pillars`,
    `${state.discoveredSignals.length}/${SIGNALS.length} signals`,
    `${Math.round(state.muddle)} Muddle`,
  ].map((text) => `<span>${text}</span>`).join("");
  dom.endingScreen.hidden = false;
  dom.endingScreen.dataset.open = "true";
  save();
  chime(victory ? "victory" : "defeat");
}

function restart() {
  state = createGame({ seed: Math.floor(Date.now() % 2147483647) });
  selectedId = null;
  lensActive = false;
  localStorage.removeItem(SAVE_KEY);
  dom.game.classList.remove("signal-lens");
  dom.endingScreen.dataset.open = "false";
  dom.endingScreen.hidden = true;
  closeArchive();
  closeAbout();
  dom.tutorial.dataset.open = "false";
  dom.tutorial.hidden = true;
  dom.game.classList.remove("tutorial-active");
  dom.openingScreen.dataset.open = "true";
  dom.openingScreen.hidden = false;
  dom.continueButton.hidden = true;
  dom.nodeInspector.dataset.open = "false";
  render();
  setInitialCamera();
}

function begin() {
  ensureAudio();
  dom.openingScreen.dataset.open = "false";
  dom.openingScreen.hidden = true;
  if (state.status !== "playing") {
    state = createGame();
    selectedId = null;
  }
  render();
  setInitialCamera();
  if (state.tutorialStage < tutorials.length) showTutorial();
  chime("start");
}

function setInitialCamera() {
  const mobile = innerWidth < 700;
  const next = availableTechnologies(state)[0] || TECHNOLOGIES.find((tech) => !state.completed.includes(tech.id)) || TECHNOLOGIES[0];
  focusTechnology(next, mobile ? 0.62 : 0.72);
}

function showTutorial() {
  const blockingIntro = state.tutorialStage === 0;
  dom.game.classList.toggle("tutorial-active", blockingIntro);
  if (!blockingIntro) {
    dom.tutorial.dataset.open = "false";
    dom.tutorial.hidden = true;
    return;
  }
  const current = tutorials[0];
  dom.tutorialStep.textContent = "FIRST SIGNAL · 1/3";
  dom.tutorialTitle.textContent = current.title;
  dom.tutorialCopy.textContent = current.copy;
  dom.tutorial.hidden = false;
  dom.tutorial.dataset.open = "true";
}

function advanceTutorial() {
  state.tutorialStage = Math.min(tutorials.length, state.tutorialStage + 1);
  save();
  showTutorial();
  if (state.tutorialStage === 1) toast("Tap a glowing discovery. Its sheet shows cost, path and consequence.");
  if (state.tutorialStage === 2) toast("Discovery focused. Advance the epoch to collect yield and face the next consequence.");
  if (state.tutorialStage >= tutorials.length) toast("Guidance complete. The constellation is yours.");
}

function skipTutorial() {
  state.tutorialStage = tutorials.length;
  save();
  showTutorial();
}

function openArchive(signalId = null) {
  renderArchive();
  dom.signalArchive.hidden = false;
  dom.signalArchive.dataset.open = "true";
  if (signalId) window.setTimeout(() => dom.archiveGrid.querySelector(`[data-archive-signal="${signalId}"]`)?.scrollIntoView({ block: "center" }), 50);
}

function closeArchive() {
  dom.signalArchive.dataset.open = "false";
  dom.signalArchive.hidden = true;
}

function openAbout() {
  dom.aboutPanel.hidden = false;
  dom.aboutPanel.dataset.open = "true";
}

function closeAbout() {
  dom.aboutPanel.dataset.open = "false";
  dom.aboutPanel.hidden = true;
}

function toggleLens() {
  if (lensActive) {
    openArchive();
    return;
  }
  lensActive = true;
  dom.game.classList.add("signal-lens");
  dom.signalLens.setAttribute("aria-pressed", "true");
  toast("Signal Lens active. The future’s hidden jokes now shimmer. Tap Signals again for the archive.");
  window.setTimeout(() => {
    lensActive = false;
    dom.game.classList.remove("signal-lens");
    dom.signalLens.setAttribute("aria-pressed", "false");
  }, 9000);
}

function toast(message) {
  window.clearTimeout(toastTimer);
  dom.toast.textContent = message;
  dom.toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => dom.toast.classList.remove("is-visible"), 3400);
}

function ensureAudio() {
  if (state.soundMuted) return null;
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function chime(kind) {
  const context = ensureAudio();
  if (!context) return;
  const notes = {
    select: [260, 0.055], deny: [105, 0.11], research: [330, 0.08, 495], epoch: [196, 0.08, 294],
    choice: [245, 0.1, 367], signal: [523, 0.08, 784], era: [220, 0.16, 440], start: [196, 0.1, 392],
    victory: [262, 0.18, 524], defeat: [147, 0.22, 110],
  };
  const [frequency, duration, second] = notes[kind] || notes.select;
  const play = (freq, offset = 0) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind === "defeat" ? "triangle" : "sine";
    oscillator.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, context.currentTime + offset);
    gain.gain.exponentialRampToValueAtTime(0.07, context.currentTime + offset + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + offset + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + offset);
    oscillator.stop(context.currentTime + offset + duration + 0.02);
  };
  play(frequency);
  if (second) play(second, duration * 0.62);
}

function toggleSound() {
  state.soundMuted = !state.soundMuted;
  dom.soundToggle.textContent = state.soundMuted ? "sound off" : "sound on";
  dom.soundToggle.setAttribute("aria-pressed", String(state.soundMuted));
  save();
  if (!state.soundMuted) chime("select");
}

function primaryPointers() {
  return [...pointerMap.values()];
}

function pointerDown(event) {
  if (!(event instanceof PointerEvent)) return;
  if (event.target.closest("button")) return;
  dom.treeViewport.setPointerCapture?.(event.pointerId);
  pointerMap.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointerMap.size === 1) {
    dragOrigin = { pointerX: event.clientX, pointerY: event.clientY, cameraX: camera.x, cameraY: camera.y };
    pinchOrigin = null;
    dom.treeViewport.classList.add("is-dragging");
  } else if (pointerMap.size === 2) {
    const [a, b] = primaryPointers();
    pinchOrigin = {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      scale: camera.scale,
      centerX: (a.x + b.x) / 2,
      centerY: (a.y + b.y) / 2,
      cameraX: camera.x,
      cameraY: camera.y,
    };
  }
}

function pointerMove(event) {
  if (!pointerMap.has(event.pointerId)) return;
  pointerMap.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointerMap.size === 1 && dragOrigin) {
    const point = primaryPointers()[0];
    setCamera({ x: dragOrigin.cameraX + point.x - dragOrigin.pointerX, y: dragOrigin.cameraY + point.y - dragOrigin.pointerY });
  } else if (pointerMap.size === 2 && pinchOrigin) {
    const [a, b] = primaryPointers();
    const distance = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    const nextScale = clamp(pinchOrigin.scale * (distance / pinchOrigin.distance), 0.42, 1.35);
    const worldX = (pinchOrigin.centerX - pinchOrigin.cameraX) / pinchOrigin.scale;
    const worldY = (pinchOrigin.centerY - pinchOrigin.cameraY) / pinchOrigin.scale;
    setCamera({ scale: nextScale, x: pinchOrigin.centerX - worldX * nextScale, y: pinchOrigin.centerY - worldY * nextScale });
  }
}

function pointerUp(event) {
  pointerMap.delete(event.pointerId);
  if (pointerMap.size === 0) {
    dragOrigin = null;
    pinchOrigin = null;
    dom.treeViewport.classList.remove("is-dragging");
    dom.dragHint.style.opacity = "0";
  } else if (pointerMap.size === 1) {
    const point = primaryPointers()[0];
    dragOrigin = { pointerX: point.x, pointerY: point.y, cameraX: camera.x, cameraY: camera.y };
    pinchOrigin = null;
  }
}

function zoomBy(amount) {
  const viewport = dom.treeViewport.getBoundingClientRect();
  const centerX = viewport.width / 2;
  const centerY = viewport.height / 2;
  const nextScale = clamp(camera.scale + amount, 0.42, 1.35);
  const worldX = (centerX - camera.x) / camera.scale;
  const worldY = (centerY - camera.y) / camera.scale;
  setCamera({ scale: nextScale, x: centerX - worldX * nextScale, y: centerY - worldY * nextScale }, { animate: true });
}

function focusNext() {
  const next = availableTechnologies(state)[0] || TECHNOLOGIES.find((technology) => !state.completed.includes(technology.id));
  if (!next) return;
  selectTechnology(next.id);
  focusTechnology(next);
}

function keyboardCamera(event) {
  if (["INPUT", "TEXTAREA", "BUTTON"].includes(event.target.tagName)) return;
  const step = event.shiftKey ? 90 : 45;
  if (event.key === "ArrowLeft") { setCamera({ x: camera.x + step }); event.preventDefault(); }
  if (event.key === "ArrowRight") { setCamera({ x: camera.x - step }); event.preventDefault(); }
  if (event.key === "ArrowUp") { setCamera({ y: camera.y + step }); event.preventDefault(); }
  if (event.key === "ArrowDown") { setCamera({ y: camera.y - step }); event.preventDefault(); }
  if (event.key === "+" || event.key === "=") zoomBy(0.12);
  if (event.key === "-") zoomBy(-0.12);
  if (event.key.toLowerCase() === "f") focusNext();
  if (event.key.toLowerCase() === "a") openArchive();
  if (event.key === "Escape") {
    closeArchive(); closeAbout();
    dom.nodeInspector.dataset.open = "false";
  }
}

function bindEvents() {
  dom.startButton.addEventListener("click", begin);
  dom.continueButton.addEventListener("click", begin);
  dom.researchButton.addEventListener("click", researchSelected);
  dom.advanceEpoch.addEventListener("click", doAdvance);
  dom.closeInspector.addEventListener("click", () => { selectedId = null; state.selectedTech = null; save(); renderNodes(); renderInspector(); });
  dom.zoomIn.addEventListener("click", () => zoomBy(0.12));
  dom.zoomOut.addEventListener("click", () => zoomBy(-0.12));
  dom.focusAvailable.addEventListener("click", focusNext);
  dom.signalLens.addEventListener("click", toggleLens);
  dom.closeArchive.addEventListener("click", closeArchive);
  dom.restartButton.addEventListener("click", restart);
  dom.openAbout.addEventListener("click", openAbout);
  dom.closeAbout.addEventListener("click", closeAbout);
  dom.soundToggle.addEventListener("click", toggleSound);
  dom.resetTutorial.addEventListener("click", () => { state.tutorialStage = 0; save(); closeAbout(); showTutorial(); });
  dom.skipTutorial.addEventListener("click", skipTutorial);
  dom.nextTutorial.addEventListener("click", advanceTutorial);
  dom.treeViewport.addEventListener("pointerdown", pointerDown);
  dom.treeViewport.addEventListener("pointermove", pointerMove);
  dom.treeViewport.addEventListener("pointerup", pointerUp);
  dom.treeViewport.addEventListener("pointercancel", pointerUp);
  dom.treeViewport.addEventListener("wheel", (event) => { event.preventDefault(); zoomBy(event.deltaY < 0 ? 0.08 : -0.08); }, { passive: false });
  window.addEventListener("keydown", keyboardCamera);
  window.addEventListener("resize", () => setCamera(camera));
}

function layoutSnapshot() {
  const visible = (element) => element && !element.hidden && element.getClientRects().length > 0;
  const inspectorRect = dom.nodeInspector.getBoundingClientRect();
  const primaryRect = dom.researchButton.getBoundingClientRect();
  const inspectorStyle = getComputedStyle(dom.nodeInspector);
  const primaryControls = [dom.startButton, dom.zoomIn, dom.zoomOut, dom.focusAvailable, dom.signalLens, dom.advanceEpoch, dom.researchButton]
    .filter((element) => visible(element))
    .map((element) => Math.round(element.getBoundingClientRect().height));
  return {
    openingVisible: dom.openingScreen.dataset.open === "true" && !dom.openingScreen.hidden,
    nodeCount: dom.nodeLayer.querySelectorAll(".tech-node").length,
    availableCount: dom.nodeLayer.querySelectorAll('[data-status="available"]').length,
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    inspectorVisible: dom.nodeInspector.dataset.open === "true" && visible(dom.nodeInspector),
    primaryVisible: visible(dom.researchButton) && !dom.researchButton.disabled,
    inspectorTop: Math.round(inspectorRect.top),
    inspectorBottom: Math.round(inspectorRect.bottom),
    inspectorHeight: Math.round(inspectorRect.height),
    inspectorCss: {
      position: inspectorStyle.position,
      top: inspectorStyle.top,
      right: inspectorStyle.right,
      bottom: inspectorStyle.bottom,
      left: inspectorStyle.left,
      width: inspectorStyle.width,
      height: inspectorStyle.height,
      maxHeight: inspectorStyle.maxHeight,
      transform: inspectorStyle.transform,
    },
    phoneMedia: matchMedia("(max-width: 760px)").matches,
    visualViewport: window.visualViewport ? { width: Math.round(window.visualViewport.width), height: Math.round(window.visualViewport.height) } : null,
    primaryTop: Math.round(primaryRect.top),
    primaryBottom: Math.round(primaryRect.bottom),
    minPrimaryTarget: primaryControls.length ? Math.min(...primaryControls) : 0,
    eventVisible: dom.eventStage.dataset.open === "true" && !dom.eventStage.hidden,
    status: state.status,
  };
}

window.__LIGHTCONE_DEBUG__ = {
  snapshot: () => JSON.parse(JSON.stringify(state)),
  layoutSnapshot,
  camera: () => ({ ...camera }),
  forceEvent(id) {
    if (!eventById.has(id)) return false;
    state.status = "playing";
    state.pendingEvent = id;
    save(); render(); return true;
  },
  revealSignal(id) {
    const token = dom.signalLayer.querySelector(`[data-signal-id="${id}"]`);
    if (!token) return false;
    token.classList.add("is-era-visible", "is-visible");
    token.setAttribute("aria-hidden", "false");
    token.tabIndex = 0;
    return true;
  },
  forceVictory() {
    state.completed = [...new Set([...state.completed, ...PILLAR_IDS.slice(0, 3), "future-light-cone"])];
    state.status = "victory";
    state.score = computeScore(state);
    state.lastAction = "Debug oracle opened the Future Light Cone.";
    save(); render(); showEnding(); return true;
  },
  forceDefeat() {
    state.completed = [...new Set([...state.completed, "curiosity", "hearth-fire", "wayfinding", "computation", "electricity", "clean-grid", "open-models", "agent-swarms"])];
    state.eventHistory = [...(state.eventHistory || []), { eventId: "model-monday", choiceId: "hardwire", epoch: Math.max(4, state.epoch) }];
    state.status = "defeat-muddle";
    state.muddle = 100;
    state.muddleRate = Math.max(8, state.muddleRate);
    state.score = computeScore(state);
    state.lastAction = "Debug oracle reached critical Muddle through a real pressure path.";
    save(); render(); showEnding(); return true;
  },
};

renderStaticWorld();
bindEvents();
dom.continueButton.hidden = !hadStoredGame;
dom.soundToggle.textContent = state.soundMuted ? "sound off" : "sound on";
dom.soundToggle.setAttribute("aria-pressed", String(state.soundMuted));
render();
setInitialCamera();
if (state.status !== "playing") showEnding();
