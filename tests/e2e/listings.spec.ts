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

test('favorites can be undone and redone with keyboard shortcuts', async ({ page }) => {
  await page.route('**/api/listings?*', (route) =>
    route.fulfill({
      json: [{
        id: 1,
        hostId: 1,
        title: 'Apartamento en Mérida',
        description: null,
        city: 'Mérida',
        latitude: null,
        longitude: null,
        pricePerNight: 80,
        guestCapacity: 2,
        createdAt: new Date().toISOString(),
      }],
    }),
  );
  await page.goto('/');

  const saveButton = page.getByRole('button', { name: 'Guardar en favoritos' });
  await expect(saveButton).toBeVisible();
  await saveButton.click();
  await expect(page.getByRole('button', { name: 'Quitar de favoritos' })).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('Control+z');
  await expect(page.getByRole('button', { name: 'Guardar en favoritos' })).toHaveAttribute('aria-pressed', 'false');

  await page.keyboard.press('Control+y');
  await expect(page.getByRole('button', { name: 'Quitar de favoritos' })).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: 'Guardar en favoritos' }).click();
  await page.keyboard.press('Control+y');
  await expect(page.getByRole('button', { name: 'Quitar de favoritos' })).toHaveAttribute('aria-pressed', 'true');
});
