import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const url = process.env.RALLY_URL || "http://localhost:5173";
const output = "test-artifacts/browser-flow";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader"],
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (err) => errors.push(String(err)));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
const state = async (p = page) =>
  JSON.parse(await p.evaluate(() => window.render_game_to_text()));
const step = (p, frames) =>
  p.evaluate((n) => {
    window.advanceTime((n * 1000) / 60);
  }, frames);

try {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => typeof window.render_game_to_text === "function",
  );
  assert.equal((await state()).mode, "menu");
  await step(page, 1);
  await page.screenshot({ path: `${output}/menu.png` });

  await page.click("#start-btn");
  assert.equal((await state()).mode, "countdown");
  await step(page, 185);
  assert.equal((await state()).mode, "racing");
  await page.keyboard.down("ArrowUp");
  await step(page, 85);
  await page.keyboard.up("ArrowUp");
  const moving = await state();
  assert.ok(
    moving.speedKmh > 15,
    `throttle should accelerate: ${moving.speedKmh} km/h`,
  );
  assert.ok(moving.progress.distance > 5);

  const driveWithSteering = async (key) => {
    await page.keyboard.press("KeyR");
    await step(page, 185);
    await page.keyboard.down("ArrowUp");
    await step(page, 85);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down(key);
    await step(page, 70);
    const result = await state();
    await page.keyboard.up(key);
    return result;
  };
  const rightArrow = await driveWithSteering("ArrowRight");
  const rightD = await driveWithSteering("KeyD");
  const leftArrow = await driveWithSteering("ArrowLeft");
  const leftA = await driveWithSteering("KeyA");
  assert.ok(
    rightArrow.controls.steer < -0.1 && rightD.controls.steer < -0.1,
    "right arrow and D should steer toward screen-right",
  );
  assert.ok(
    leftArrow.controls.steer > 0.1 && leftA.controls.steer > 0.1,
    "left arrow and A should steer toward screen-left",
  );
  assert.ok(
    Math.max(rightArrow.position.x, rightD.position.x) <
      Math.min(leftArrow.position.x, leftA.position.x) - 0.5,
    "right inputs should drive toward screen-right relative to left inputs",
  );
  await page.keyboard.down("Space");
  await step(page, 2);
  assert.equal((await state()).controls.handbrake, 1);
  await page.keyboard.up("Space");

  await page.keyboard.press("KeyC");
  assert.equal((await state()).camera, "hood");
  await page.keyboard.press("KeyP");
  const paused = await state();
  assert.equal(paused.mode, "paused");
  await step(page, 10);
  assert.equal(
    (await state()).time,
    paused.time,
    "pause should freeze race time",
  );
  await page.screenshot({ path: `${output}/pause.png` });
  await page.click("#resume-btn");
  assert.equal((await state()).mode, "racing");

  await page.keyboard.press("KeyR");
  const reset = await state();
  assert.equal(reset.mode, "countdown");
  assert.ok(
    reset.time < 0.05 && reset.progress.distance < 20,
    "restart should reset timer and distance",
  );

  await step(page, 185);
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ value: 0 }));
    buttons[7].value = 1;
    window.fakePad = { connected: true, axes: [0.5], buttons };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.fakePad],
    });
  });
  await step(page, 12);
  const gamepad = await state();
  assert.equal(gamepad.controls.throttle, 1);
  assert.ok(
    gamepad.controls.steer < -0.1,
    "gamepad right should steer toward screen-right",
  );

  await page.evaluate(() => window.__rallyTest.approachFinish());
  await step(page, 1);
  assert.equal((await state()).mode, "finished");
  await page.screenshot({ path: `${output}/finish.png` });
  await page.click("#restart-finish-btn");
  await step(page, 185);
  assert.equal((await state()).mode, "racing");
  await page.screenshot({ path: `${output}/drive.png` });

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  mobile.on("pageerror", (err) => errors.push(String(err)));
  await mobile.goto(url, { waitUntil: "domcontentloaded" });
  await mobile.waitForFunction(
    () => typeof window.render_game_to_text === "function",
  );
  await mobile.click("#start-btn");
  await step(mobile, 185);
  assert.ok(
    await mobile.locator("#touch-controls").isVisible(),
    "touch controls should be visible on mobile",
  );
  const pedal = await mobile.locator('[data-control="throttle"]').boundingBox();
  await mobile.mouse.move(
    pedal.x + pedal.width / 2,
    pedal.y + pedal.height / 2,
  );
  await mobile.mouse.down();
  await step(mobile, 35);
  assert.equal(
    (await state(mobile)).controls.throttle,
    1,
    "touch throttle should apply power",
  );
  await mobile.mouse.up();
  await mobile.screenshot({ path: `${output}/mobile.png` });
  await mobile.close();
  assert.deepEqual(errors, [], "browser should have no console or page errors");
  console.log(
    JSON.stringify({
      movingKmh: moving.speedKmh,
      gamepadSteer: gamepad.controls.steer,
      mobile: "ok",
      pause: "ok",
      finish: "ok",
    }),
  );
} finally {
  await browser.close();
}
