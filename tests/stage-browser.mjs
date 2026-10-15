import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
const output = "test-artifacts/stages";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader"],
});
const errors = [],
  results = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const state = async () =>
  JSON.parse(await page.evaluate(() => window.render_game_to_text()));
const step = async (ms) => page.evaluate((n) => window.advanceTime(n), ms);
try {
  await page.goto("http://localhost:5173");
  await page.waitForFunction(() => window.render_game_to_text);
  await page.evaluate(() => document.fonts.ready);
  await step(400);
  await page.screenshot({ path: output + "/menu-desktop.png" });
  for (const [index, id] of [
    "finland",
    "corsica",
    "sweden",
    "wales",
  ].entries()) {
    if (index) {
      await page.keyboard.press("Escape");
      await page.locator("#pause [data-menu]").click();
    }
    await page.locator(`[data-stage="${index}"]`).click();
    assert.equal((await state()).stage, id);
    await page.click("#start-btn");
    assert.equal((await state()).mode, "countdown");
    const start = (await state()).position;
    await step(1500);
    await page.keyboard.press("Escape");
    assert.equal((await state()).mode, "paused");
    const frozen = (await state()).countdown;
    await step(1000);
    assert.equal((await state()).countdown, frozen);
    await page.click("#resume-btn");
    await step(1600);
    assert.equal((await state()).mode, "racing");
    assert.ok(
      Math.abs((await state()).position.z - start.z) < 1,
      "countdown holds the car still",
    );
    await page.keyboard.down("w");
    await step(3500);
    await page.keyboard.up("w");
    const moving = await state();
    assert.ok(moving.speedKmh > 15, id + " accelerates");
    assert.ok(
      moving.wheels.every(
        (w) => w.surface === ["gravel", "tarmac", "snow", "mud"][index],
      ),
    );
    if (index !== 1)
      assert.ok(
        moving.wheels.some((w) => w.dirt.some((v) => v > 0.01)),
        id + " actual accumulated dirt",
      );
    await page.keyboard.press("t");
    await step(50);
    await page.screenshot({ path: `${output}/${id}-drive.png` });
    await page.keyboard.press("t");
    if (index === 1) {
      await page.evaluate(() => window.__rallyTest.setPose(40, 4.7));
      await step(900);
      const mixed = new Set((await state()).wheels.map((w) => w.surface));
      assert.ok(mixed.size === 2, "browser per-wheel mixed surface");
    }
    await page.keyboard.press("c");
    assert.equal((await state()).camera, "hood");
    await step(80);
    await page.screenshot({ path: `${output}/${id}-hood.png` });
    await page.keyboard.press("c");
    const beforeRecovery = (await state()).time;
    await page.keyboard.press("q");
    assert.ok((await state()).time >= beforeRecovery + 4.99);
    assert.ok((await state()).speedKmh < 1);
    await page.evaluate(() => window.__rallyTest.approachFinish());
    await step(40);
    assert.equal((await state()).mode, "finished");
    assert.ok(await page.locator("#result-caption").textContent());
    await page.screenshot({ path: `${output}/${id}-finish.png` });
    await page.locator("#finish [data-menu]").click();
    assert.equal((await state()).mode, "menu");
    assert.ok(!(await page.locator("#best-time").textContent()).includes("—"));
    results.push(moving);
    // Return to racing to exercise the pause-to-menu branch on the next iteration.
    await page.click("#start-btn");
    await step(3100);
  }
  await page.keyboard.press("m");
  assert.equal((await state()).muted, true);
  await page.keyboard.press("m");
  assert.equal((await state()).muted, false);
  await page.keyboard.down("w");
  await step(500);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal((await state()).mode, "paused");
  await page.click("#resume-btn");
  await step(50);
  assert.equal((await state()).controls.throttle, 0);
  await page.keyboard.up("w");
  await page.locator("#pause-btn").click();
  await page.locator("#pause [data-menu]").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await step(100);
  await page.screenshot({ path: output + "/menu-mobile.png" });
  assert.ok(await page.locator("#start-btn").isVisible());
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  assert.equal(overflow, false);
  await page.setViewportSize({ width: 844, height: 390 });
  await step(100);
  await page.screenshot({ path: output + "/menu-landscape.png" });
  const scrollable = await page
    .locator("#menu")
    .evaluate((e) => e.scrollHeight > e.clientHeight);
  assert.ok(scrollable, "short landscape supports menu scroll");
  assert.deepEqual(errors, [], "no browser console errors");
  await writeFile(
    output + "/results.json",
    JSON.stringify({ results, errors }, null, 2),
  );
  console.log(
    JSON.stringify({
      stages: results.map((s) => ({
        id: s.stage,
        speed: s.speedKmh,
        dirt: s.wheels[0].dirt,
      })),
      errors,
    }),
  );
} finally {
  await browser.close();
}
