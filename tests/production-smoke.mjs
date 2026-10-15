import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', error => errors.push(String(error)));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
try {
  await page.goto(process.env.RALLY_URL || 'http://localhost:4174');
  await page.waitForFunction(() => window.render_game_to_text);
  assert.equal(await page.evaluate(() => typeof window.__rallyTest), 'undefined');
  await page.click('#start-btn');
  await page.evaluate(() => window.advanceTime(3100));
  await page.keyboard.down('ArrowUp');
  await page.evaluate(() => window.advanceTime(2500));
  await page.keyboard.up('ArrowUp');
  const state = JSON.parse(await page.evaluate(() => window.render_game_to_text()));
  assert.equal(state.mode, 'racing');
  assert.ok(state.speedKmh > 30);
  assert.deepEqual(errors, []);
  await mkdir('test-artifacts/production', { recursive: true });
  await page.screenshot({ path: 'test-artifacts/production/driving.png' });
  console.log(JSON.stringify({ production: 'ok', speedKmh: state.speedKmh, devHooks: 'absent', errors }));
} finally { await browser.close(); }
