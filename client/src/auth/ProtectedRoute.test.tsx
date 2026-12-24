import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody } from '../types';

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

  it('shows the page error box with the server message and its reference when the session check fails', async () => {
    server.use(
      http.get('*/api/auth/me', () =>
        HttpResponse.json<ApiErrorBody>(
          {
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Erreur interne du serveur.',
              requestId: 'd4e5f6a7-0000-4000-8000-000000000000',
            },
          },
          { status: 500 },
        ),
      ),
    );
    renderPage('/tickets', { user: null });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Cette page n’a pas pu s’afficher');
    expect(alert).toHaveTextContent('Erreur interne du serveur. (réf. d4e5f6a7)');
  });
});
