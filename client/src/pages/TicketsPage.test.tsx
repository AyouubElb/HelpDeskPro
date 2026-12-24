import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody } from '../types';

const internalError: ApiErrorBody = {
  error: {
    code: 'INTERNAL_ERROR',
    message: 'Erreur interne du serveur.',
    requestId: 'a1b2c3d4-0000-4000-8000-000000000000',
  },
};

describe('TicketsPage', () => {
  it('shows the page error box with the server message and its reference when the list fails', async () => {
    server.use(http.get('*/api/tickets', () => HttpResponse.json(internalError, { status: 500 })));
    renderPage('/tickets', { user: makeUser() });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Cette page n’a pas pu s’afficher');
    expect(alert).toHaveTextContent('Erreur interne du serveur. (réf. a1b2c3d4)');
  });

  it('loads the list again when you click Réessayer', async () => {
    const user = userEvent.setup();
    server.use(http.get('*/api/tickets', () => HttpResponse.json(internalError, { status: 500 }), { once: true }));
    renderPage('/tickets', { user: makeUser() });

    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('heading', { name: 'Aucun ticket pour l’instant' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
