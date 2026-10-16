import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const output = "test-artifacts/motion";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--enable-gpu"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const step = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms);
const state = () =>
  page.evaluate(() => JSON.parse(window.render_game_to_text()));
try {
  await page.goto(process.env.RALLY_URL || "http://localhost:5173");
  await page.waitForFunction(() => window.__rallyTest);
  await page.screenshot({ path: `${output}/coupe-menu.png` });
  await page.click("#start-btn");
  await page.waitForFunction(
    () => JSON.parse(window.render_game_to_text()).mode === "racing",
    {},
    { timeout: 20000 },
  );
  // Use real RAF and GPU rendering, never advanceTime, for this portion.
  await page.keyboard.down("ArrowUp");
  const frames = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const samples = [];
        let start;
        function tick(t) {
          start ??= t;
          samples.push({ t, ...window.__rallyTest.motion() });
          if (t - start < 3500) requestAnimationFrame(tick);
          else resolve(samples);
        }
        requestAnimationFrame(tick);
      }),
  );
  await page.keyboard.up("ArrowUp");
  const timings = frames
    .slice(1)
    .map((f, i) => f.t - frames[i].t)
    .sort((a, b) => a - b);
  const percentile = (p) => timings[Math.floor(timings.length * p)];
  assert.ok(frames.length > 20, "real rendering loop must make progress");
  assert.ok(
    frames.every((f) => f.alpha >= -1e-6 && f.alpha < 1.001),
    "valid interpolation alpha",
  );
  assert.ok(
    frames.every(
      (f) => Math.hypot(...f.rendered.map((v, i) => v - f.position[i])) < 0.8,
    ),
    "render pose never jumps ahead of physics",
  );
  assert.ok((await state()).speedKmh > 30, "real time drive accelerates");
  await page.screenshot({ path: `${output}/live-chase.png` });
  const perf = {
    frameCount: frames.length,
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
    maxMs: timings.at(-1),
    calls: frames.at(-1).calls,
    triangles: frames.at(-1).triangles,
  };
  await writeFile(
    `${output}/frame-timing.json`,
    JSON.stringify({ perf, frames }, null, 2),
  );
  await step(0);
  await page.keyboard.down("Space");
  await page.keyboard.down("ArrowRight");
  await step(500);
  let s = await state();
  assert.equal(s.controls.handbrake, 1);
  assert.ok(
    s.wheels.slice(2).every((w) => Math.abs(w.omega) < 2),
    "Space locks rear wheels",
  );
  assert.ok(
    s.wheels.slice(0, 2).some((w) => Math.abs(w.omega) > 5),
    "front wheels keep rolling",
  );
  await page.screenshot({ path: `${output}/handbrake.png` });
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowRight");
  await page.keyboard.down("ArrowUp");
  await step(600);
  await page.keyboard.up("ArrowUp");
  assert.equal((await state()).controls.handbrake, 0);
  await page.keyboard.press("KeyQ");
  await step(100);
  s = await state();
  assert.ok(
    Math.hypot(...s.cameraPosition.map((v, i) => v - s.renderPosition[i])) < 10,
    "recovery camera resets immediately",
  );
  await page.keyboard.press("KeyC");
  await step(100);
  await page.screenshot({ path: `${output}/hood.png` });
  assert.equal((await state()).camera, "hood");
  await page.keyboard.press("KeyC");
  await page.evaluate(() => window.__rallyTest.setPose(270, 0, 21));
  await step(0);
  const preCrestY = (await state()).cameraPosition[1];
  let airborne = false;
  let jumpCameraY = preCrestY;
  for (let i = 0; i < 30; i++) {
    await step(50);
    const airborneState = await state();
    if (airborneState.wheels.every((wheel) => !wheel.grounded)) {
      airborne = true;
      jumpCameraY = airborneState.cameraPosition[1];
      await page.screenshot({ path: `${output}/forest-crest.png` });
      break;
    }
  }
  assert.ok(airborne, "the forest crest produces an actual jump in the browser");
  assert.ok(jumpCameraY > preCrestY + 0.4, "camera rises with the jump");
  await page.evaluate(() => window.__rallyTest.setPose(35, 7));
  await page.keyboard.down("ArrowUp");
  await step(2400);
  await page.keyboard.up("ArrowUp");
  s = await state();
  assert.ok(
    s.wheels.some((w) => w.offroad),
    "actual track marks verge per wheel",
  );
  await page.screenshot({ path: `${output}/verge.png` });
  await page.keyboard.press("KeyP");
  const paused = await state();
  await step(233);
  assert.deepEqual(
    (await state()).renderPosition,
    paused.renderPosition,
    "paused render pose stays fixed",
  );
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ perf, vergeSpeed: s.speedKmh, errors }));
} finally {
  await browser.close();
}
