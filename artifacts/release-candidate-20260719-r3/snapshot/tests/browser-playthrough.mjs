import http from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(process.env.LIGHTCONE_SITE_ROOT || PROJECT_ROOT);
const PORT = Number(process.env.LIGHTCONE_PORT || 8796);
const DEBUG_PORT = Number(process.env.LIGHTCONE_DEBUG_PORT || 9246);
const BASE = `http://127.0.0.1:${PORT}`;
const ARTIFACTS = path.join(ROOT, "artifacts", "browser");
const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find(existsSync);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function waitHttp(url, timeout = 12000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => http.get(url, (res) => {
      res.resume();
      if ((res.statusCode || 500) < 500) resolve();
      else if (Date.now() - started > timeout) reject(new Error(`HTTP timeout ${url}`));
      else setTimeout(tick, 120);
    }).on("error", () => {
      if (Date.now() - started > timeout) reject(new Error(`HTTP timeout ${url}`));
      else setTimeout(tick, 120);
    });
    tick();
  });
}

function getJson(url) {
  return new Promise((resolve, reject) => http.get(url, (res) => {
    let body = "";
    res.setEncoding("utf8");
    res.on("data", (chunk) => body += chunk);
    res.on("end", () => { try { resolve(JSON.parse(body)); } catch (error) { reject(error); } });
  }).on("error", reject));
}

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!pending.has(message.id)) return;
    const job = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) job.reject(new Error(message.error.message));
    else job.resolve(message.result || {});
  });
  return {
    send(method, params = {}) {
      const requestId = ++id;
      socket.send(JSON.stringify({ id: requestId, method, params }));
      return new Promise((resolve, reject) => pending.set(requestId, { resolve, reject }));
    },
    close() { socket.close(); },
  };
}

async function evaluate(cdp, expression) {
  const response = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text || "runtime error");
  return response.result?.value;
}

async function waitFor(cdp, expression, timeout = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await evaluate(cdp, expression).catch(() => false);
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`wait timeout: ${expression}`);
}

async function shot(cdp, name) {
  mkdirSync(ARTIFACTS, { recursive: true });
  const result = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const target = path.join(ARTIFACTS, name);
  writeFileSync(target, Buffer.from(result.data, "base64"));
  return target;
}

async function setViewport(cdp, width, height, mobile) {
  await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile });
  await cdp.send("Page.navigate", { url: `${BASE}/index.html?proof=${width}x${height}` });
  await waitFor(cdp, "document.readyState === 'complete' && window.__LIGHTCONE_DEBUG__");
}

async function main() {
  assert(CHROME, "Chrome is required for browser verification");
  mkdirSync(ARTIFACTS, { recursive: true });
  const server = spawn("python", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { cwd: ROOT, stdio: "ignore", shell: false });
  let chrome;
  let profile;
  let cdp;
  try {
    await waitHttp(`${BASE}/index.html`);
    profile = mkdtempSync(path.join(tmpdir(), "lightcone-chrome-"));
    chrome = spawn(CHROME, [
      "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
      `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, `${BASE}/index.html`,
    ], { stdio: "ignore", shell: false });
    await waitHttp(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    const pages = await getJson(`http://127.0.0.1:${DEBUG_PORT}/json`);
    cdp = await connect((pages.find((page) => page.type === "page") || pages[0]).webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    await setViewport(cdp, 1366, 768, false);
    await evaluate(cdp, "localStorage.clear(); location.reload(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__ && document.querySelectorAll('.tech-node').length === 36");
    const opening = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.layoutSnapshot()");
    assert(opening.openingVisible, `opening should be visible ${JSON.stringify(opening)}`);
    assert(opening.nodeCount === 36 && opening.availableCount === 6, `wrong initial tree ${JSON.stringify(opening)}`);
    assert(opening.scrollWidth <= opening.viewportWidth + 1, `desktop horizontal overflow ${JSON.stringify(opening)}`);
    const openingShot = await shot(cdp, "desktop-opening.png");

    await evaluate(cdp, "document.getElementById('startButton').click(); true");
    await waitFor(cdp, "!window.__LIGHTCONE_DEBUG__.layoutSnapshot().openingVisible");
    await waitFor(cdp, "document.getElementById('tutorial').dataset.open === 'true'");
    const mission = await evaluate(cdp, `({
      intent: document.getElementById('missionIntent').textContent,
      pillars: document.getElementById('pillarProgress').textContent,
      loop: document.getElementById('loopHint').textContent,
      step: document.getElementById('missionHud').dataset.step,
      loopSteps: document.querySelectorAll('.tutorial-loop span').length,
    })`);
    assert(mission.intent.includes('Open the Light Cone') && mission.pillars.includes('0 / 3') && mission.loop.includes('Focus') && mission.step === 'focus' && mission.loopSteps === 3, `core loop not visible ${JSON.stringify(mission)}`);
    await evaluate(cdp, "document.getElementById('nextTutorial').click(); true");
    await waitFor(cdp, "document.getElementById('tutorial').hidden === true");
    await evaluate(cdp, "document.querySelector('[data-tech-id=curiosity]').click(); true");
    await waitFor(cdp, "document.getElementById('nodeInspector').dataset.open === 'true'");
    const inspector = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.layoutSnapshot()");
    assert(inspector.inspectorVisible && inspector.primaryVisible, `inspector is not actionable ${JSON.stringify(inspector)}`);
    await evaluate(cdp, "document.getElementById('researchButton').click(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__.snapshot().completed.includes('curiosity')");
    const afterResearch = await evaluate(cdp, `({
      state: window.__LIGHTCONE_DEBUG__.snapshot(),
      step: document.getElementById('missionHud').dataset.step,
      intent: document.getElementById('missionIntent').textContent,
    })`);
    assert(afterResearch.state.researchUsed === true && afterResearch.step === 'advance' && afterResearch.intent.includes('Advance'), `research did not move mission to Advance ${JSON.stringify(afterResearch)}`);
    await evaluate(cdp, "document.getElementById('advanceEpoch').click(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__.snapshot().epoch === 2");
    const afterAdvanceMission = await evaluate(cdp, `({ step: document.getElementById('missionHud').dataset.step, intent: document.getElementById('missionIntent').textContent })`);
    assert(afterAdvanceMission.step === 'focus' && afterAdvanceMission.intent.includes('Focus'), `advance did not return mission to Focus ${JSON.stringify(afterAdvanceMission)}`);
    const beforeReload = await evaluate(cdp, "JSON.stringify(window.__LIGHTCONE_DEBUG__.snapshot())");
    await evaluate(cdp, "location.reload(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__ && window.__LIGHTCONE_DEBUG__.snapshot().epoch === 2");
    const afterReload = await evaluate(cdp, "JSON.stringify(window.__LIGHTCONE_DEBUG__.snapshot())");
    assert(afterReload === beforeReload, "reload did not preserve exact state");
    await evaluate(cdp, "document.getElementById('continueButton').click(); true");
    await waitFor(cdp, "!window.__LIGHTCONE_DEBUG__.layoutSnapshot().openingVisible");
    const treeShot = await shot(cdp, "desktop-active-tree.png");

    await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.forceEvent('model-monday'); true");
    await waitFor(cdp, "document.getElementById('eventStage').dataset.open === 'true'");
    const adaptMission = await evaluate(cdp, `({ step: document.getElementById('missionHud').dataset.step, intent: document.getElementById('missionIntent').textContent })`);
    assert(adaptMission.step === 'adapt' && adaptMission.intent.includes('Adapt'), `event did not move mission to Adapt ${JSON.stringify(adaptMission)}`);
    const eventShot = await shot(cdp, "desktop-event.png");
    await evaluate(cdp, "document.querySelector('.event-choice').click(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__.snapshot().pendingEvent === null");

    await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.revealSignal('bunny-solver'); true");
    await waitFor(cdp, "document.querySelector('[data-signal-id=bunny-solver]').classList.contains('is-visible')");
    await evaluate(cdp, "document.querySelector('[data-signal-id=bunny-solver]').click(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__.snapshot().discoveredSignals.includes('bunny-solver')");
    const signalShot = await shot(cdp, "desktop-signal-discovered.png");

    await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.forceVictory(); true");
    await waitFor(cdp, "document.getElementById('endingScreen').dataset.open === 'true'");
    const victoryReceipt = await evaluate(cdp, `({
      causes: [...document.querySelectorAll('#endingLessons .ending-lesson strong')].map((item) => item.textContent),
      remedies: [...document.querySelectorAll('#endingLessons .ending-lesson p')].map((item) => item.textContent),
      pillars: document.getElementById('pillarProgress').textContent,
      horizontalOverflow: document.getElementById('endingScreen').scrollWidth > document.getElementById('endingScreen').clientWidth + 1,
    })`);
    assert(['Abundant Intelligence', 'Climate Restoration', 'Disease-Free Century'].every((name) => victoryReceipt.causes.includes(name)), `victory receipt does not name three opening pillars ${JSON.stringify(victoryReceipt)}`);
    assert(victoryReceipt.remedies.length === 3 && victoryReceipt.remedies.every((text) => text.length > 20) && victoryReceipt.pillars.includes('3 / 3') && !victoryReceipt.horizontalOverflow, `victory receipt incomplete ${JSON.stringify(victoryReceipt)}`);
    const victoryShot = await shot(cdp, "desktop-victory.png");
    await evaluate(cdp, "document.getElementById('restartButton').click(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__.snapshot().epoch === 1");
    await evaluate(cdp, "document.getElementById('startButton').click(); window.__LIGHTCONE_DEBUG__.forceDefeat(); true");
    await waitFor(cdp, "document.getElementById('endingScreen').dataset.open === 'true'");
    const defeatReceipt = await evaluate(cdp, `({
      causes: [...document.querySelectorAll('#endingLessons .ending-lesson strong')].map((item) => item.textContent),
      remedies: [...document.querySelectorAll('#endingLessons .ending-lesson p')].map((item) => item.textContent),
      horizontalOverflow: document.getElementById('endingScreen').scrollWidth > document.getElementById('endingScreen').clientWidth + 1,
    })`);
    assert(defeatReceipt.causes.some((text) => text.includes('Agent Swarms')) && defeatReceipt.causes.some((text) => text.includes('Hardwire the champion')), `defeat receipt is generic instead of causal ${JSON.stringify(defeatReceipt)}`);
    assert(defeatReceipt.remedies.length >= 2 && defeatReceipt.remedies.every((text) => text.length > 20) && !defeatReceipt.horizontalOverflow, `defeat receipt incomplete ${JSON.stringify(defeatReceipt)}`);
    const defeatShot = await shot(cdp, "desktop-defeat.png");

    await setViewport(cdp, 390, 665, true);
    await evaluate(cdp, "localStorage.clear(); location.reload(); true");
    await waitFor(cdp, "window.__LIGHTCONE_DEBUG__ && document.querySelectorAll('.tech-node').length === 36");
    await evaluate(cdp, "document.getElementById('startButton').click(); true");
    await waitFor(cdp, "document.getElementById('tutorial').dataset.open === 'true'");
    const phoneTutorial = await evaluate(cdp, `(() => ({
      snap: window.__LIGHTCONE_DEBUG__.layoutSnapshot(),
      advanceOpacity: getComputedStyle(document.getElementById('advanceEpoch')).opacity,
      inspectorOpen: document.getElementById('nodeInspector').dataset.open,
      tutorialBottom: Math.round(document.getElementById('tutorial').getBoundingClientRect().bottom),
      tutorialHeight: Math.round(document.getElementById('tutorial').getBoundingClientRect().height),
    }))()`);
    assert(phoneTutorial.snap.scrollWidth <= phoneTutorial.snap.viewportWidth + 1, `phone tutorial overflow ${JSON.stringify(phoneTutorial)}`);
    assert(phoneTutorial.tutorialBottom <= phoneTutorial.snap.viewportHeight + 1, `phone tutorial clipped ${JSON.stringify(phoneTutorial)}`);
    assert(phoneTutorial.tutorialHeight >= 190, `phone tutorial too compressed ${JSON.stringify(phoneTutorial)}`);
    assert(phoneTutorial.advanceOpacity === "0" && phoneTutorial.inspectorOpen === "false", `phone tutorial stacks competing surfaces ${JSON.stringify(phoneTutorial)}`);
    const phoneTutorialShot = await shot(cdp, "phone-tutorial.png");
    await evaluate(cdp, "document.getElementById('nextTutorial').click(); true");
    await waitFor(cdp, "document.getElementById('tutorial').hidden === true");
    const mobileBefore = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.layoutSnapshot()");
    assert(mobileBefore.scrollWidth <= mobileBefore.viewportWidth + 1, `phone overflow ${JSON.stringify(mobileBefore)}`);
    assert(mobileBefore.minPrimaryTarget >= 44, `phone target too small ${JSON.stringify(mobileBefore)}`);
    const cameraBefore = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.camera()");
    await evaluate(cdp, `(() => {
      const el = document.getElementById('treeViewport');
      el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 180, clientY: 300, bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 120, clientY: 250, bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 120, clientY: 250, bubbles: true }));
      return true;
    })()`);
    const cameraAfterPan = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.camera()");
    assert(cameraAfterPan.x !== cameraBefore.x || cameraAfterPan.y !== cameraBefore.y, "pointer pan did not move camera");
    await evaluate(cdp, "document.getElementById('zoomIn').click(); true");
    const cameraAfterZoom = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.camera()");
    assert(cameraAfterZoom.scale > cameraAfterPan.scale, "explicit zoom control did not change scale");
    await evaluate(cdp, "document.getElementById('focusAvailable').click(); true");
    await waitFor(cdp, `(() => {
      const snap = window.__LIGHTCONE_DEBUG__.layoutSnapshot();
      return snap.inspectorVisible
        && snap.inspectorBottom <= snap.viewportHeight + 1
        && snap.primaryBottom <= snap.viewportHeight + 1;
    })()`);
    const phoneInspector = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.layoutSnapshot()");
    assert(phoneInspector.inspectorBottom <= phoneInspector.viewportHeight + 1, `phone inspector clipped after settle ${JSON.stringify(phoneInspector)}`);
    assert(phoneInspector.primaryBottom <= phoneInspector.viewportHeight + 1, `phone primary action clipped after settle ${JSON.stringify(phoneInspector)}`);
    const phoneMission = await evaluate(cdp, `(() => {
      const hud = document.getElementById('missionHud');
      const toast = document.getElementById('toast');
      const hudRect = hud.getBoundingClientRect();
      const toastRect = toast.getBoundingClientRect();
      const children = [...hud.children].map((item) => {
        const rect = item.getBoundingClientRect();
        return { text: item.textContent.trim(), left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, scrollWidth: item.scrollWidth, clientWidth: item.clientWidth };
      });
      const overlap = toast.classList.contains('is-visible')
        && !(toastRect.bottom <= hudRect.top || toastRect.top >= hudRect.bottom || toastRect.right <= hudRect.left || toastRect.left >= hudRect.right);
      return {
        intent: document.getElementById('missionIntent').textContent,
        pillars: document.getElementById('pillarProgress').textContent,
        loop: document.getElementById('loopHint').textContent,
        hud: { left: hudRect.left, right: hudRect.right, top: hudRect.top, bottom: hudRect.bottom, scrollWidth: hud.scrollWidth, clientWidth: hud.clientWidth },
        children,
        toastOverlap: overlap,
      };
    })()`);
    assert(phoneMission.intent.includes('Open the Light Cone') && phoneMission.pillars.includes('0 / 3') && phoneMission.loop.includes('Focus → Advance → Adapt'), `phone mission text incomplete ${JSON.stringify(phoneMission)}`);
    assert(phoneMission.hud.left >= -1 && phoneMission.hud.right <= 391 && phoneMission.hud.scrollWidth <= phoneMission.hud.clientWidth + 1 && !phoneMission.toastOverlap, `phone mission clipped or obscured ${JSON.stringify(phoneMission)}`);
    assert(phoneMission.children.every((item) => item.left >= phoneMission.hud.left - 1 && item.right <= phoneMission.hud.right + 1 && item.top >= phoneMission.hud.top - 1 && item.bottom <= phoneMission.hud.bottom + 1 && item.scrollWidth <= item.clientWidth + 1), `phone mission child overflow ${JSON.stringify(phoneMission)}`);
    const phoneTreeShot = await shot(cdp, "phone-tree-inspector.png");
    await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.forceEvent('bunny-protocol'); true");
    await waitFor(cdp, "document.getElementById('eventStage').dataset.open === 'true'");
    const phoneEventShot = await shot(cdp, "phone-bunny-event.png");

    await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.forceVictory(); true");
    await waitFor(cdp, "document.getElementById('endingScreen').dataset.open === 'true'");
    const phoneVictory = await evaluate(cdp, `(() => {
      const screen = document.getElementById('endingScreen');
      const button = document.getElementById('restartButton');
      button.scrollIntoView({ block: 'end' });
      const rect = button.getBoundingClientRect();
      return {
        causes: [...document.querySelectorAll('#endingLessons .ending-lesson strong')].map((item) => item.textContent),
        scrollable: screen.scrollHeight >= screen.clientHeight,
        buttonTop: Math.round(rect.top), buttonBottom: Math.round(rect.bottom),
        horizontalOverflow: screen.scrollWidth > screen.clientWidth + 1,
      };
    })()`);
    assert(phoneVictory.causes.length === 3 && phoneVictory.buttonTop >= -1 && phoneVictory.buttonBottom <= 666 && !phoneVictory.horizontalOverflow, `phone victory receipt not reachable ${JSON.stringify(phoneVictory)}`);
    await evaluate(cdp, "document.getElementById('endingScreen').scrollTo(0, 0); true");
    const phoneVictoryShot = await shot(cdp, "phone-victory.png");

    await evaluate(cdp, "document.getElementById('restartButton').click(); document.getElementById('startButton').click(); window.__LIGHTCONE_DEBUG__.forceDefeat(); true");
    await waitFor(cdp, "document.getElementById('endingScreen').dataset.open === 'true'");
    const phoneDefeat = await evaluate(cdp, `(() => {
      const screen = document.getElementById('endingScreen');
      const button = document.getElementById('restartButton');
      button.scrollIntoView({ block: 'end' });
      const rect = button.getBoundingClientRect();
      return {
        causes: [...document.querySelectorAll('#endingLessons .ending-lesson strong')].map((item) => item.textContent),
        buttonTop: Math.round(rect.top), buttonBottom: Math.round(rect.bottom),
        horizontalOverflow: screen.scrollWidth > screen.clientWidth + 1,
      };
    })()`);
    assert(phoneDefeat.causes.some((text) => text.includes('Agent Swarms')) && phoneDefeat.causes.some((text) => text.includes('Hardwire the champion')), `phone defeat receipt not causal ${JSON.stringify(phoneDefeat)}`);
    assert(phoneDefeat.buttonTop >= -1 && phoneDefeat.buttonBottom <= 666 && !phoneDefeat.horizontalOverflow, `phone defeat receipt not reachable ${JSON.stringify(phoneDefeat)}`);
    await evaluate(cdp, "document.getElementById('endingScreen').scrollTo(0, 0); true");
    const phoneDefeatShot = await shot(cdp, "phone-defeat.png");

    const finalLayout = await evaluate(cdp, "window.__LIGHTCONE_DEBUG__.layoutSnapshot()");
    const screenshots = [openingShot, treeShot, eventShot, signalShot, victoryShot, defeatShot, phoneTutorialShot, phoneTreeShot, phoneEventShot, phoneVictoryShot, phoneDefeatShot];
    writeFileSync(path.join(ARTIFACTS, "browser-proof.json"), JSON.stringify({
      verdict: "PASS",
      desktop: opening,
      mobile: finalLayout,
      mission,
      victoryReceipt,
      defeatReceipt,
      phoneMission,
      phoneVictory,
      phoneDefeat,
      screenshots,
    }, null, 2));
    console.log("LIGHTCONE_BROWSER_PASS complete-loop desktop=1366x768 phone=390x665");
    for (const file of screenshots) console.log("LIGHTCONE_SCREENSHOT", file);
  } finally {
    if (cdp) cdp.close();
    if (chrome) chrome.kill("SIGTERM");
    server.kill("SIGTERM");
    if (profile) {
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch { /* ignore held Chrome files */ }
    }
  }
}

main().catch((error) => {
  console.error("LIGHTCONE_BROWSER_FAIL", error.stack || error.message);
  process.exit(1);
});
