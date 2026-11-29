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
