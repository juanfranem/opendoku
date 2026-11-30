import { expect, test } from '@playwright/test';

test('shows the home screen in English by default', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Opendoku' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test.describe('with a Spanish device', () => {
  test.use({ locale: 'es-ES' });

  test('shows the home screen in Spanish', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Jugar' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });
});

test('changes theme and language from settings and remembers them', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Dark', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('Español').click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();

  // The screen updates at once; saving finishes a moment later. Reload only after it.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<unknown>((resolve) => {
            const open = indexedDB.open('opendoku');
            open.onsuccess = () => {
              const get = open.result
                .transaction('settings')
                .objectStore('settings')
                .get('settings');
              get.onsuccess = () =>
                resolve((get.result as { locale?: string } | undefined)?.locale);
            };
          }),
      ),
    )
    .toBe('es');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Jugar' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('learns a technique with a worked example', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Learn techniques' }).click();
  await expect(page.getByRole('heading', { name: 'Learn techniques' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Extreme' })).toBeVisible();

  await page.getByText('X-Wing', { exact: true }).click();
  const board = page.getByRole('grid', { name: 'Example of X-Wing' });
  await expect(board).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^Removes \d from \d+ cells?\.$/)).toBeVisible();
  await expect(board.locator('.impossible:not(:empty)').first()).toBeVisible();
  await expect(board.locator('.cell.area')).toHaveCount(4);

  await page.getByText('hidden single', { exact: true }).click();
  await expect(page.getByRole('grid', { name: 'Example of hidden single' })).toBeVisible();
  await expect(page.getByText(/^Place \d in the selected cell\.$/)).toBeVisible();

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Learn techniques' })).toBeVisible();
});
