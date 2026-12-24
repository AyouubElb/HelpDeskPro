import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody } from '../types';

describe('DashboardPage', () => {
  it('shows the page error box with the server message and its reference when the stats fail', async () => {
    server.use(
      http.get('*/api/dashboard/stats', () =>
        HttpResponse.json<ApiErrorBody>(
          {
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Erreur interne du serveur.',
              requestId: 'b2c3d4e5-0000-4000-8000-000000000000',
            },
          },
          { status: 500 },
        ),
      ),
    );
    renderPage('/', { user: makeUser() });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Cette page n’a pas pu s’afficher');
    expect(alert).toHaveTextContent('Erreur interne du serveur. (réf. b2c3d4e5)');
  });
});
