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

test('an agent starts a ticket and finds the change in its history', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('youssef@helpdeskpro.ma');
  await page.getByLabel('Mot de passe').fill('Agent123!');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/tickets');
  await page.getByLabel('Rechercher').fill('adresse de livraison');
  await page.getByRole('link', { name: "Changement d'adresse de livraison" }).click();
  await page.getByRole('button', { name: 'Passer en cours' }).click();
  await page.getByRole('tab', { name: 'Activité' }).click();

  const entries = page.getByRole('tabpanel', { name: 'Activité' }).getByRole('listitem');
  await expect(entries.first()).toContainText('Youssef Amrani');
  await expect(entries.first()).toContainText('a passé le ticket en cours');
  await expect(entries.first()).toContainText('Statut : Ouvert → En cours');
  await expect(entries.last()).toContainText('a créé le ticket');

  await page.reload();
  await expect(page).toHaveURL(/tab=activity/);
  await expect(entries.first()).toContainText('a passé le ticket en cours');

  await page.goBack();
  await expect(page.getByRole('tab', { name: /Commentaires/ })).toHaveAttribute('aria-selected', 'true');
});
