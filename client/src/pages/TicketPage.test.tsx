import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeTicket, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, Comment, Ticket } from '../types';

/** Answers the two requests the ticket page makes for this ticket. */
function serveTicket(ticket: Ticket) {
  server.use(
    http.get(`*/api/tickets/${ticket.id}`, () => HttpResponse.json<Ticket>(ticket)),
    http.get(`*/api/tickets/${ticket.id}/comments`, () => HttpResponse.json<{ data: Comment[] }>({ data: [] })),
  );
}

describe('TicketPage', () => {
  it('shows the assigned agent the status buttons and no delete button', async () => {
    const agent = makeUser({ role: 'agent' });
    const ticket = makeTicket({ status: 'in_progress', assignedTo: { id: agent.id, name: agent.name } });
    serveTicket(ticket);
    renderPage(`/tickets/${ticket.id}`, { user: agent });

    expect(await screen.findByRole('button', { name: 'Marquer résolu' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Supprimer le ticket' })).not.toBeInTheDocument();
  });

  it('shows the admin the delete button on an open ticket', async () => {
    const admin = makeUser({ role: 'admin', name: 'Admin' });
    const ticket = makeTicket({ status: 'open' });
    serveTicket(ticket);
    renderPage(`/tickets/${ticket.id}`, { user: admin });

    expect(await screen.findByRole('button', { name: 'Supprimer le ticket' })).toBeInTheDocument();
  });

  it('shows the page error box with the server message and its reference when the ticket fails', async () => {
    server.use(
      http.get('*/api/tickets/ticket-x', () =>
        HttpResponse.json<ApiErrorBody>(
          {
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Erreur interne du serveur.',
              requestId: 'c3d4e5f6-0000-4000-8000-000000000000',
            },
          },
          { status: 500 },
        ),
      ),
      http.get('*/api/tickets/ticket-x/comments', () => HttpResponse.json<{ data: Comment[] }>({ data: [] })),
    );
    renderPage('/tickets/ticket-x', { user: makeUser() });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Cette page n’a pas pu s’afficher');
    expect(alert).toHaveTextContent('Erreur interne du serveur. (réf. c3d4e5f6)');
  });
});
