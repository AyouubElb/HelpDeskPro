import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeActivity, makeCustomer, makeTicket, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { Activity, ActivityPage, ApiErrorBody, Comment, CustomerPage, Ticket } from '../types';

/** Answers the two requests the ticket page makes for this ticket. */
function serveTicket(ticket: Ticket) {
  server.use(
    http.get(`*/api/tickets/${ticket.id}`, () => HttpResponse.json<Ticket>(ticket)),
    http.get(`*/api/tickets/${ticket.id}/comments`, () => HttpResponse.json<{ data: Comment[] }>({ data: [] })),
  );
}

/** Pages the entries like the API. `onRequest` sees each page asked for. */
function serveActivity(ticket: Ticket, entries: Activity[], onRequest?: (page: number) => void) {
  server.use(
    http.get(`*/api/tickets/${ticket.id}/activity`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      const page = Number(params.get('page'));
      const pageSize = Number(params.get('pageSize'));
      onRequest?.(page);
      return HttpResponse.json<ActivityPage>({
        data: entries.slice((page - 1) * pageSize, page * pageSize),
        meta: { page, pageSize, total: entries.length, totalPages: Math.ceil(entries.length / pageSize) },
      });
    }),
  );
}

function failActivity(ticket: Ticket, onRequest?: () => void) {
  server.use(
    http.get(`*/api/tickets/${ticket.id}/activity`, () => {
      onRequest?.();
      return HttpResponse.json<ApiErrorBody>(
        { error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur.' } },
        { status: 500 },
      );
    }),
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

  it('corrects the category from the edit form', async () => {
    const user = userEvent.setup();
    const agent = makeUser({ role: 'agent' });
    const ticket = makeTicket({ category: 'software', createdBy: { id: agent.id, name: agent.name } });
    let sent: unknown;
    serveTicket(ticket);
    server.use(
      http.put(`*/api/tickets/${ticket.id}`, async ({ request }) => {
        sent = await request.json();
        serveTicket({ ...ticket, category: 'network' });
        return HttpResponse.json<Ticket>({ ...ticket, category: 'network' });
      }),
    );
    renderPage(`/tickets/${ticket.id}`, { user: agent });

    expect(await screen.findByText(/^Logiciel · Créé par/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Modifier' }));
    const form = within(screen.getByRole('dialog', { name: 'Modifier le ticket' }));
    expect(form.getByLabelText('Catégorie')).toHaveValue('software');
    await user.selectOptions(form.getByLabelText('Catégorie'), 'Réseau');
    await user.click(form.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText(/^Réseau · Créé par/)).toBeInTheDocument();
    expect(sent).toMatchObject({ category: 'network' });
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

describe('the activity tab on the ticket page', () => {
  const twelveEntries = () =>
    Array.from({ length: 12 }, (_, i) =>
      makeActivity({
        type: 'updated',
        changes: [{ field: 'title', from: `Titre ${11 - i}`, to: `Titre ${12 - i}` }],
      }),
    );

  it('opens the comments first and asks for the history only once its tab is open', async () => {
    const user = userEvent.setup();
    const ticket = makeTicket();
    const requested: number[] = [];
    serveTicket(ticket);
    serveActivity(ticket, [makeActivity()], (page) => requested.push(page));
    renderPage(`/tickets/${ticket.id}`, { user: makeUser() });

    expect(await screen.findByRole('tab', { name: 'Commentaires (0)' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Commentaires (0)' })).toBeVisible();
    expect(requested).toStrictEqual([]);

    await user.click(screen.getByRole('tab', { name: 'Activité' }));

    expect(await screen.findByText('a créé le ticket')).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Activité' })).toHaveAttribute('aria-selected', 'true');
    expect(requested).toStrictEqual([1]);
  });

  it('keeps a comment being typed after a visit to the history', async () => {
    const user = userEvent.setup();
    const ticket = makeTicket();
    serveTicket(ticket);
    serveActivity(ticket, [makeActivity()]);
    renderPage(`/tickets/${ticket.id}`, { user: makeUser() });

    await user.type(await screen.findByRole('textbox', { name: 'Nouveau commentaire' }), 'Je rappelle demain');
    await user.click(screen.getByRole('tab', { name: 'Activité' }));
    expect(await screen.findByText('a créé le ticket')).toBeVisible();
    await user.click(screen.getByRole('tab', { name: /Commentaires/ }));

    expect(screen.getByRole('textbox', { name: 'Nouveau commentaire' })).toHaveValue('Je rappelle demain');
  });

  it('opens the page of the history named in the link', async () => {
    const ticket = makeTicket();
    const requested: number[] = [];
    serveTicket(ticket);
    serveActivity(ticket, twelveEntries(), (page) => requested.push(page));
    renderPage(`/tickets/${ticket.id}?tab=activity&page=2`, { user: makeUser() });

    expect(await screen.findByText('11 à 12 sur 12 activités')).toBeInTheDocument();
    expect(screen.getByText('Titre : Titre 0 → Titre 1')).toBeInTheDocument();
    expect(requested).toStrictEqual([2]);
  });

  it('goes back to the first page after a change of tab', async () => {
    const user = userEvent.setup();
    const ticket = makeTicket();
    serveTicket(ticket);
    serveActivity(ticket, twelveEntries());
    renderPage(`/tickets/${ticket.id}?tab=activity&page=2`, { user: makeUser() });

    expect(await screen.findByText('11 à 12 sur 12 activités')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Commentaires/ }));
    await user.click(screen.getByRole('tab', { name: 'Activité' }));

    expect(await screen.findByText('1 à 10 sur 12 activités')).toBeInTheDocument();
  });

  it('opens the comments when the tab in the link is unknown', async () => {
    const ticket = makeTicket();
    serveTicket(ticket);
    renderPage(`/tickets/${ticket.id}?tab=banana`, { user: makeUser() });

    expect(await screen.findByRole('tab', { name: 'Commentaires (0)' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows who made each change, with one line per field', async () => {
    const ticket = makeTicket();
    serveTicket(ticket);
    serveActivity(ticket, [
      makeActivity({
        type: 'updated',
        author: { id: 'admin-1', name: 'Nadia', role: 'admin' },
        changes: [
          { field: 'title', from: 'Panne', to: 'Panne réseau' },
          { field: 'requester', from: { id: 'c1', name: 'Karim' }, to: { id: 'c2', name: 'Omar' } },
          { field: 'priority', from: 'medium', to: 'high' },
          { field: 'dueAt', from: '2026-12-02T09:00:00', to: '2026-12-01T13:00:00' },
        ],
      }),
      makeActivity({
        type: 'assigned',
        author: { id: 'admin-1', name: 'Nadia', role: 'admin' },
        changes: [
          { field: 'assignedTo', from: { id: 'u1', name: 'Sara' }, to: null },
          { field: 'status', from: 'in_progress', to: 'open' },
        ],
      }),
    ]);
    renderPage(`/tickets/${ticket.id}?tab=activity`, { user: makeUser() });

    const panel = await screen.findByRole('tabpanel', { name: 'Activité' });
    const [edited, removed] = await within(panel).findAllByRole('listitem');
    for (const text of [
      'Nadia',
      'Admin',
      'a modifié le ticket',
      'Titre : Panne → Panne réseau',
      'Demandeur : Karim → Omar',
      'Priorité : Moyenne → Haute',
      'Échéance : 02/12/2026 09:00 → 01/12/2026 13:00',
    ]) {
      expect(within(edited).getByText(text)).toBeInTheDocument();
    }
    for (const text of ['a retiré l’agent', 'Agent : Sara → Non assigné', 'Statut : En cours → Ouvert']) {
      expect(within(removed).getByText(text)).toBeInTheDocument();
    }
  });

  it('unfolds the description before and after', async () => {
    const user = userEvent.setup();
    const ticket = makeTicket();
    serveTicket(ticket);
    serveActivity(ticket, [
      makeActivity({
        type: 'updated',
        changes: [{ field: 'description', from: 'Écran noir.', to: 'Écran bleu.' }],
      }),
    ]);
    renderPage(`/tickets/${ticket.id}?tab=activity`, { user: makeUser() });

    const toggle = await screen.findByText('Voir');
    expect(screen.getByText('Écran noir.')).not.toBeVisible();
    await user.click(toggle);

    expect(screen.getByText('Écran noir.')).toBeVisible();
    expect(screen.getByText('Écran bleu.')).toBeVisible();
  });

  it('adds the new entry after a status change', async () => {
    const user = userEvent.setup();
    const agent = makeUser({ role: 'agent' });
    const ticket = makeTicket({ status: 'open', assignedTo: { id: agent.id, name: agent.name } });
    const created = makeActivity();
    serveTicket(ticket);
    serveActivity(ticket, [created]);
    server.use(
      http.patch(`*/api/tickets/${ticket.id}/status`, () => {
        serveActivity(ticket, [
          makeActivity({ type: 'status_changed', changes: [{ field: 'status', from: 'open', to: 'in_progress' }] }),
          created,
        ]);
        return HttpResponse.json<Ticket>({ ...ticket, status: 'in_progress' });
      }),
    );
    renderPage(`/tickets/${ticket.id}?tab=activity`, { user: agent });

    expect(await screen.findByText('a créé le ticket')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Passer en cours' }));

    expect(await screen.findByText('a passé le ticket en cours')).toBeInTheDocument();
  });

  it('keeps the entries on screen when the refresh fails', async () => {
    const user = userEvent.setup();
    const agent = makeUser({ role: 'agent' });
    const ticket = makeTicket({ status: 'open', assignedTo: { id: agent.id, name: agent.name } });
    serveTicket(ticket);
    serveActivity(ticket, [makeActivity()]);
    let refreshed = false;
    server.use(
      http.patch(`*/api/tickets/${ticket.id}/status`, () => {
        failActivity(ticket, () => {
          refreshed = true;
        });
        return HttpResponse.json<Ticket>({ ...ticket, status: 'in_progress' });
      }),
    );
    renderPage(`/tickets/${ticket.id}?tab=activity`, { user: agent });

    expect(await screen.findByText('a créé le ticket')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Passer en cours' }));
    await waitFor(() => expect(refreshed).toBe(true));

    expect(screen.getByText('a créé le ticket')).toBeInTheDocument();
    expect(screen.queryByText('L’activité n’a pas pu s’afficher.')).not.toBeInTheDocument();
  });

  it('shows a waiting message while the history loads', async () => {
    const ticket = makeTicket();
    serveTicket(ticket);
    serveActivity(ticket, [makeActivity()]);
    renderPage(`/tickets/${ticket.id}?tab=activity`, { user: makeUser() });

    expect(await screen.findByText('Chargement de l’activité…')).toBeInTheDocument();
    expect(await screen.findByText('a créé le ticket')).toBeInTheDocument();
    expect(screen.queryByText('Chargement de l’activité…')).not.toBeInTheDocument();
  });

  it('offers a retry inside the tab when the history fails, and the page keeps working', async () => {
    const user = userEvent.setup();
    const agent = makeUser({ role: 'agent' });
    const ticket = makeTicket({ assignedTo: { id: agent.id, name: agent.name } });
    serveTicket(ticket);
    failActivity(ticket);
    renderPage(`/tickets/${ticket.id}?tab=activity`, { user: agent });

    const panel = within(await screen.findByRole('tabpanel', { name: 'Activité' }));
    expect(await panel.findByRole('alert')).toHaveTextContent('L’activité n’a pas pu s’afficher.');
    expect(screen.getByRole('button', { name: 'Passer en cours' })).toBeEnabled();

    serveActivity(ticket, [makeActivity()]);
    await user.click(panel.getByRole('button', { name: 'Réessayer' }));

    expect(await panel.findByText('a créé le ticket')).toBeInTheDocument();
  });

  it('leads back to the first page from a page past the end', async () => {
    const user = userEvent.setup();
    const ticket = makeTicket();
    serveTicket(ticket);
    serveActivity(ticket, [makeActivity()]);
    renderPage(`/tickets/${ticket.id}?tab=activity&page=9`, { user: makeUser() });

    expect(await screen.findByText('Aucune activité sur cette page.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voir la première page' }));

    expect(await screen.findByText('a créé le ticket')).toBeInTheDocument();
  });
});
