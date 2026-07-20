import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFile(path.join(ROOT, name), "utf8");

test("fixed-stage static client exposes the required game, mobile and accessibility surfaces", async () => {
  const [html, css, app, content] = await Promise.all([
    read("index.html"),
    read("src/styles.css"),
    read("src/app.js"),
    read("src/content.js"),
  ]);

  const required = [
    [html, 'data-game="lightcone"', "game identity"],
    [html, 'id="treeViewport"', "pannable technology viewport"],
    [html, 'id="treeWorld"', "technology world"],
    [html, 'id="edgeLayer"', "SVG dependency layer"],
    [html, 'id="nodeInspector"', "node inspector"],
    [html, 'id="eventStage"', "illustrated event stage"],
    [html, 'id="missionHud"', "persistent current intent"],
    [html, 'id="pillarProgress"', "visible three-pillar progress"],
    [html, 'tutorial-loop', "three-verb tutorial loop"],
    [html, 'id="endingLessons"', "victory or defeat causal receipt"],
    [html, 'id="eraCurtain"', "era transition"],
    [html, 'id="signalArchive"', "Easter egg archive"],
    [html, 'id="focusAvailable"', "focus available control"],
    [html, 'id="zoomIn"', "explicit zoom in"],
    [html, 'id="zoomOut"', "explicit zoom out"],
    [html, 'id="soundToggle"', "sound control"],
    [html, 'assets/lightcone-key-art.svg', "original opening key art"],
    [html, "Unofficial fan-made tribute", "fan disclaimer"],
    [css, "position: fixed", "fixed full-screen stage"],
    [css, "overflow: hidden", "no document scroll"],
    [css, "touch-action: none", "touch pan/zoom surface"],
    [css, "@media (prefers-reduced-motion: reduce)", "reduced-motion support"],
    [css, "min-height: 44px", "minimum primary tap target"],
    [app, "PointerEvent", "pointer input"],
    [app, "localStorage", "local persistence"],
    [app, "renderEdges", "dynamic dependency graph"],
    [app, "discoverSignal", "signal discovery loop"],
    [content, "future-light-cone", "victory capstone"],
    [content, "bunny-solver", "source-grounded bunny signal"],
    [content, "problem-pan", "source-grounded problem-cooking signal"],
  ];

  for (const [haystack, needle, label] of required) {
    assert.ok(haystack.includes(needle), `missing ${label}: ${needle}`);
  }

  for (const banned of ["navbar", "dashboard-card", "flashcard", "quiz", "Sid Meier", "Civilopedia"]) {
    assert.equal(`${html}\n${css}`.toLowerCase().includes(banned.toLowerCase()), false, `banned shell/copy leaked: ${banned}`);
  }
});

test("all nine original signal images are present in content and assets", async () => {
  const content = await import("../src/content.js");
  assert.ok(content.SIGNALS.length >= 9);
  for (const signal of content.SIGNALS) {
    assert.match(signal.image, /^assets\/signals\/[a-z0-9-]+\.svg$/);
    const svg = await read(signal.image);
    assert.match(svg, /<svg/);
    assert.match(svg, /aria-labelledby=/);
  }
});
