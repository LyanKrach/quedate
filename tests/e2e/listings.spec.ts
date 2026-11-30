// Prueba de extremo a extremo (E2E): un navegador real verifica la vista principal de listings.
// Ejecuta:  npm run test:e2e   (la primera vez: npx playwright install chromium)
import { expect, test } from '@playwright/test';

test('loads the listings page with heading and empty state or listing items', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Quedate' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: /Alojamientos/ })).toBeVisible();

  const emptyState = page.getByText('Todavía no hay alojamientos publicados.');
  const listItems = page.getByRole('list').getByRole('listitem');
  await expect(emptyState.or(listItems.first())).toBeVisible();

  await expect(page.getByRole('alert')).toBeEmpty();
});
