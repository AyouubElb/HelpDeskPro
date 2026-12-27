import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeCustomer, makeTicket, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, Comment, CustomerPage, Ticket } from '../types';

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

describe('the requester on the ticket page', () => {
  it('links to the customer page, the email and the phone', async () => {
    const requester = makeCustomer({
      name: 'Karim Alami',
      company: { id: 'company-1', name: 'Atlas Logistique' },
      email: 'karim@atlas.example',
      phone: '06 12 34 56 78',
    });
    const ticket = makeTicket({ requester });
    serveTicket(ticket);
    renderPage(`/tickets/${ticket.id}`, { user: makeUser() });

    expect(await screen.findByRole('link', { name: 'Karim Alami' })).toHaveAttribute(
      'href',
      `/customers/${requester.id}`,
    );
    expect(screen.getByText('Atlas Logistique')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'karim@atlas.example' })).toHaveAttribute(
      'href',
      'mailto:karim@atlas.example',
    );
    expect(screen.getByRole('link', { name: '06 12 34 56 78' })).toHaveAttribute('href', 'tel:0612345678');
  });

  it.each([
    ['company and email', { company: null, email: null, phone: '0612345678' }, ['Entreprise', 'Email']],
    ['company and phone', { company: null, email: 'karim@atlas.example', phone: null }, ['Entreprise', 'Téléphone']],
  ])('leaves out a missing %s', async (_case, contact, missing) => {
    const ticket = makeTicket({ requester: makeCustomer({ name: 'Karim', ...contact }) });
    serveTicket(ticket);
    renderPage(`/tickets/${ticket.id}`, { user: makeUser() });

    expect(await screen.findByRole('link', { name: 'Karim' })).toBeInTheDocument();
    for (const label of missing) expect(screen.queryByText(label)).not.toBeInTheDocument();
  });

  it('replaces the requester from the edit form', async () => {
    const user = userEvent.setup();
    const agent = makeUser({ role: 'agent' });
    const omar = makeCustomer({ name: 'Omar' });
    const ticket = makeTicket({
      createdBy: { id: agent.id, name: agent.name },
      requester: makeCustomer({ name: 'Karim' }),
    });
    let sent: unknown;
    serveTicket(ticket);
    server.use(
      http.get('*/api/customers', () =>
        HttpResponse.json<CustomerPage>({ data: [omar], meta: { page: 1, pageSize: 8, total: 1, totalPages: 1 } }),
      ),
      http.put(`*/api/tickets/${ticket.id}`, async ({ request }) => {
        sent = await request.json();
        serveTicket({ ...ticket, requester: omar });
        return HttpResponse.json<Ticket>({ ...ticket, requester: omar });
      }),
    );
    renderPage(`/tickets/${ticket.id}`, { user: agent });

    await user.click(await screen.findByRole('button', { name: 'Modifier' }));
    const form = within(screen.getByRole('dialog', { name: 'Modifier le ticket' }));
    expect(form.getByRole('group', { name: 'Demandeur' })).toHaveTextContent('Karim');
    await user.click(form.getByRole('button', { name: 'Retirer Karim' }));
    await user.type(form.getByRole('combobox', { name: 'Demandeur' }), 'omar');
    await user.click(await form.findByRole('option', { name: /^Omar/ }));
    await user.click(form.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('link', { name: 'Omar' })).toHaveAttribute('href', `/customers/${omar.id}`);
    expect(sent).toMatchObject({ requesterId: omar.id });
  });
});
