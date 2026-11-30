/**
 * README screenshots. Seeds realistic local data (finished games, a daily
 * streak), plays part of a game and saves PNGs to docs/images/.
 */
import { readFileSync } from 'node:fs';
import { type Browser, type Page, test } from '@playwright/test';
import { cell, emptyCells, waitForSavedGame } from '../../tests/e2e/helpers';

const OUT = 'docs/images';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

type Scheme = 'light' | 'dark';

async function open(browser: Browser, viewport: typeof PHONE, colorScheme: Scheme): Promise<Page> {
  const context = await browser.newContext({ viewport, colorScheme, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Play' }).waitFor();
  // Hide transient notices ("Ready to play offline") so they do not cover the screen.
  await page.addStyleTag({ content: '.notices { display: none !important; }' });
  await seed(page);
  return page;
}

/** Finished games over the last two months, and a daily streak ending yesterday. */
async function seed(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((resolve, reject) => {
      const request = indexedDB.open('opendoku');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('records', 'readwrite');
    const store = tx.objectStore('records');
    const day = 86_400_000;
    const now = Date.now();
    const levels = ['easy', 'medium', 'medium', 'hard', 'novice', 'expert'];
    for (let i = 0; i < 34; i++) {
      store.put({
        id: `seed-${i}`,
        difficulty: levels[i % levels.length],
        result: i % 9 === 4 ? 'lost' : 'won',
        // Times trend down: the player is getting faster.
        elapsedMs: 300_000 + i * 9_000 + ((i * 7919) % 120_000),
        mistakes: i % 3,
        hintsUsed: i % 4 === 0 ? 1 : 0,
        source: { kind: 'random' },
        finishedAt: new Date(now - (i * 1.7 + 0.4) * day).toISOString(),
      });
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    for (let d = 1; d <= 12; d++) {
      if (d === 8) continue; // one missed day
      const date = new Date(now - d * day);
      const key = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      store.put({
        id: `daily-${d}`,
        difficulty: 'medium',
        result: 'won',
        elapsedMs: 420_000 + d * 11_000,
        mistakes: 0,
        hintsUsed: 0,
        source: { kind: 'daily', date: key },
        finishedAt: new Date(date.getTime() + 3_600_000).toISOString(),
      });
    }
    await new Promise((resolve) => (tx.oncomplete = resolve));
  });
}

/** Starts a Medium game and fills part of it: values, notes, a hint, a selection. */
async function playSome(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /^Medium/ }).click();
  const game = await waitForSavedGame(page);
  // Spread the progress over the board: fill every third empty cell, notes in some others.
  const empty = emptyCells(game);
  const filled = empty.filter((_, i) => i % 3 === 0).slice(0, 15);
  const noted = empty.filter((_, i) => i % 5 === 1).slice(0, 5);
  for (const index of filled) {
    await cell(page, index).click();
    await page.keyboard.press(String(game.puzzle.solution[index]));
  }
  await page.keyboard.press('n');
  for (const index of noted) {
    const answer = game.puzzle.solution[index]!;
    await cell(page, index).click();
    for (const digit of new Set([answer, (answer % 9) + 1, ((answer + 3) % 9) + 1])) {
      await page.keyboard.press(String(digit));
    }
  }
  await page.keyboard.press('n');
  await cell(page, empty[2]!).click();
  await page.getByRole('button', { name: 'Hint' }).click();
  await cell(page, filled[4]!).click(); // highlights the same number across the board
  await page.waitForTimeout(400);
}

async function settings(page: Page, choices: string[]): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  for (const choice of choices) await page.getByText(choice, { exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
}

const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

test('phone screens', async ({ browser }) => {
  const page = await open(browser, PHONE, 'light');
  await page.waitForTimeout(300);
  await shot(page, 'home');

  await page.getByRole('button', { name: /^Daily challenge/ }).click();
  await page.getByText('Tap a past day').waitFor();
  await page.mouse.move(0, 0); // no hover highlight on a calendar day
  await shot(page, 'daily');
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await page.getByRole('button', { name: 'Statistics' }).click();
  // Both charts on screen: scroll the first one to the top, with a small margin.
  await page
    .getByRole('figure')
    .first()
    .evaluate((figure) => {
      figure.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -32);
    });
  await page.locator('.chart .slot').nth(14).hover();
  await shot(page, 'statistics');
  await page.mouse.move(0, 0);
  await page.locator('#achievements-title').evaluate((title) => {
    title.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -24);
  });
  await shot(page, 'achievements');
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await playSome(page);
  await shot(page, 'game');
  await page.context().close();
});

test('dark theme with the soft board', async ({ browser }) => {
  const page = await open(browser, PHONE, 'dark');
  await settings(page, ['Soft']);
  await playSome(page);
  await shot(page, 'game-dark');
  await page.context().close();
});

test('desktop', async ({ browser }) => {
  const page = await open(browser, DESKTOP, 'dark');
  await playSome(page);
  await shot(page, 'desktop');
  await page.context().close();
});

/** Banner: the logo, name and three phones, laid out on the app's own page so its fonts load. */
test('banner', async ({ browser }) => {
  const image = (name: string) =>
    `data:image/png;base64,${readFileSync(`${OUT}/${name}.png`).toString('base64')}`;
  const context = await browser.newContext({
    viewport: { width: 1280, height: 640 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
  });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Play' }).waitFor();
  await page.evaluate(
    ([home, game, dark]) => {
      document.body.innerHTML = `
        <div class="banner">
          <div class="text">
            <div class="brand">
              <svg width="72" height="72" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#8055d9"/>
                ${[14, 27, 40].flatMap((y) => [14, 27, 40].map((x) => `<rect x="${x}" y="${y}" width="10" height="10" rx="2.5" fill="#fff"/>`)).join('')}
              </svg>
              <h1>Opendoku</h1>
            </div>
            <p>A calm, minimal Sudoku<br/>you can self-host.<br/>No accounts, no ads, works offline.</p>
          </div>
          <div class="phones">
            <img src="${home}" class="side left"/><img src="${game}" class="main"/><img src="${dark}" class="side right"/>
          </div>
        </div>
        <style>
          html, body { margin: 0; padding: 0 !important; background: #f8f6fc; }
          .banner { box-sizing: border-box; display: flex; align-items: center; gap: 48px; width: 1280px; height: 640px; padding: 0 72px;
            background: radial-gradient(circle at 78% 50%, #e9dfff 0, #f8f6fc 60%); overflow: hidden; font-family: Inter, sans-serif; color: #211b35; }
          .text { flex: 1; }
          .brand { display: flex; align-items: center; gap: 20px; }
          h1 { margin: 0; font-family: Poppins, sans-serif; font-size: 64px; font-weight: 600; letter-spacing: -0.02em; }
          p { margin: 24px 0 0; font-size: 24px; line-height: 1.5; color: #4b4658; }
          .phones { position: relative; width: 620px; height: 640px; }
          img { position: absolute; border-radius: 28px; border: 8px solid #211b35; box-shadow: 0 24px 60px rgb(64 40 120 / 0.25); }
          .main { width: 250px; left: 185px; top: 56px; z-index: 2; }
          .side { width: 210px; top: 120px; opacity: 0.97; }
          .left { left: 0; } .right { right: 0; }
        </style>`;
    },
    [image('home'), image('game'), image('game-dark')],
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.locator('.banner').screenshot({ path: `${OUT}/banner.png` });
  await context.close();
});
