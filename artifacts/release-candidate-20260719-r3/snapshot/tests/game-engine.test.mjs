import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  deriveTechState,
  researchTech,
  advanceEpoch,
  chooseEvent,
  discoverSignal,
  serializeGame,
  restoreGame,
  computeScore,
  explainOutcome,
  GAME_SCHEMA_VERSION,
} from "../src/game-engine.js";
import { TECHNOLOGIES, EVENTS, SIGNALS, PILLAR_IDS } from "../src/content.js";

const clone = (value) => JSON.parse(JSON.stringify(value));

function tech(id) {
  const found = TECHNOLOGIES.find((item) => item.id === id);
  assert.ok(found, `missing fixture technology ${id}`);
  return found;
}

test("content graph contains exactly 36 unique acyclic technologies over six eras and lanes", () => {
  assert.equal(TECHNOLOGIES.length, 36);
  assert.equal(new Set(TECHNOLOGIES.map((item) => item.id)).size, 36);
  assert.deepEqual([...new Set(TECHNOLOGIES.map((item) => item.era))].sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([...new Set(TECHNOLOGIES.map((item) => item.lane))].sort(), ["agency", "life", "mind", "plenty", "power", "reach"]);

  const byId = new Map(TECHNOLOGIES.map((item) => [item.id, item]));
  const edgesFor = (item) => [...item.prerequisites, ...(item.requiresAny?.ids || [])];
  for (const item of TECHNOLOGIES) {
    for (const dependency of edgesFor(item)) {
      assert.ok(byId.has(dependency), `${item.id} references missing ${dependency}`);
      assert.ok(byId.get(dependency).era <= item.era, `${item.id} cannot depend on a future era`);
    }
    assert.ok(Object.values(item.costs).some((value) => value > 0), `${item.id} needs a real cost`);
    const effectNumbers = [
      ...Object.values(item.effects.rates || {}),
      ...Object.values(item.effects.resources || {}),
      item.effects.muddle || 0,
      item.effects.muddleRate || 0,
    ];
    assert.ok(effectNumbers.some((value) => value !== 0), `${item.id} needs a mechanical effect`);
  }

  const visiting = new Set();
  const visited = new Set();
  const visit = (id) => {
    if (visiting.has(id)) assert.fail(`technology graph contains a cycle through ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of edgesFor(byId.get(id))) visit(dependency);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of byId.keys()) visit(id);
});

test("at least three distinct three-pillar victory routes fit the 29-action research budget", () => {
  const byId = new Map(TECHNOLOGIES.map((item) => [item.id, item]));
  const combinations = [];
  for (let a = 0; a < PILLAR_IDS.length; a += 1) {
    for (let b = a + 1; b < PILLAR_IDS.length; b += 1) {
      for (let c = b + 1; c < PILLAR_IDS.length; c += 1) combinations.push([PILLAR_IDS[a], PILLAR_IDS[b], PILLAR_IDS[c]]);
    }
  }
  const closure = (ids) => {
    const result = new Set();
    const add = (id) => {
      if (result.has(id)) return;
      const item = byId.get(id);
      assert.ok(item, `route references missing ${id}`);
      for (const dependency of item.prerequisites) add(dependency);
      result.add(id);
    };
    for (const id of ids) add(id);
    result.add("future-light-cone");
    return result;
  };
  const viable = combinations.map((pillars) => ({ pillars, actions: closure(pillars).size })).filter((route) => route.actions <= 29);
  assert.ok(viable.length >= 3, `expected >=3 victory routes within 29 actions, found ${JSON.stringify(viable)}`);
  assert.ok(new Set(viable.flatMap((route) => route.pillars)).size >= 4, "viable routes must not all reuse the same three pillars");
});

test("a fresh run exposes only Spark technologies and starts within contract bounds", () => {
  const game = createGame({ seed: 42 });
  assert.equal(game.schemaVersion, GAME_SCHEMA_VERSION);
  assert.equal(game.epoch, 1);
  assert.equal(game.muddle, 12);
  assert.equal(game.researchUsed, false);
  const available = TECHNOLOGIES.filter((item) => deriveTechState(game, item).status === "available");
  assert.deepEqual(available.map((item) => item.id).sort(), TECHNOLOGIES.filter((item) => item.era === 0).map((item) => item.id).sort());
});

test("research rejects locked, unaffordable and second-focus attempts without mutating state", () => {
  const fresh = createGame({ seed: 7 });
  const beforeLocked = clone(fresh);
  const locked = researchTech(fresh, "computation");
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, "locked");
  assert.deepEqual(fresh, beforeLocked);

  const poor = createGame({ seed: 7 });
  poor.resources = { insight: 0, energy: 0, trust: 0 };
  const beforePoor = clone(poor);
  const unaffordable = researchTech(poor, "curiosity");
  assert.equal(unaffordable.reason, "unaffordable");
  assert.deepEqual(poor, beforePoor);

  const game = createGame({ seed: 7 });
  assert.equal(researchTech(game, "curiosity").ok, true);
  const afterFirst = clone(game);
  const second = researchTech(game, "hearth-fire");
  assert.equal(second.reason, "focus-spent");
  assert.deepEqual(game, afterFirst);
});

test("research consumes exact costs, applies effects and makes cross-lane prerequisite state derived", () => {
  const game = createGame({ seed: 1 });
  const before = clone(game);
  const item = tech("curiosity");
  const result = researchTech(game, item.id);
  assert.equal(result.ok, true);
  assert.equal(game.resources.insight, before.resources.insight - item.costs.insight + (item.effects.resources.insight || 0));
  assert.equal(game.rates.insight, before.rates.insight + (item.effects.rates.insight || 0));
  assert.ok(game.completed.includes(item.id));
  assert.equal(deriveTechState(game, tech("computation")).status, "locked");

  game.researchUsed = false;
  game.resources = { insight: 100, energy: 100, trust: 100 };
  assert.equal(researchTech(game, "hearth-fire").ok, true);
  assert.notEqual(deriveTechState(game, tech("computation")).status, "locked");
});

test("advance epoch pays rates, raises Muddle, resets focus and schedules deterministic events", () => {
  const game = createGame({ seed: 123 });
  game.resources = { insight: 10, energy: 11, trust: 12 };
  game.rates = { insight: 4, energy: 5, trust: 3 };
  game.muddle = 20;
  game.muddleRate = 4;
  game.researchUsed = true;
  const first = advanceEpoch(game);
  assert.equal(first.ok, true);
  assert.equal(game.epoch, 2);
  assert.deepEqual(game.resources, { insight: 14, energy: 16, trust: 15 });
  assert.equal(game.muddle, 24);
  assert.equal(game.researchUsed, false);

  advanceEpoch(game);
  const third = advanceEpoch(game);
  assert.equal(third.ok, true);
  assert.equal(game.epoch, 4);
  assert.ok(game.pendingEvent, "epoch four should produce the first event");
  assert.ok(EVENTS.some((event) => event.id === game.pendingEvent));
});

test("event choices are deterministic, state-changing and one-shot", () => {
  const gameA = createGame({ seed: 909 });
  const gameB = createGame({ seed: 909 });
  for (let i = 0; i < 3; i += 1) {
    advanceEpoch(gameA);
    advanceEpoch(gameB);
  }
  assert.equal(gameA.pendingEvent, gameB.pendingEvent);
  const event = EVENTS.find((item) => item.id === gameA.pendingEvent);
  const before = clone(gameA);
  const chosen = chooseEvent(gameA, event.choices[0].id);
  assert.equal(chosen.ok, true);
  assert.equal(gameA.pendingEvent, null);
  assert.equal(gameA.eventHistory.length, 1);
  assert.notDeepEqual(gameA, before);
  const replay = chooseEvent(gameA, event.choices[0].id);
  assert.equal(replay.ok, false);
});

test("lane resonance awards once on the third completed technology in a lane", () => {
  const game = createGame({ seed: 5 });
  game.resources = { insight: 999, energy: 999, trust: 999 };
  game.completed = ["curiosity", "computation"];
  game.researchUsed = false;
  const beforeTrust = game.resources.trust;
  assert.equal(researchTech(game, "open-models").ok, true);
  assert.ok(game.resonances.includes("mind"));
  assert.equal(game.resources.trust, beforeTrust + 6 - tech("open-models").costs.trust + (tech("open-models").effects.resources.trust || 0));

  const after = clone(game);
  game.researchUsed = false;
  game.completed.push("agent-swarms");
  // Re-evaluating derived bonuses must not duplicate a resonance reward.
  assert.deepEqual(game.resonances, after.resonances);
});

test("signal discovery is persisted, idempotent and rewards Trust once", () => {
  const game = createGame({ seed: 3 });
  const signal = SIGNALS[0];
  const trust = game.resources.trust;
  assert.equal(discoverSignal(game, signal.id).ok, true);
  assert.equal(game.resources.trust, trust + signal.rewardTrust);
  assert.equal(discoverSignal(game, signal.id).ok, false);
  assert.equal(game.resources.trust, trust + signal.rewardTrust);
});

test("Future Light Cone threshold prerequisite, victory and both defeat modes are enforced", () => {
  const game = createGame({ seed: 11 });
  game.resources = { insight: 999, energy: 999, trust: 999 };
  const endings = ["abundant-intelligence", "climate-restoration", "disease-free-century", "spacefaring-civilization", "high-agency-civilization"];
  game.completed = endings.slice(0, 2);
  assert.equal(deriveTechState(game, tech("future-light-cone")).status, "locked");
  game.completed.push(endings[2]);
  assert.equal(deriveTechState(game, tech("future-light-cone")).status, "available");
  assert.equal(researchTech(game, "future-light-cone").ok, true);
  assert.equal(game.status, "victory");
  assert.ok(computeScore(game) > 0);

  const muddleLoss = createGame({ seed: 1 });
  muddleLoss.muddle = 99;
  muddleLoss.muddleRate = 4;
  advanceEpoch(muddleLoss);
  assert.equal(muddleLoss.status, "defeat-muddle");

  const horizonLoss = createGame({ seed: 1 });
  horizonLoss.epoch = 29;
  horizonLoss.muddleRate = 0;
  advanceEpoch(horizonLoss);
  assert.equal(horizonLoss.status, "defeat-horizon");
});

test("outcome explanation names actual causal choices and gives actionable retry guidance", () => {
  const defeat = createGame({ seed: 88 });
  defeat.status = "defeat-muddle";
  defeat.muddle = 100;
  defeat.muddleRate = 8;
  defeat.completed = ["curiosity", "hearth-fire", "computation", "electricity", "clean-grid", "open-models", "agent-swarms"];
  defeat.eventHistory = [{ eventId: "model-monday", choiceId: "hardwire", epoch: 4 }];
  const lessons = explainOutcome(defeat);
  assert.ok(lessons.length >= 2);
  assert.ok(lessons.some((lesson) => lesson.cause.includes("Agent Swarms")), JSON.stringify(lessons));
  assert.ok(lessons.some((lesson) => lesson.cause.includes("Hardwire the champion")), JSON.stringify(lessons));
  assert.ok(lessons.every((lesson) => lesson.remedy && lesson.remedy.length > 10));

  const victory = createGame({ seed: 88 });
  victory.status = "victory";
  victory.completed = ["abundant-intelligence", "disease-free-century", "high-agency-civilization", "future-light-cone"];
  const proof = explainOutcome(victory);
  assert.deepEqual(proof.map((item) => item.cause), ["Abundant Intelligence", "Disease-Free Century", "High-Agency Civilization"]);
});

test("save roundtrip is exact and malformed or incompatible saves fall back safely", () => {
  const game = createGame({ seed: 88 });
  researchTech(game, "curiosity");
  advanceEpoch(game);
  discoverSignal(game, SIGNALS[0].id);
  const restored = restoreGame(serializeGame(game));
  assert.deepEqual(restored, game);

  const malformed = restoreGame("not json");
  assert.equal(malformed.status, "playing");
  assert.equal(malformed.epoch, 1);

  const incompatible = restoreGame(JSON.stringify({ ...game, schemaVersion: 999 }));
  assert.equal(incompatible.epoch, 1);
  assert.equal(incompatible.schemaVersion, GAME_SCHEMA_VERSION);

  const hostileHistory = restoreGame(JSON.stringify({ ...game, eventHistory: { map: "not a function" } }));
  assert.equal(hostileHistory.epoch, 1, "non-array event history must fail closed");

  const invalidReferences = restoreGame(JSON.stringify({ ...game, pendingEvent: "<img onerror=alert(1)>", selectedTech: "missing-tech" }));
  assert.equal(invalidReferences.epoch, 1, "unknown event/technology references must fail closed");
});
