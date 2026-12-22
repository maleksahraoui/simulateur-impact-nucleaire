import { test, expect } from '@playwright/test';

// Tests E2E : carte, catalogue d'engins, pose d'un
// point d'impact et tracé des quatre zones d'effet.

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('la carte interactive s\'affiche (US-05)', async ({ page }) => {
  await expect(page.locator('#map')).toBeVisible();
  // Les tuiles OpenStreetMap se chargent dans le conteneur Leaflet.
  await expect(page.locator('.leaflet-tile-pane')).toBeAttached();
});

test('le catalogue d\'engins est peuplé (US-09)', async ({ page }) => {
  const options = page.locator('#weapon option');
  // Six engins + l\'entrée « puissance personnalisée ».
  await expect(options).toHaveCount(7);
  await expect(page.locator('#weapon option', { hasText: 'Little Boy' })).toHaveCount(1);
});

test('poser un point d\'impact dessine les zones d\'effet (US-06 + US-08)', async ({ page }) => {
  await page.selectOption('#weapon', 'tsar_bomba');

  const map = page.locator('#map');
  await map.click({ position: { x: 300, y: 250 } });

  // Le panneau de résultats apparaît avec la légende des quatre effets.
  await expect(page.locator('#results')).toBeVisible();
  await expect(page.locator('#legend li')).toHaveCount(4);

  // Quatre cercles d'effet sont tracés sur la carte (chemins SVG Leaflet).
  await expect(page.locator('path.zone-ring')).toHaveCount(4);
});

test('le bouton Effacer retire le point d\'impact', async ({ page }) => {
  await page.locator('#map').click({ position: { x: 300, y: 250 } });
  await expect(page.locator('#results')).toBeVisible();

  await page.locator('#clear').click();
  await expect(page.locator('#results')).toBeHidden();
  await expect(page.locator('path.zone-ring')).toHaveCount(0);
});
