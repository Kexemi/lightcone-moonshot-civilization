import { TECHNOLOGIES, EVENTS, SIGNALS, PILLAR_IDS, techById, eventById, signalById } from "./content.js";

export const GAME_SCHEMA_VERSION = 1;
export const MAX_EPOCH = 30;
export const MUDDLE_LIMIT = 100;
const EVENT_EPOCHS = new Set([4, 8, 12, 16, 20, 24, 28]);
const RESOURCE_KEYS = ["insight", "energy", "trust"];

function seededShuffle(values, seed) {
  const result = [...values];
  let state = (Number(seed) >>> 0) || 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createGame({ seed = Math.floor(Date.now() % 2147483647) } = {}) {
  return {
    schemaVersion: GAME_SCHEMA_VERSION,
    seed,
    status: "playing",
    epoch: 1,
    era: 0,
    resources: { insight: 10, energy: 10, trust: 10 },
    rates: { insight: 2, energy: 2, trust: 2 },
    muddle: 12,
    muddleRate: 3,
    completed: [],
    resonances: [],
    selectedTech: null,
    researchUsed: false,
    pendingEvent: null,
    eventDeck: seededShuffle(EVENTS.map((event) => event.id), seed),
    eventHistory: [],
    discoveredSignals: [],
    tutorialStage: 0,
    soundMuted: false,
    score: 0,
    lastAction: "A young civilization wakes beneath an unfinished sky.",
  };
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function canAfford(state, technology) {
  return RESOURCE_KEYS.every((key) => (state.resources[key] || 0) >= (technology.costs[key] || 0));
}

function prerequisitesMet(state, technology) {
  if (!technology.prerequisites.every((id) => state.completed.includes(id))) return false;
  if (!technology.requiresAny) return true;
  const count = technology.requiresAny.ids.filter((id) => state.completed.includes(id)).length;
  return count >= technology.requiresAny.count;
}

export function deriveTechState(state, technology) {
  if (!technology) return { status: "missing", missing: [], affordable: false };
  if (state.completed.includes(technology.id)) return { status: "completed", missing: [], affordable: true };

  const missing = technology.prerequisites.filter((id) => !state.completed.includes(id));
  if (technology.requiresAny) {
    const completedCount = technology.requiresAny.ids.filter((id) => state.completed.includes(id)).length;
    if (completedCount < technology.requiresAny.count) {
      missing.push(`${technology.requiresAny.count - completedCount} more endgame pillar${technology.requiresAny.count - completedCount === 1 ? "" : "s"}`);
    }
  }
  if (missing.length || !prerequisitesMet(state, technology)) return { status: "locked", missing, affordable: false };
  const affordable = canAfford(state, technology);
  if (!affordable) return { status: "unaffordable", missing: [], affordable: false };
  if (state.status !== "playing") return { status: "closed", missing: [], affordable: true };
  if (state.researchUsed || state.pendingEvent) return { status: "focus-spent", missing: [], affordable: true };
  return { status: "available", missing: [], affordable: true };
}

function applyDelta(target, delta = {}, { clamp = false } = {}) {
  for (const [key, amount] of Object.entries(delta)) {
    target[key] = (target[key] || 0) + amount;
    if (clamp) target[key] = Math.max(0, target[key]);
  }
}

function applyEffects(state, effects = {}) {
  applyDelta(state.resources, effects.resources, { clamp: true });
  applyDelta(state.rates, effects.rates);
  for (const key of RESOURCE_KEYS) state.rates[key] = Math.max(0, state.rates[key] || 0);
  state.muddle = Math.max(0, Math.min(MUDDLE_LIMIT, state.muddle + (effects.muddle || 0)));
  state.muddleRate = Math.max(0, state.muddleRate + (effects.muddleRate || 0));
}

function updateEra(state) {
  state.era = state.completed.reduce((highest, id) => Math.max(highest, techById.get(id)?.era || 0), 0);
}

function maybeAwardResonance(state, lane) {
  if (state.resonances.includes(lane)) return false;
  const laneCount = state.completed.filter((id) => techById.get(id)?.lane === lane).length;
  if (laneCount < 3) return false;
  state.resonances.push(lane);
  state.resources.trust += 6;
  state.lastAction = `${state.lastAction} ${lane[0].toUpperCase()}${lane.slice(1)} resonance earns +6 Trust.`;
  return true;
}

function failWithoutMutation(state, reason) {
  return { ok: false, reason, state };
}

export function researchTech(state, technologyId) {
  const technology = techById.get(technologyId);
  if (!technology) return failWithoutMutation(state, "missing");
  if (state.status !== "playing") return failWithoutMutation(state, "run-closed");
  if (state.completed.includes(technologyId)) return failWithoutMutation(state, "completed");
  if (!prerequisitesMet(state, technology)) return failWithoutMutation(state, "locked");
  if (!canAfford(state, technology)) return failWithoutMutation(state, "unaffordable");
  if (state.pendingEvent) return failWithoutMutation(state, "event-pending");
  if (state.researchUsed) return failWithoutMutation(state, "focus-spent");

  for (const key of RESOURCE_KEYS) state.resources[key] -= technology.costs[key] || 0;
  applyEffects(state, technology.effects);
  state.completed.push(technologyId);
  state.selectedTech = technologyId;
  state.researchUsed = true;
  state.lastAction = `${technology.title} changes what civilization can attempt.`;
  maybeAwardResonance(state, technology.lane);
  updateEra(state);

  if (technologyId === "future-light-cone") {
    state.status = "victory";
    state.score = computeScore(state);
    state.lastAction = "The Future Light Cone opens. More humane futures remain reachable.";
  }
  return { ok: true, technology, state };
}

function nextEvent(state) {
  while (state.eventDeck.length) {
    const id = state.eventDeck.shift();
    if (!state.eventHistory.some((record) => record.eventId === id)) return id;
  }
  return null;
}

export function advanceEpoch(state) {
  if (state.status !== "playing") return failWithoutMutation(state, "run-closed");
  if (state.pendingEvent) return failWithoutMutation(state, "event-pending");

  state.epoch += 1;
  applyDelta(state.resources, state.rates, { clamp: true });
  state.muddle = Math.max(0, Math.min(MUDDLE_LIMIT, state.muddle + state.muddleRate));
  state.researchUsed = false;
  state.selectedTech = null;
  state.lastAction = `Epoch ${state.epoch}: the civilization collects its yield; Muddle grows by ${state.muddleRate}.`;

  if (state.muddle >= MUDDLE_LIMIT) {
    state.status = "defeat-muddle";
    state.score = computeScore(state);
    state.lastAction = "Muddle reaches critical mass. Capability can no longer become accepted action.";
  } else if (state.epoch >= MAX_EPOCH) {
    state.status = "defeat-horizon";
    state.score = computeScore(state);
    state.lastAction = "The horizon closes before the civilization can join its moonshots.";
  } else if (EVENT_EPOCHS.has(state.epoch)) {
    state.pendingEvent = nextEvent(state);
    if (state.pendingEvent) state.lastAction = eventById.get(state.pendingEvent)?.title || "A choice arrives.";
  }
  return { ok: true, state };
}

export function chooseEvent(state, choiceId) {
  if (state.status !== "playing") return failWithoutMutation(state, "run-closed");
  if (!state.pendingEvent) return failWithoutMutation(state, "no-event");
  const event = eventById.get(state.pendingEvent);
  const choice = event?.choices.find((item) => item.id === choiceId);
  if (!choice) return failWithoutMutation(state, "missing-choice");

  applyEffects(state, choice.effects);
  state.eventHistory.push({ eventId: event.id, choiceId: choice.id, epoch: state.epoch });
  state.pendingEvent = null;
  state.lastAction = choice.outcome;
  if (state.muddle >= MUDDLE_LIMIT) {
    state.status = "defeat-muddle";
    state.score = computeScore(state);
  }
  return { ok: true, event, choice, state };
}

export function discoverSignal(state, signalId) {
  const signal = signalById.get(signalId);
  if (!signal) return failWithoutMutation(state, "missing");
  if (state.discoveredSignals.includes(signalId)) return failWithoutMutation(state, "already-discovered");
  state.discoveredSignals.push(signalId);
  state.resources.trust += signal.rewardTrust;
  state.lastAction = `Hidden signal found: ${signal.title}. +${signal.rewardTrust} Trust.`;
  return { ok: true, signal, state };
}

export function availableTechnologies(state) {
  return TECHNOLOGIES.filter((technology) => deriveTechState(state, technology).status === "available");
}

export function explainOutcome(state) {
  if (state.status === "victory") {
    return PILLAR_IDS
      .filter((id) => state.completed.includes(id))
      .slice(0, 3)
      .map((id) => ({
        cause: techById.get(id)?.title || id,
        remedy: techById.get(id)?.consequence || "This pillar helped keep the future open.",
      }));
  }

  if (state.status === "defeat-muddle") {
    const lessons = [];
    const technologyBurdens = state.completed
      .map((id) => techById.get(id))
      .filter(Boolean)
      .map((technology) => ({
        technology,
        burden: Math.max(0, technology.effects.muddle || 0) + Math.max(0, technology.effects.muddleRate || 0) * 6,
      }))
      .filter((entry) => entry.burden > 0)
      .sort((a, b) => b.burden - a.burden);
    for (const { technology } of technologyBurdens.slice(0, 2)) {
      lessons.push({
        cause: technology.title,
        remedy: `${technology.title} increased coordination pressure. Pair it earlier with Agency, Life, or Plenty discoveries that reduce Muddle.`,
      });
    }

    const eventBurdens = (state.eventHistory || [])
      .map((record) => {
        const event = eventById.get(record.eventId);
        const choice = event?.choices.find((item) => item.id === record.choiceId);
        const burden = Math.max(0, choice?.effects?.muddle || 0) + Math.max(0, choice?.effects?.muddleRate || 0) * 6;
        return { event, choice, burden };
      })
      .filter((entry) => entry.choice && entry.burden > 0)
      .sort((a, b) => b.burden - a.burden);
    for (const { event, choice } of eventBurdens.slice(0, 2)) {
      lessons.push({
        cause: `${choice.label} · ${event.title}`,
        remedy: `This choice accelerated Muddle. On the next run, compare its short-term gain against the alternative’s Trust or verification benefit.`,
      });
    }

    if (lessons.length < 2 && state.muddleRate >= 5) {
      lessons.push({
        cause: `${state.muddleRate} Muddle each epoch`,
        remedy: "Lower the pressure rate before advancing repeatedly; Proof Markets, High-Trust Governance, and regenerative paths can reverse it.",
      });
    }
    if (lessons.length < 2) {
      lessons.push({
        cause: "Capability outran verification",
        remedy: "Do not advance on raw production alone. Build Trust and Muddle relief before the next acceleration tier.",
      });
    }
    return lessons.slice(0, 3);
  }

  const missingPillars = PILLAR_IDS.filter((id) => !state.completed.includes(id)).slice(0, 3);
  return missingPillars.map((id) => ({
    cause: `${techById.get(id)?.title || id} remained unfinished`,
    remedy: "Commit to its prerequisite lane earlier, then cross into the other two pillars before Epoch 26.",
  }));
}

export function computeScore(state) {
  const resourceScore = RESOURCE_KEYS.reduce((sum, key) => sum + Math.max(0, state.resources[key] || 0), 0);
  const pillarCount = PILLAR_IDS.filter((id) => state.completed.includes(id)).length;
  const base = (state.completed.length * 110)
    + (state.discoveredSignals.length * 75)
    + (state.resonances.length * 90)
    + (pillarCount * 240)
    + resourceScore
    + Math.max(0, MUDDLE_LIMIT - state.muddle) * 6
    + Math.max(0, MAX_EPOCH - state.epoch) * 15;
  return Math.max(0, Math.round(base + (state.status === "victory" ? 1000 : 0)));
}

export function serializeGame(state) {
  return JSON.stringify(state);
}

function validState(value) {
  const validStatuses = new Set(["playing", "victory", "defeat-muddle", "defeat-horizon"]);
  const validLanes = new Set(TECHNOLOGIES.map((technology) => technology.lane));
  const validEventRecord = (record) => {
    if (!record || typeof record !== "object" || !eventById.has(record.eventId) || !Number.isInteger(record.epoch)) return false;
    return eventById.get(record.eventId).choices.some((choice) => choice.id === record.choiceId);
  };

  return value
    && typeof value === "object"
    && value.schemaVersion === GAME_SCHEMA_VERSION
    && Number.isInteger(value.seed)
    && Number.isInteger(value.epoch) && value.epoch >= 1 && value.epoch <= MAX_EPOCH
    && Number.isInteger(value.era) && value.era >= 0 && value.era < 6
    && validStatuses.has(value.status)
    && Number.isFinite(value.muddle) && value.muddle >= 0 && value.muddle <= MUDDLE_LIMIT
    && Number.isFinite(value.muddleRate) && value.muddleRate >= 0
    && RESOURCE_KEYS.every((key) => Number.isFinite(value.resources?.[key]) && value.resources[key] >= 0)
    && RESOURCE_KEYS.every((key) => Number.isFinite(value.rates?.[key]) && value.rates[key] >= 0)
    && Array.isArray(value.completed)
    && value.completed.every((id) => techById.has(id))
    && new Set(value.completed).size === value.completed.length
    && (value.selectedTech === null || techById.has(value.selectedTech))
    && typeof value.researchUsed === "boolean"
    && (value.pendingEvent === null || eventById.has(value.pendingEvent))
    && Array.isArray(value.eventDeck)
    && value.eventDeck.every((id) => eventById.has(id))
    && new Set(value.eventDeck).size === value.eventDeck.length
    && Array.isArray(value.eventHistory)
    && value.eventHistory.every(validEventRecord)
    && Array.isArray(value.resonances)
    && value.resonances.every((lane) => validLanes.has(lane))
    && new Set(value.resonances).size === value.resonances.length
    && Array.isArray(value.discoveredSignals)
    && value.discoveredSignals.every((id) => signalById.has(id))
    && new Set(value.discoveredSignals).size === value.discoveredSignals.length
    && Number.isInteger(value.tutorialStage) && value.tutorialStage >= 0 && value.tutorialStage <= 3
    && typeof value.soundMuted === "boolean"
    && Number.isFinite(value.score) && value.score >= 0
    && typeof value.lastAction === "string" && value.lastAction.length <= 500;
}

export function restoreGame(serialized, fallbackOptions = {}) {
  try {
    const parsed = typeof serialized === "string" ? JSON.parse(serialized) : cloneState(serialized);
    if (!validState(parsed)) return createGame(fallbackOptions);
    return parsed;
  } catch {
    return createGame(fallbackOptions);
  }
}

export function resetGame(options = {}) {
  return createGame(options);
}
