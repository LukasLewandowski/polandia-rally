import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const output = "test-artifacts/settings";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader"],
});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
const state = (p = page) => p.evaluate(() => JSON.parse(window.render_game_to_text()));
const step = (p, frames) => p.evaluate((frames) => window.advanceTime(frames * 1000 / 60), frames);
try {
  await page.goto(process.env.RALLY_URL || "http://localhost:5173");
  await page.waitForFunction(() => window.render_game_to_text);
  await page.click("#menu-settings-btn");
  assert.equal((await state()).mode, "settings");
  await page.screenshot({ path: `${output}/desktop-settings.png` });
  await page.locator("#grip-assist").fill("90");
  await page.locator("#acceleration").fill("130");
  await page.locator("#setting-abs").uncheck();
  await page.locator("#setting-esp").uncheck();
  assert.deepEqual((await state()).tuning, {
    gripAssist: 90,
    acceleration: 130,
    abs: false,
    esp: false,
  });
  await page.keyboard.press("Escape");
  assert.equal((await state()).mode, "menu");
  await page.reload();
  await page.waitForFunction(() => window.render_game_to_text);
  assert.equal((await state()).tuning.gripAssist, 90, "settings persist after reload");
  await page.click("#start-btn");
  await step(page, 185);
  assert.equal((await state()).mode, "racing");
  await page.keyboard.down("ArrowUp");
  await step(page, 80);
  await page.keyboard.up("ArrowUp");
  const highGrip = await state();
  assert.ok(highGrip.wheels.some((w) => w.mu > 0.9));
  await page.screenshot({ path: `${output}/high-grip-drive.png` });
  await page.keyboard.press("KeyP");
  const pausedTime = (await state()).time;
  await page.click("#pause-settings-btn");
  assert.equal((await state()).mode, "settings");
  await step(page, 120);
  assert.equal((await state()).time, pausedTime, "tuning pauses the rally timer");
  await page.locator("#grip-assist").fill("0");
  await page.locator("#acceleration").fill("80");
  await page.locator("#setting-abs").check();
  await page.locator("#setting-esp").check();
  await page.click("#settings-back-btn");
  assert.equal((await state()).mode, "paused");
  await page.click("#resume-btn");
  assert.equal((await state()).mode, "racing");
  await step(page, 4);
  const rawGrip = await state();
  assert.ok(rawGrip.wheels[0].mu < highGrip.wheels[0].mu * 0.8, "slider changes tire grip while driving");
  await page.screenshot({ path: `${output}/raw-grip-drive.png` });
  await page.keyboard.press("KeyP");
  await page.click("#pause-settings-btn");
  await page.click("#settings-reset-btn");
  assert.equal((await state()).tuning.gripAssist, 45);
  assert.equal((await state()).tuning.acceleration, 100);
  assert.equal((await state()).tuning.abs, true);
  assert.equal((await state()).tuning.esp, true);

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  mobile.on("pageerror", (error) => errors.push(String(error)));
  await mobile.goto(process.env.RALLY_URL || "http://localhost:5173");
  await mobile.waitForFunction(() => window.render_game_to_text);
  await mobile.click("#menu-settings-btn");
  assert.ok(await mobile.locator("#settings-reset-btn").isVisible());
  await mobile.screenshot({ path: `${output}/mobile-settings.png` });
  await mobile.locator("#grip-assist").fill("65");
  assert.equal((await state(mobile)).tuning.gripAssist, 65);
  await mobile.click("#settings-back-btn");
  assert.equal((await state(mobile)).mode, "menu");
  await mobile.close();
  assert.deepEqual(errors, [], "settings must not produce browser errors");
  console.log(JSON.stringify({ highMu: highGrip.wheels[0].mu, rawMu: rawGrip.wheels[0].mu, errors }));
} finally {
  await browser.close();
}
