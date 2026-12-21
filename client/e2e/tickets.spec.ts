import { expect, test } from '@playwright/test';

test('an agent resolves a ticket assigned to them', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('youssef@helpdeskpro.ma');
  await page.getByLabel('Mot de passe').fill('Agent123!');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/tickets');
  await page.getByLabel('Rechercher').fill('portail client');
  await page.getByRole('link', { name: 'Impossible de se connecter au portail client' }).click();
  await page.getByRole('button', { name: 'Marquer résolu' }).click();

  await expect(page.getByText('Résolu', { exact: true }).first()).toBeVisible();
});
