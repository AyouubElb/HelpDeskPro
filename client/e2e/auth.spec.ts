import { expect, test } from '@playwright/test';

test('an agent logs in and sees the dashboard', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('E-mail').fill('youssef@helpdeskpro.ma');
  await page.getByLabel('Mot de passe').fill('Agent123!');
  await page.getByRole('button', { name: 'Se connecter' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
});
