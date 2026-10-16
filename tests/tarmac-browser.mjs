import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const output = "test-artifacts/tarmac";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
const step = (ms) => page.evaluate((time) => window.advanceTime(time), ms);
async function rollingStart() {
  await page.keyboard.press("KeyR");
  await step(3100);
  await page.evaluate(() => window.__rallyTest.setPose(40, 0, 18));
  await step(400);
}

try {
  await page.goto(process.env.RALLY_URL || "http://localhost:5173");
  await page.waitForFunction(() => window.__rallyTest);
  await step(0);
  await page.locator('[data-stage="1"]').click();
  await page.locator("#start-btn").click();
  await step(3100);
  await rollingStart();
  const initialMarks = (await page.evaluate(() => window.__rallyTest.effects())).marks;
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowLeft");
  await step(300);
  const normal = await state();
  assert.equal(normal.surface, "tarmac");
  assert.ok(normal.wheels.every((wheel) => !wheel.offroad));
  assert.ok(Math.abs(normal.handling.yawRate) > 0.35, "asphalt responds promptly to steering");
  assert.ok(Math.abs(normal.handling.slipAngleDegrees) < 7, "ordinary asphalt turn stays planted");
  const normalMarks = (await page.evaluate(() => window.__rallyTest.effects())).marks;
  await writeFile(`${output}/normal-state.json`, JSON.stringify({ normal, initialMarks, normalMarks }, null, 2));
  assert.equal(normalMarks, initialMarks, "normal asphalt cornering should not paint skid marks");
  await page.screenshot({ path: `${output}/normal-turn.png` });
  await page.keyboard.up("ArrowUp");
  await page.keyboard.up("ArrowLeft");

  await rollingStart();
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.down("Space");
  await step(300);
  const handbrake = await state();
  assert.equal(handbrake.controls.handbrake, 1);
  assert.ok(handbrake.wheels.slice(2).every((wheel) => Math.abs(wheel.omega) < 2), "Space locks the rear axle");
  assert.ok(handbrake.wheels.slice(0, 2).every((wheel) => Math.abs(wheel.omega) > 10), "front wheels remain free to steer");
  assert.ok(Math.abs(handbrake.handling.yawRate) > Math.abs(normal.handling.yawRate) * 1.1, "handbrake adds rotation instead of behaving like the service brake");
  assert.ok((await page.evaluate(() => window.__rallyTest.effects())).marks > 2, "locked rear tyres leave actual connected skid marks");
  await page.screenshot({ path: `${output}/handbrake-turn.png` });

  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowRight");
  await step(150);
  await page.keyboard.up("ArrowRight");
  await step(1000);
  await page.keyboard.up("ArrowUp");
  const recovery = await state();
  assert.equal(recovery.controls.handbrake, 0);
  assert.ok(recovery.wheels.slice(2).every((wheel) => Math.abs(wheel.omega) > 5), "rear wheels regain drive after Space is released");
  assert.ok(recovery.speedKmh > 45, "throttle drives out of the handbrake turn");
  assert.ok(Math.abs(recovery.handling.slipAngleDegrees) < 8, "countersteer and throttle settle the slide");
  await page.screenshot({ path: `${output}/powered-exit.png` });
  assert.deepEqual(errors, []);
  const result = { normal, handbrake, recovery, errors };
  await writeFile(`${output}/results.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ normal: normal.handling, handbrake: handbrake.handling, recovery: recovery.handling, speedKmh: recovery.speedKmh, errors }));
} finally {
  await browser.close();
}
