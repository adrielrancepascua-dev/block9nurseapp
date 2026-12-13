// v3 shell: daily ten, streak, mistakes, duty search, drug study, calculator, offline-only.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createPreviewServer } = require('../tools/mobile-preview.cjs');

async function answer(page, { right }) {
  const it = await page.evaluate(() => {
    const id = document.querySelector('.stem').dataset.id;
    const item = window.NursePathPnleMedSurg.items.find((i) => i.id === id);
    return { c: item.correctIndices, f: item.format, n: item.choices.length };
  });
  const picks = right ? it.c : [[...Array(it.n).keys()].find((i) => !it.c.includes(i))];
  for (const i of picks) await page.click(`[data-choice="${i}"]`);
  if (it.f === 'sata') await page.click('[data-check]');
  await page.waitForSelector('[data-next]');
}

(async () => {
  const server = createPreviewServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH });
    const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
    const external = [];
    await context.route('**/*', (route) => {
      if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
      external.push(route.request().url());
      return route.abort();
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto(`${base}/v3/index.html#/today`);
    await page.waitForSelector('.hero');
    assert.match(await page.textContent('.hero'), /0\/10/);

    // Today's ten: miss the first two, get the rest right.
    await page.click('.hero .btn');
    await page.waitForSelector('.choice');
    assert.equal(await page.isVisible('.tabbar'), false, 'tab bar hides during practice');
    for (let i = 0; i < 10; i += 1) {
      await answer(page, { right: i >= 2 });
      if (i === 0) assert.match(await page.textContent('.verdict'), /Not quite/);
      await page.click('[data-next]');
    }
    await page.waitForSelector('.done-burst');
    assert.match(await page.textContent('.done-burst .big'), /8\/10/);
    assert.match(await page.textContent('.done-burst'), /Day 1 of your streak/);

    await page.click('text=Back to Today');
    await page.waitForSelector('.hero');
    assert.match(await page.textContent('.chip.streak'), /1/);
    assert.match(await page.textContent('.list-card .ico.bad'), /2/);

    // Reload keeps the day and the streak.
    await page.reload();
    await page.waitForSelector('.hero');
    assert.match(await page.textContent('.hero'), /Tapos na! 8\/10/);

    // Mistakes session holds exactly the two misses.
    await page.goto(`${base}/v3/index.html#/quiz/mistakes`);
    await page.waitForSelector('.choice');
    assert.match(await page.textContent('.qtop .count'), /1 of 2/);

    // Duty: a misspelled drug still finds it, and the drug study copies.
    await page.goto(`${base}/v3/index.html#/duty`);
    await page.waitForSelector('.tool');
    await page.fill('#duty-q', 'vancomicin');
    await page.waitForSelector('[data-entry="iv:vancomycin"]');
    await page.click('[data-entry="iv:vancomycin"]');
    await page.click('[data-drugstudy]');
    await page.fill('#ds-dose', '1 g');
    await page.click('[data-copy-ds]');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /DRUG STUDY: Vancomycin/);
    assert.match(copied, /Ordered dose: 1 g/);
    assert.match(copied, /NURSING RESPONSIBILITIES/);
    await page.keyboard.press('Escape');

    // Calculator: 1000 mL over 8 h at 20 gtt/mL is 42 gtt/min.
    await page.fill('#duty-q', '');
    await page.click('[data-calc-open="iv"]');
    await page.fill('#iv-vol', '1000');
    await page.fill('#iv-hrs', '8');
    assert.match(await page.textContent('[data-calc-out]'), /42 gtt\/min/);

    await page.keyboard.press('Escape');

    // AOG: LMP 2026-04-03 checked on 2026-12-13 is 36w 2d, EDD Jan 8 2027, with milestones.
    await page.click('[data-calc-open="aog"]');
    await page.fill('#aog-lmp', '2026-04-03');
    await page.fill('#aog-on', '2026-12-13');
    const aog = await page.textContent('[data-calc-out]');
    assert.match(aog, /36w 2d/);
    assert.match(aog, /3rd trimester/);
    assert.match(aog, /January 8, 2027/);
    assert.match(aog, /26 days to go/);
    assert.match(aog, /Key milestones/);
    assert.match(aog, /Viability threshold/);
    assert.match(aog, /Group B Strep/);
    assert.match(aog, /Estimated due date/);
    assert.doesNotMatch(aog, /Late term/);
    await page.keyboard.press('Escape');

    assert.deepEqual(errors, []);
    assert.deepEqual(external, [], 'v3 makes no outside requests');
    console.log('v3: daily ten, streak, mistakes, typo search, drug study copy, and IV calculator pass offline.');
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((e) => { console.error(e); process.exit(1); });
