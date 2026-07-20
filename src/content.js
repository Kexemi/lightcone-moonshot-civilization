const LANE_ORDER = ["mind", "power", "life", "reach", "agency", "plenty"];
const tech = (id, title, era, lane, prerequisites, costs, effects, summary, consequence, icon, extra = {}) => ({
  id,
  title,
  era,
  lane,
  x: 170 + era * 390,
  y: 150 + LANE_ORDER.indexOf(lane) * 190,
  prerequisites,
  requiresAny: null,
  costs,
  effects: {
    rates: {},
    resources: {},
    muddle: 0,
    muddleRate: 0,
    ...effects,
    rates: { ...(effects.rates || {}) },
    resources: { ...(effects.resources || {}) },
  },
  summary,
  consequence,
  eureka: extra.eureka || "Make the idea real before asking history to believe it.",
  icon,
  ...extra,
});

export const ERAS = [
  { id: 0, name: "Spark", subtitle: "A fire. A question. A promise.", horizon: "camp" },
  { id: 1, name: "Acceleration", subtitle: "Knowledge begins moving faster than memory.", horizon: "city" },
  { id: 2, name: "Takeoff", subtitle: "Tools learn to improve the tools.", horizon: "network" },
  { id: 3, name: "Abundance Engine", subtitle: "Capability scales; responsibility must catch it.", horizon: "megacity" },
  { id: 4, name: "Stewardship", subtitle: "The future is governed by what earns trust.", horizon: "planet" },
  { id: 5, name: "Light Cone", subtitle: "Many futures become reachable. Choose a humane one.", horizon: "stars" },
];

export const LANES = [
  { id: "mind", name: "Mind", color: "#65d8ff", glyph: "◉" },
  { id: "power", name: "Power", color: "#ffd166", glyph: "ϟ" },
  { id: "life", name: "Life", color: "#70e1a1", glyph: "✦" },
  { id: "reach", name: "Reach", color: "#b99cff", glyph: "↗" },
  { id: "agency", name: "Agency", color: "#ff8f8f", glyph: "◇" },
  { id: "plenty", name: "Plenty", color: "#7de0d2", glyph: "∞" },
];

export const TECHNOLOGIES = [
  tech("curiosity", "Curiosity", 0, "mind", [], { insight: 4, energy: 0, trust: 1 }, { rates: { insight: 2 } }, "Turn wonder into a repeatable practice.", "+2 Insight each epoch.", "?", { eureka: "Inspect three locked discoveries before choosing." }),
  tech("hearth-fire", "Hearth Fire", 0, "power", [], { insight: 1, energy: 4, trust: 0 }, { rates: { energy: 2 } }, "Store sunlight, share warmth, lengthen the working day.", "+2 Energy each epoch.", "△"),
  tech("healing-herbs", "Healing Herbs", 0, "life", [], { insight: 2, energy: 1, trust: 3 }, { resources: { trust: 2 }, muddle: -2 }, "Observation becomes care instead of superstition.", "+2 Trust now; −2 Muddle.", "✚"),
  tech("wayfinding", "Wayfinding", 0, "reach", [], { insight: 3, energy: 2, trust: 1 }, { rates: { insight: 1, energy: 1 } }, "Map the horizon and return with the map intact.", "+1 Insight and +1 Energy each epoch.", "⌁"),
  tech("shared-stories", "Shared Stories", 0, "agency", [], { insight: 1, energy: 0, trust: 4 }, { rates: { trust: 2 }, muddleRate: -1 }, "Coordinate strangers through memory, meaning and warning.", "+2 Trust each epoch; Muddle growth −1.", "◫"),
  tech("cultivation", "Cultivation", 0, "plenty", [], { insight: 1, energy: 3, trust: 2 }, { rates: { energy: 1, trust: 1 }, resources: { energy: 2 } }, "Invest today so tomorrow arrives with surplus.", "+1 Energy and Trust each epoch; +2 Energy now.", "♢"),

  tech("computation", "Computation", 1, "mind", ["curiosity", "hearth-fire"], { insight: 8, energy: 5, trust: 1 }, { rates: { insight: 3 }, muddleRate: 1 }, "Move reasoning from memory into machinery.", "+3 Insight each epoch; Muddle growth +1.", "01"),
  tech("electricity", "Electricity", 1, "power", ["hearth-fire", "wayfinding"], { insight: 5, energy: 8, trust: 1 }, { rates: { energy: 4 }, muddle: 2 }, "Make useful work flow through a wire.", "+4 Energy each epoch; +2 Muddle now.", "ϟ"),
  tech("germ-theory", "Germ Theory", 1, "life", ["healing-herbs", "cultivation"], { insight: 7, energy: 3, trust: 4 }, { rates: { trust: 3 }, muddle: -6 }, "Name the invisible cause and prevention becomes possible.", "+3 Trust each epoch; −6 Muddle.", "✣"),
  tech("flight", "Flight", 1, "reach", ["wayfinding", "shared-stories"], { insight: 6, energy: 6, trust: 3 }, { rates: { insight: 1, energy: 2 }, resources: { trust: 2 } }, "Trade the road for the third dimension.", "+1 Insight, +2 Energy each epoch; +2 Trust now.", "⌃"),
  tech("civic-ledgers", "Civic Ledgers", 1, "agency", ["shared-stories", "cultivation"], { insight: 4, energy: 1, trust: 7 }, { rates: { trust: 3 }, muddleRate: -1 }, "Make promises, ownership and failure inspectable.", "+3 Trust each epoch; Muddle growth −1.", "▤"),
  tech("mechanized-agriculture", "Mechanized Agriculture", 1, "plenty", ["cultivation", "hearth-fire"], { insight: 4, energy: 7, trust: 3 }, { rates: { energy: 3, trust: 1 }, muddle: 2 }, "Turn muscle into machinery without forgetting soil.", "+3 Energy and +1 Trust each epoch; +2 Muddle.", "⋈"),

  tech("open-models", "Open Models", 2, "mind", ["computation"], { insight: 12, energy: 7, trust: 2 }, { rates: { insight: 4 }, resources: { trust: 2 }, muddleRate: 1 }, "Let many minds inspect, adapt and replace the engine.", "+4 Insight each epoch; +2 Trust now; Muddle growth +1.", "{ }", { eureka: "Complete a model switch without losing the run." }),
  tech("clean-grid", "Clean Grid", 2, "power", ["electricity", "mechanized-agriculture"], { insight: 8, energy: 12, trust: 3 }, { rates: { energy: 5 }, muddleRate: -1 }, "Coordinate many sources into resilient power.", "+5 Energy each epoch; Muddle growth −1.", "▦"),
  tech("programmable-biology", "Programmable Biology", 2, "life", ["germ-theory", "computation"], { insight: 11, energy: 5, trust: 6 }, { rates: { insight: 2, trust: 3 }, muddle: 4 }, "Move from observing life to writing bounded instructions.", "+2 Insight, +3 Trust each epoch; +4 Muddle.", "DNA"),
  tech("reusable-launch", "Reusable Launch", 2, "reach", ["flight", "electricity"], { insight: 8, energy: 11, trust: 4 }, { rates: { energy: 3, insight: 2 }, muddle: 2 }, "Make the sky a route instead of a stunt.", "+3 Energy and +2 Insight each epoch; +2 Muddle.", "↟"),
  tech("incentive-prizes", "Incentive Prizes", 2, "agency", ["civic-ledgers", "flight"], { insight: 6, energy: 4, trust: 10 }, { rates: { trust: 4, insight: 1 }, muddle: -3 }, "Pay for verified breakthroughs, not convincing proposals.", "+4 Trust, +1 Insight each epoch; −3 Muddle.", "◎"),
  tech("circular-industry", "Circular Industry", 2, "plenty", ["mechanized-agriculture", "civic-ledgers"], { insight: 7, energy: 10, trust: 6 }, { rates: { energy: 3, trust: 2 }, muddleRate: -1 }, "Design waste as somebody else’s input.", "+3 Energy, +2 Trust each epoch; Muddle growth −1.", "⟳"),

  tech("agent-swarms", "Agent Swarms", 3, "mind", ["open-models", "clean-grid"], { insight: 18, energy: 13, trust: 6 }, { rates: { insight: 7 }, muddleRate: 3 }, "Parallelize cognition—and inherit a verification backlog.", "+7 Insight each epoch; Muddle growth +3.", "⁙"),
  tech("fusion-grid", "Fusion Grid", 3, "power", ["clean-grid", "open-models"], { insight: 15, energy: 18, trust: 7 }, { rates: { energy: 8 }, muddle: 5 }, "Hold a star long enough to power ordinary life.", "+8 Energy each epoch; +5 Muddle.", "☼"),
  tech("precision-medicine", "Precision Medicine", 3, "life", ["programmable-biology", "open-models"], { insight: 17, energy: 8, trust: 11 }, { rates: { trust: 6, insight: 2 }, muddle: -5 }, "Treat the person rather than the average.", "+6 Trust, +2 Insight each epoch; −5 Muddle.", "✥"),
  tech("orbital-industry", "Orbital Industry", 3, "reach", ["reusable-launch", "circular-industry"], { insight: 13, energy: 17, trust: 8 }, { rates: { energy: 5, insight: 3 }, muddleRate: 1 }, "Move dangerous and delicate making beyond the atmosphere.", "+5 Energy, +3 Insight each epoch; Muddle growth +1.", "◌"),
  tech("proof-markets", "Proof Markets", 3, "agency", ["incentive-prizes", "open-models"], { insight: 12, energy: 5, trust: 17 }, { rates: { trust: 7 }, muddleRate: -2 }, "Reward outcomes only when evidence survives a hostile read.", "+7 Trust each epoch; Muddle growth −2.", "✓"),
  tech("abundant-manufacturing", "Abundant Manufacturing", 3, "plenty", ["circular-industry", "clean-grid"], { insight: 11, energy: 18, trust: 9 }, { rates: { energy: 5, trust: 3 }, muddle: 3 }, "Turn designs into local matter with fewer brittle chains.", "+5 Energy, +3 Trust each epoch; +3 Muddle.", "⬡"),

  tech("hyperforecasting", "Hyperforecasting", 4, "mind", ["agent-swarms", "proof-markets"], { insight: 25, energy: 12, trust: 16 }, { rates: { insight: 8, trust: 2 }, muddleRate: 1 }, "Predict the consequence—and remember deployment changes the target.", "+8 Insight, +2 Trust each epoch; Muddle growth +1.", "∿"),
  tech("planetary-energy", "Planetary Energy", 4, "power", ["fusion-grid", "abundant-manufacturing"], { insight: 20, energy: 27, trust: 12 }, { rates: { energy: 10 }, muddleRate: -1 }, "Make clean power boring, distributed and difficult to capture.", "+10 Energy each epoch; Muddle growth −1.", "⊙"),
  tech("longevity-escape", "Longevity Escape", 4, "life", ["precision-medicine", "proof-markets"], { insight: 25, energy: 13, trust: 20 }, { rates: { trust: 8, insight: 3 }, muddle: -8 }, "Repair damage faster than time creates it.", "+8 Trust, +3 Insight each epoch; −8 Muddle.", "∞"),
  tech("lunar-cities", "Lunar Cities", 4, "reach", ["orbital-industry", "fusion-grid"], { insight: 20, energy: 26, trust: 14 }, { rates: { energy: 6, insight: 4, trust: 2 }, muddle: 4 }, "Build a second shore without abandoning the first.", "+6 Energy, +4 Insight, +2 Trust each epoch; +4 Muddle.", "◒"),
  tech("high-trust-governance", "High-Trust Governance", 4, "agency", ["proof-markets", "precision-medicine"], { insight: 17, energy: 8, trust: 28 }, { rates: { trust: 10 }, muddleRate: -3, muddle: -5 }, "Make power legible, reversible and accountable.", "+10 Trust each epoch; Muddle growth −3; −5 Muddle now.", "◈"),
  tech("regenerative-earth", "Regenerative Earth", 4, "plenty", ["abundant-manufacturing", "precision-medicine"], { insight: 18, energy: 22, trust: 20 }, { rates: { energy: 6, trust: 5 }, muddleRate: -2 }, "Make every harvest repair the conditions for another.", "+6 Energy, +5 Trust each epoch; Muddle growth −2.", "❋"),

  tech("abundant-intelligence", "Abundant Intelligence", 5, "mind", ["hyperforecasting"], { insight: 34, energy: 18, trust: 24 }, { rates: { insight: 12, trust: 3 }, muddle: -4 }, "Put trustworthy cognition within reach of every person.", "Endgame pillar. +12 Insight, +3 Trust each epoch; −4 Muddle.", "AI"),
  tech("climate-restoration", "Climate Restoration", 5, "power", ["planetary-energy"], { insight: 28, energy: 36, trust: 22 }, { rates: { energy: 10, trust: 5 }, muddle: -12 }, "Move from slowing damage to measurably repairing systems.", "Endgame pillar. +10 Energy, +5 Trust each epoch; −12 Muddle.", "≈"),
  tech("disease-free-century", "Disease-Free Century", 5, "life", ["longevity-escape"], { insight: 34, energy: 20, trust: 32 }, { rates: { trust: 12 }, muddle: -10 }, "Make preventable disease historically strange.", "Endgame pillar. +12 Trust each epoch; −10 Muddle.", "♡"),
  tech("spacefaring-civilization", "Spacefaring Civilization", 5, "reach", ["lunar-cities"], { insight: 31, energy: 38, trust: 22 }, { rates: { energy: 9, insight: 6 }, muddle: -4 }, "Become a many-world civilization without making Earth disposable.", "Endgame pillar. +9 Energy, +6 Insight each epoch; −4 Muddle.", "✧"),
  tech("high-agency-civilization", "High-Agency Civilization", 5, "agency", ["high-trust-governance"], { insight: 28, energy: 14, trust: 40 }, { rates: { trust: 14, insight: 3 }, muddleRate: -3 }, "Give ordinary people truthful tools and meaningful vetoes.", "Endgame pillar. +14 Trust, +3 Insight each epoch; Muddle growth −3.", "☍"),
  tech("future-light-cone", "Future Light Cone", 5, "plenty", [], { insight: 42, energy: 42, trust: 42 }, { muddle: -20 }, "Open a future where more humane choices remain physically possible.", "Victory: three unlike moonshots converge into durable abundance.", "◬", {
    requiresAny: {
      ids: ["abundant-intelligence", "climate-restoration", "disease-free-century", "spacefaring-civilization", "high-agency-civilization"],
      count: 3,
    },
    eureka: "Complete three endgame pillars across distinct lanes.",
  }),
];

const choice = (id, label, stakes, effects, outcome) => ({ id, label, stakes, effects, outcome });
const event = (id, title, kicker, body, image, choices) => ({ id, title, kicker, body, image, choices });

export const EVENTS = [
  event("model-monday", "Model Monday", "The champion has a shelf life measured in meetings.", "A brilliant new model arrives before your last procurement committee has finished choosing the old one.", "assets/events/model-monday.svg", [
    choice("hardwire", "Hardwire the champion", "+6 Insight now · +2 Muddle rate", { resources: { insight: 6 }, muddleRate: 2 }, "The demo flies. Every later switch becomes a renovation."),
    choice("hotswap", "Fund the hot-swap standard", "−4 Energy now · +2 Trust rate · −1 Muddle rate", { resources: { energy: -4 }, rates: { trust: 2 }, muddleRate: -1 }, "The launch waits. The civilization learns to replace an engine without replacing itself."),
  ]),
  event("giant-rfp", "The Giant RFP", "The committee requests certainty from a moving frontier.", "A perfect 900-page procurement process will finish in eleven months. A bounded trial can start tomorrow.", "assets/events/giant-rfp.svg", [
    choice("committee", "Wait for consensus", "+5 Trust now · +5 Muddle", { resources: { trust: 5 }, muddle: 5 }, "Everyone signs. Nobody arrives early."),
    choice("trial", "Run a bounded trial", "−3 Trust now · +3 Insight rate", { resources: { trust: -3 }, rates: { insight: 3 } }, "The trial is narrow enough to fail safely and real enough to teach."),
  ]),
  event("ten-ten", "Ten Percent / Ten Times", "Two proposals enter the observatory.", "One promises a safe ten-percent improvement. The other could change the cost curve—or vanish in smoke.", "assets/events/ten-ten.svg", [
    choice("increment", "Bank the ten percent", "+7 Energy now · −3 Muddle", { resources: { energy: 7 }, muddle: -3 }, "The civilization gets reliably better at what it already does."),
    choice("moonshot", "Fund the ten-times attempt", "−6 Energy now · +5 Insight rate · +4 Muddle", { resources: { energy: -6 }, rates: { insight: 5 }, muddle: 4 }, "A bold lab opens. It attracts brilliance and paperwork in equal measure."),
  ]),
  event("bunny-protocol", "The Bunny Protocol", "A robot finds a rabbit in the test range.", "The benchmark says continue. A small life is directly in the path. Decide what performance is for.", "assets/events/bunny-protocol.svg", [
    choice("throughput", "Protect the benchmark", "+4 Insight now · −4 Trust", { resources: { insight: 4, trust: -4 } }, "The chart stays clean. The room gets quieter."),
    choice("tickle", "Tickle the bunny", "+7 Trust now · −2 Energy", { resources: { trust: 7, energy: -2 } }, "The rabbit contributes no tokens. Civilization remembers why it was optimizing."),
  ]),
  event("orchid-server", "Orchid in the Server Room", "A flower survives where the chillers fail.", "Its leaves move heat with an elegance your cooling design lacks.", "assets/events/orchid-server.svg", [
    choice("biomimic", "Study the orchid", "−4 Insight now · +3 Energy rate", { resources: { insight: -4 }, rates: { energy: 3 } }, "The next cooling loop looks less like plumbing and more like a leaf."),
    choice("hall", "Build another server hall", "+7 Insight now · +2 Muddle rate", { resources: { insight: 7 }, muddleRate: 2 }, "Capacity returns immediately. So does the electricity bill."),
  ]),
  event("prize-beacon", "Prize Beacon", "A hard problem has no natural owner.", "You can fund the usual applicants—or put a bright reward on a verified outcome.", "assets/events/prize-beacon.svg", [
    choice("grant", "Convene the grant panel", "+6 Trust now · −2 Insight rate", { resources: { trust: 6 }, rates: { insight: -2 } }, "The process is careful, fair and magnificently slow."),
    choice("prize", "Light the prize beacon", "−5 Energy now · +3 Insight and Trust rate", { resources: { energy: -5 }, rates: { insight: 3, trust: 3 } }, "Unexpected teams arrive from outside the map."),
  ]),
  event("muddle-hearing", "The Muddle Hearing", "A celebrated program failed its first hostile test.", "The failure can be softened for the public—or published with the repair.", "assets/events/muddle-hearing.svg", [
    choice("hide", "Protect the narrative", "+5 Trust now · +10 Muddle", { resources: { trust: 5 }, muddle: 10 }, "Approval holds for one epoch. The hidden crack becomes architecture."),
    choice("receipt", "Publish the receipt", "−5 Trust now · −12 Muddle · +2 Trust rate", { resources: { trust: -5 }, rates: { trust: 2 }, muddle: -12 }, "The headline hurts. The system gets harder to fool."),
  ]),
  event("reflexive-forecast", "The Forecast That Heard Itself", "Prediction has become intervention.", "A hyperforecast says the city will panic. Publishing it may make it true.", "assets/events/reflexive-forecast.svg", [
    choice("deploy", "Publish immediately", "+7 Insight now · +8 Muddle", { resources: { insight: 7 }, muddle: 8 }, "The forecast wins the news cycle and contaminates its own test."),
    choice("control", "Preserve an independent control", "−4 Insight now · +4 Trust rate", { resources: { insight: -4 }, rates: { trust: 4 } }, "You learn less quickly and more truthfully."),
  ]),
  event("abundance-paradox", "The Abundance Paradox", "The first surplus arrives.", "Plenty can become consumption, or it can make the next person harder to exclude.", "assets/events/abundance-paradox.svg", [
    choice("feast", "Celebrate the surplus", "+10 Energy now · +4 Trust now", { resources: { energy: 10, trust: 4 } }, "The festival becomes the story the era needed."),
    choice("access", "Reinvest in access", "−6 Energy now · +5 Trust rate · −1 Muddle rate", { resources: { energy: -6 }, rates: { trust: 5 }, muddleRate: -1 }, "The surplus becomes infrastructure instead of spectacle."),
  ]),
  event("last-switch", "The Last Switch", "A vendor offers permanent comfort.", "The contract is cheap, excellent and designed so leaving later will feel impossible.", "assets/events/last-switch.svg", [
    choice("bind", "Accept the permanent bargain", "+12 Insight now · −3 Trust rate", { resources: { insight: 12 }, rates: { trust: -3 } }, "The system sings today. Tomorrow acquires an owner."),
    choice("exit", "Preserve exit rights", "−6 Insight now · +3 Trust rate · −2 Muddle", { resources: { insight: -6 }, rates: { trust: 3 }, muddle: -2 }, "You pay for an option you hope never to exercise."),
  ]),
];

export const SIGNALS = [
  { id: "bunny-solver", title: "The Solver’s Bunny", era: 0, x: 250, y: 980, image: "assets/signals/bunny-solver.svg", rewardTrust: 2, note: "A nonviolent FPS became a first-person solver. The bunny negotiated one condition." },
  { id: "problem-pan", title: "Golden Problem Pan", era: 1, x: 610, y: 1040, image: "assets/signals/problem-pan.svg", rewardTrust: 2, note: "For problems that are thoroughly cooked, but never overclaimed." },
  { id: "orchid-coolant", title: "Orchid Coolant", era: 1, x: 780, y: 150, image: "assets/signals/orchid-coolant.svg", rewardTrust: 2, note: "A quiet flower from the call set proposes a better thermal architecture." },
  { id: "warm-lamp", title: "Lamp of Long Calls", era: 0, x: 90, y: 740, image: "assets/signals/warm-lamp.svg", rewardTrust: 2, note: "Every future has at least one person joining from a room with a very warm lamp." },
  { id: "tiny-rocket", title: "Shelf Rocket", era: 2, x: 1020, y: 1080, image: "assets/signals/tiny-rocket.svg", rewardTrust: 2, note: "Proof that an object can be both a serious symbol and shelf furniture." },
  { id: "ten-x-die", title: "The 10× Die", era: 2, x: 1160, y: 100, image: "assets/signals/ten-x-die.svg", rewardTrust: 2, note: "It has no 10-percent face." },
  { id: "six-d-cassette", title: "Six-D Cassette", era: 3, x: 1500, y: 980, image: "assets/signals/six-d-cassette.svg", rewardTrust: 2, note: "Digitized, deceptive, disruptive, demonetized, dematerialized, democratized—still rewound with a pencil." },
  { id: "three-moons", title: "Three Small Moons", era: 4, x: 1760, y: 160, image: "assets/signals/three-moons.svg", rewardTrust: 2, note: "K3 receives an astronomical translation." },
  { id: "hotswap-cartridge", title: "Hot-Swap Cartridge", era: 4, x: 1940, y: 1020, image: "assets/signals/hotswap-cartridge.svg", rewardTrust: 2, note: "The civilization loves its models enough to remain able to replace them." },
];

export const PILLAR_IDS = [
  "abundant-intelligence",
  "climate-restoration",
  "disease-free-century",
  "spacefaring-civilization",
  "high-agency-civilization",
];

export const techById = new Map(TECHNOLOGIES.map((item) => [item.id, item]));
export const eventById = new Map(EVENTS.map((item) => [item.id, item]));
export const signalById = new Map(SIGNALS.map((item) => [item.id, item]));
