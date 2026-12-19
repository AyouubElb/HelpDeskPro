import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';

describe('ProtectedRoute', () => {
  it('sends a visitor without a session to the login page', async () => {
    renderPage('/tickets', { user: null });

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument();
  });

  it('shows the protected page to a signed in user', async () => {
    renderPage('/tickets', { user: makeUser() });

    expect(await screen.findByRole('heading', { name: 'Tickets' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Connexion' })).not.toBeInTheDocument();
  });
});
