import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeCustomer, makeTicket, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, Comment, Customer, CustomerPage, Ticket, TicketPage } from '../types';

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

  it('shows the requester of each ticket with their company', async () => {
    const requester = makeCustomer({ name: 'Karim Alami', company: { id: 'company-1', name: 'Atlas Logistique' } });
    server.use(
      http.get('*/api/tickets', () =>
        HttpResponse.json<TicketPage>({
          data: [makeTicket({ title: 'Imprimante en panne', requester })],
          meta: { page: 1, pageSize: 8, total: 1, totalPages: 1 },
        }),
      ),
    );
    renderPage('/tickets', { user: makeUser() });

    const row = await screen.findByRole('row', { name: /Imprimante en panne/ });
    expect(screen.getByRole('columnheader', { name: 'Demandeur' })).toBeInTheDocument();
    expect(within(row).getByText('Karim Alami')).toBeInTheDocument();
    expect(within(row).getByText('Atlas Logistique')).toBeInTheDocument();
  });
});

describe('a page number that is too high', () => {
  it('says so, and goes back to the first page with the same filters', async () => {
    const user = userEvent.setup();
    const asked: string[] = [];
    server.use(
      http.get('*/api/tickets', ({ request }) => {
        const query = new URL(request.url).searchParams;
        const page = Number(query.get('page'));
        asked.push(`${query.get('status')} ${page}`);
        return HttpResponse.json<TicketPage>({
          data: page === 1 ? [makeTicket({ title: 'Imprimante en panne' })] : [],
          meta: { page, pageSize: 8, total: 1, totalPages: 1 },
        });
      }),
    );
    renderPage('/tickets?page=99&status=open', { user: makeUser() });

    expect(await screen.findByRole('heading', { name: 'Cette page n’existe pas' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voir la première page' }));

    expect(await screen.findByRole('link', { name: 'Imprimante en panne' })).toBeInTheDocument();
    expect(asked).toEqual(['open 99', 'open 1']);
  });
});

describe('the category filter', () => {
  /** Serves one network ticket and records the category each request asks for. */
  function serveNetworkTicket() {
    const asked: (string | null)[] = [];
    server.use(
      http.get('*/api/tickets', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('category'));
        return HttpResponse.json<TicketPage>({
          data: [makeTicket({ category: 'network' })],
          meta: { page: 1, pageSize: 8, total: 1, totalPages: 1 },
        });
      }),
    );
    return asked;
  }

  it('asks for the chosen category', async () => {
    const user = userEvent.setup();
    const asked = serveNetworkTicket();
    renderPage('/tickets', { user: makeUser() });

    expect(await screen.findByRole('cell', { name: /Réseau · créé le/ })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Catégorie'), 'Réseau');

    await waitFor(() => expect(asked).toEqual([null, 'network']));
  });

  it.each([
    ['network', 'network', 'network'],
    ['abc', '', null],
  ])('reads ?category=%s from the link', async (inLink, selected, sent) => {
    const asked = serveNetworkTicket();
    renderPage(`/tickets?category=${inLink}`, { user: makeUser() });

    expect(await screen.findByRole('cell', { name: /Réseau · créé le/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Catégorie')).toHaveValue(selected);
    expect(asked).toEqual([sent]);
  });
});

describe('choosing the requester of a new ticket', () => {
  const karim = makeCustomer({ name: 'Karim Alami', email: 'karim@atlas.example' });

  /** Opens the form; the customer search finds Karim only, and its queries are returned. */
  async function openForm() {
    const user = userEvent.setup();
    const queries: Record<string, string>[] = [];
    server.use(
      http.get('*/api/customers', ({ request }) => {
        const query = Object.fromEntries(new URL(request.url).searchParams);
        queries.push(query);
        const data = karim.name.toLowerCase().includes(query.search) ? [karim] : [];
        return HttpResponse.json<CustomerPage>({
          data,
          meta: { page: 1, pageSize: 8, total: data.length, totalPages: data.length },
        });
      }),
    );
    renderPage('/tickets', { user: makeUser() });
    await user.click(await screen.findByRole('button', { name: 'Nouveau ticket' }));
    const form = within(screen.getByRole('dialog', { name: 'Nouveau ticket' }));
    return { user, queries, form, picker: form.getByRole('combobox', { name: 'Demandeur' }) };
  }

  it('refuses an empty form and moves to the requester', async () => {
    const { user, form, picker } = await openForm();

    await user.click(form.getByRole('button', { name: 'Créer le ticket' }));

    // A request would fail the test: there is no handler for POST.
    expect(await form.findByText('Choisissez un demandeur.')).toBeInTheDocument();
    expect(picker).toHaveAccessibleDescription('Choisissez un demandeur.');
    expect(picker).toHaveFocus();
    expect(form.getByLabelText('Catégorie')).toHaveAccessibleDescription('Choisissez une catégorie.');
  });

  it('picks a customer with the keyboard without sending the form', async () => {
    const sent: unknown[] = [];
    const created = makeTicket({ title: 'Imprimante en panne', requester: karim });
    server.use(
      http.post('*/api/tickets', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json<Ticket>(created, { status: 201 });
      }),
      http.get(`*/api/tickets/${created.id}`, () => HttpResponse.json<Ticket>(created)),
      http.get(`*/api/tickets/${created.id}/comments`, () => HttpResponse.json<{ data: Comment[] }>({ data: [] })),
    );
    const { user, queries, form, picker } = await openForm();
    await user.type(form.getByLabelText('Titre'), 'Imprimante en panne');
    await user.selectOptions(form.getByLabelText('Catégorie'), 'Matériel');
    await user.type(form.getByLabelText('Description'), 'Plus aucune impression.');

    await user.type(picker, 'karim');
    const option = await form.findByRole('option', { name: /Karim Alami/ });
    await user.keyboard('{ArrowDown}');
    expect(picker).toHaveAttribute('aria-activedescendant', option.id);
    await user.keyboard('{Enter}');

    expect(form.getByRole('group', { name: 'Demandeur' })).toHaveTextContent('Karim Alami');
    expect(queries).toEqual([{ search: 'karim', pageSize: '8' }]);
    expect(sent).toEqual([]);

    await user.click(form.getByRole('button', { name: 'Créer le ticket' }));

    expect(await screen.findByRole('heading', { name: 'Imprimante en panne', level: 1 })).toBeInTheDocument();
    expect(await screen.findByText('Aucun commentaire pour l’instant.')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        requesterId: karim.id,
        title: 'Imprimante en panne',
        category: 'hardware',
        description: 'Plus aucune impression.',
        priority: 'medium',
      },
    ]);
  });

  it('closes the list with Escape and keeps the text', async () => {
    const { user, form, picker } = await openForm();
    await user.type(picker, 'karim');
    await form.findByRole('option', { name: /Karim Alami/ });

    await user.keyboard('{Escape}');

    expect(picker).toHaveAttribute('aria-expanded', 'false');
    expect(form.queryByRole('option', { name: /Karim Alami/ })).not.toBeInTheDocument();
    expect(picker).toHaveValue('karim');
  });

  it('asks before losing what was typed', async () => {
    const { user, form } = await openForm();
    await user.type(form.getByLabelText('Titre'), 'Imprimante');

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Continuer la saisie' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(form.getByLabelText('Titre')).toHaveValue('Imprimante');

    await user.click(form.getByRole('button', { name: 'Annuler' }));
    await user.click(screen.getByRole('button', { name: 'Oui, abandonner' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes without asking when the typed text was erased', async () => {
    const { user, form } = await openForm();
    await user.type(form.getByLabelText('Titre'), 'Imprimante');
    await user.clear(form.getByLabelText('Titre'));

    await user.click(form.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks when only the requester was chosen', async () => {
    const { user, form, picker } = await openForm();
    await user.type(picker, 'karim');
    await user.click(await form.findByRole('option', { name: /Karim Alami/ }));

    await user.click(form.getByRole('button', { name: 'Fermer le panneau' }));

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('creates the customer who was not found and keeps the ticket already typed', async () => {
    const omar = makeCustomer({ name: 'Omar', email: null, phone: '0612345678' });
    server.use(http.post('*/api/customers', () => HttpResponse.json<Customer>(omar, { status: 201 })));
    const { user, form, picker } = await openForm();
    await user.type(form.getByLabelText('Titre'), 'Imprimante en panne');

    await user.type(picker, 'Omar');
    expect(await form.findByText('Aucun client trouvé')).toBeInTheDocument();
    await user.click(form.getByRole('option', { name: /Créer «\sOmar\s»/ }));
    const customerForm = within(screen.getByRole('dialog', { name: 'Nouveau client' }));
    expect(customerForm.getByLabelText('Nom')).toHaveValue('Omar');
    await user.type(customerForm.getByLabelText('Téléphone'), '0612345678');
    await user.click(customerForm.getByRole('button', { name: 'Créer le client' }));

    expect(await form.findByRole('group', { name: 'Demandeur' })).toHaveTextContent('Omar');
    expect(screen.queryByRole('dialog', { name: 'Nouveau client' })).not.toBeInTheDocument();
    expect(form.getByLabelText('Titre')).toHaveValue('Imprimante en panne');
  });

  it('leaves the ticket form unchanged when the new customer is cancelled', async () => {
    const { user, form, picker } = await openForm();
    await user.type(form.getByLabelText('Titre'), 'Imprimante en panne');
    await user.type(picker, 'Omar');
    await form.findByText('Aucun client trouvé');
    await user.click(form.getByRole('option', { name: /Créer «\sOmar\s»/ }));

    const customerForm = within(screen.getByRole('dialog', { name: 'Nouveau client' }));
    await user.click(customerForm.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('dialog', { name: 'Nouveau client' })).not.toBeInTheDocument();
    expect(form.getByLabelText('Titre')).toHaveValue('Imprimante en panne');
    expect(form.getByRole('combobox', { name: 'Demandeur' })).toHaveValue('Omar');
  });
});
