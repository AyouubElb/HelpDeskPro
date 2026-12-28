import { expect, test } from '@playwright/test';

test('an agent creates a ticket for a customer and finds it on their page', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('youssef@helpdeskpro.ma');
  await page.getByLabel('Mot de passe').fill('Agent123!');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/tickets');
  await page.getByRole('button', { name: 'Nouveau ticket' }).click();
  const form = page.getByRole('dialog', { name: 'Nouveau ticket' });
  const picker = form.getByRole('combobox', { name: 'Demandeur' });
  const karim = form.getByRole('option', { name: /Karim Tazi/ });

  await picker.fill('karim');
  await expect(karim).toBeVisible();
  await picker.press('Escape');
  await expect(karim).toBeHidden();
  await expect(form).toBeVisible();

  await picker.fill('tazi');
  await expect(karim).toBeEnabled();
  await picker.press('ArrowDown');
  await picker.press('Enter');
  await expect(form.getByRole('group', { name: 'Demandeur' })).toContainText('Karim Tazi');

  await form.getByLabel('Titre').fill('Scanner du quai numéro 2 en panne');
  await form.getByLabel('Catégorie').selectOption('Matériel');
  await form.getByLabel('Description').fill('Le scanner ne lit plus aucun code-barres.');
  await form.getByRole('button', { name: 'Créer le ticket' }).click();

  await expect(page.getByRole('heading', { name: 'Scanner du quai numéro 2 en panne' })).toBeVisible();
  await page.getByRole('link', { name: 'Karim Tazi' }).click();

  await expect(page).toHaveURL(/\/customers\/.+/);
  await expect(page.getByRole('heading', { name: 'Karim Tazi' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Scanner du quai numéro 2 en panne' })).toBeVisible();
});
