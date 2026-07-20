import test from "node:test";
import assert from "node:assert/strict";
import { createGame, deriveTechState, researchTech, advanceEpoch, chooseEvent } from "../src/game-engine.js";
import { TECHNOLOGIES, EVENTS, PILLAR_IDS, techById, eventById } from "../src/content.js";

const routeSets = [
  ["abundant-intelligence", "disease-free-century", "high-agency-civilization"],
  ["abundant-intelligence", "climate-restoration", "spacefaring-civilization"],
  ["climate-restoration", "disease-free-century", "high-agency-civilization"],
];

function routeClosure(pillars) {
  const result = new Set();
  const add = (id) => {
    if (result.has(id)) return;
    const item = techById.get(id);
    assert.ok(item, `missing route technology ${id}`);
    for (const dependency of item.prerequisites) add(dependency);
    result.add(id);
  };
  for (const pillar of pillars) add(pillar);
  result.add("future-light-cone");
  return result;
}

function eventChoiceScore(choice) {
  const effects = choice.effects || {};
  const rates = effects.rates || {};
  const resources = effects.resources || {};
  return ((rates.insight || 0) + (rates.energy || 0) + (rates.trust || 0)) * 12
    + ((resources.insight || 0) + (resources.energy || 0) + (resources.trust || 0))
    - (effects.muddle || 0) * 4
    - (effects.muddleRate || 0) * 18;
}

function technologyPriority(game, technology, route) {
  const rates = technology.effects.rates || {};
  const immediate = technology.effects.resources || {};
  const rateGain = (rates.insight || 0) + (rates.energy || 0) + (rates.trust || 0);
  const muddleRelief = -(technology.effects.muddle || 0) - (technology.effects.muddleRate || 0) * 6;
  const endgame = PILLAR_IDS.includes(technology.id) ? 80 : technology.id === "future-light-cone" ? 1000 : 0;
  const eraPressure = technology.era * 3;
  const affordabilityHeadroom = ["insight", "energy", "trust"].reduce((sum, key) => sum + (game.resources[key] - technology.costs[key]), 0) * 0.05;
  return endgame + rateGain * (34 - game.epoch) + muddleRelief * 3 + eraPressure + affordabilityHeadroom + (route.has(technology.id) ? 20 : -1000);
}

function simulate(pillars, seed = 20260719) {
  const game = createGame({ seed });
  const route = routeClosure(pillars);
  const trace = [];
  while (game.status === "playing" && game.epoch <= 30) {
    if (game.pendingEvent) {
      const event = eventById.get(game.pendingEvent);
      const choice = [...event.choices].sort((a, b) => eventChoiceScore(b) - eventChoiceScore(a))[0];
      const result = chooseEvent(game, choice.id);
      assert.equal(result.ok, true);
      trace.push({ epoch: game.epoch, action: `event:${event.id}:${choice.id}`, muddle: game.muddle, resources: { ...game.resources } });
      continue;
    }

    const candidates = TECHNOLOGIES
      .filter((technology) => route.has(technology.id) && !game.completed.includes(technology.id))
      .filter((technology) => deriveTechState(game, technology).status === "available")
      .sort((a, b) => technologyPriority(game, b, route) - technologyPriority(game, a, route));

    if (candidates.length) {
      const chosen = candidates[0];
      const result = researchTech(game, chosen.id);
      assert.equal(result.ok, true);
      trace.push({ epoch: game.epoch, action: `research:${chosen.id}`, muddle: game.muddle, resources: { ...game.resources } });
      if (game.status === "victory") break;
    } else {
      trace.push({ epoch: game.epoch, action: "wait", muddle: game.muddle, resources: { ...game.resources } });
    }

    if (game.status === "playing") advanceEpoch(game);
  }
  return { game, trace, route: [...route] };
}

test("three mechanically distinct pillar routes can win under real economy and Muddle pressure", () => {
  const reports = routeSets.map((pillars, index) => ({ pillars, ...simulate(pillars, 20260719 + index) }));
  for (const report of reports) {
    assert.equal(report.game.status, "victory", `route failed: ${JSON.stringify({ pillars: report.pillars, status: report.game.status, epoch: report.game.epoch, muddle: report.game.muddle, completed: report.game.completed, tail: report.trace.slice(-6) })}`);
    assert.ok(report.game.epoch <= 29, `route won too late: ${JSON.stringify({ pillars: report.pillars, epoch: report.game.epoch })}`);
    assert.ok(report.game.muddle < 100);
  }
  assert.ok(new Set(reports.map((report) => report.game.completed.join("|"))).size >= 3, "routes should produce distinct completed sets");
});

test("no fixed event in the pool has a strictly dominant choice across rates, resources and Muddle", () => {
  for (const event of EVENTS) {
    assert.equal(event.choices.length, 2, `${event.id} must present exactly two legible choices`);
    const [a, b] = event.choices;
    const dimensions = (choice) => {
      const effects = choice.effects || {};
      return [
        effects.resources?.insight || 0,
        effects.resources?.energy || 0,
        effects.resources?.trust || 0,
        effects.rates?.insight || 0,
        effects.rates?.energy || 0,
        effects.rates?.trust || 0,
        -(effects.muddle || 0),
        -(effects.muddleRate || 0),
      ];
    };
    const ad = dimensions(a);
    const bd = dimensions(b);
    const aDominates = ad.every((value, i) => value >= bd[i]) && ad.some((value, i) => value > bd[i]);
    const bDominates = bd.every((value, i) => value >= ad[i]) && bd.some((value, i) => value > ad[i]);
    assert.equal(aDominates || bDominates, false, `${event.id} contains a strictly dominant option`);
  }
});
