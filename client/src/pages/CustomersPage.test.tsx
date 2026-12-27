import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeCustomer, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, Customer, CustomerPage } from '../types';

/** Answers the list by name and page, and returns the query of every request received. */
function serveCustomers(customers: Customer[]) {
  const queries: Record<string, string>[] = [];
  server.use(
    http.get('*/api/customers', ({ request }) => {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      queries.push(query);
      const page = Number(query.page);
      const pageSize = Number(query.pageSize);
      const found = customers.filter((customer) => customer.name.toLowerCase().includes(query.search ?? ''));
      return HttpResponse.json<CustomerPage>({
        data: found.slice((page - 1) * pageSize, page * pageSize),
        meta: { page, pageSize, total: found.length, totalPages: Math.ceil(found.length / pageSize) },
      });
    }),
  );
  return queries;
}

const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('CustomersPage', () => {
  it('shows the details of each customer, with a dash for a missing value', async () => {
    serveCustomers([
      makeCustomer({
        name: 'Karim Alami',
        company: { id: 'company-1', name: 'Atlas Logistique' },
        email: 'karim@atlas.example',
        phone: '0612345678',
        ticketCount: 3,
      }),
      makeCustomer({ name: 'Omar Idrissi', company: null, email: null, phone: null, ticketCount: 0 }),
    ]);
    renderPage('/customers', { user: makeUser() });

    const karim = await screen.findByRole('row', { name: /Karim Alami/ });
    expect(cells(karim)).toEqual(['Karim Alami', 'Atlas Logistique', 'karim@atlas.example', '0612345678', '3']);
    expect(cells(screen.getByRole('row', { name: /Omar Idrissi/ }))).toEqual(['Omar Idrissi', '—', '—', '—', '0']);
  });

  it('asks for the search and the page found in the URL', async () => {
    const queries = serveCustomers(Array.from({ length: 11 }, (_, i) => makeCustomer({ name: `Atlas ${i}` })));
    renderPage('/customers?search=atlas&page=2', { user: makeUser() });

    expect(await screen.findByRole('link', { name: 'Atlas 10' })).toBeInTheDocument();
    expect(screen.getByLabelText('Rechercher')).toHaveValue('atlas');
    expect(queries).toEqual([{ search: 'atlas', page: '2', pageSize: '10' }]);
  });

  it('searches once when you stop typing', async () => {
    const user = userEvent.setup();
    const queries = serveCustomers([makeCustomer({ name: 'Karim' }), makeCustomer({ name: 'Omar' })]);
    renderPage('/customers', { user: makeUser() });
    await screen.findByRole('link', { name: 'Omar' });

    await user.type(screen.getByLabelText('Rechercher'), 'karim');

    expect(await screen.findByText('1 à 1 sur 1 client')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Omar' })).not.toBeInTheDocument();
    expect(queries.map((query) => query.search)).toEqual([undefined, 'karim']);
  });

  it('loads the second page', async () => {
    const user = userEvent.setup();
    serveCustomers(Array.from({ length: 11 }, (_, i) => makeCustomer({ name: `Atlas ${i}` })));
    renderPage('/customers', { user: makeUser() });

    await user.click(await screen.findByRole('button', { name: 'Page 2' }));

    expect(await screen.findByRole('link', { name: 'Atlas 10' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  });

  it('says when there are no customers yet', async () => {
    serveCustomers([]);
    renderPage('/customers', { user: makeUser() });

    expect(await screen.findByRole('heading', { name: 'Aucun client pour l’instant' })).toBeInTheDocument();
  });

  it('says when nothing matches the search, and brings the list back', async () => {
    const user = userEvent.setup();
    serveCustomers([makeCustomer({ name: 'Karim' })]);
    renderPage('/customers?search=zzz', { user: makeUser() });

    expect(await screen.findByRole('heading', { name: /Aucun client ne correspond à «\szzz\s»/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Effacer la recherche' }));

    expect(await screen.findByRole('link', { name: 'Karim' })).toBeInTheDocument();
    expect(screen.getByLabelText('Rechercher')).toHaveValue('');
  });
});

describe('creating a customer from the Clients page', () => {
  async function openForm() {
    const user = userEvent.setup();
    serveCustomers([]);
    renderPage('/customers', { user: makeUser() });
    await user.click(await screen.findByRole('button', { name: 'Nouveau client' }));
    return { user, dialog: screen.getByRole('dialog', { name: 'Nouveau client' }) };
  }

  it('asks for an email or a phone and sends nothing', async () => {
    const { user, dialog } = await openForm();

    await user.type(within(dialog).getByLabelText('Nom'), 'Karim');
    await user.click(within(dialog).getByRole('button', { name: 'Créer le client' }));

    // A request would fail the test: there is no handler for POST.
    expect(await within(dialog).findByText('Indiquez au moins un email ou un téléphone.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Email')).toBeInvalid();
  });

  it('shows an email already used under its field and keeps the form open', async () => {
    const message = 'Un client utilise déjà cet email.';
    server.use(
      http.post('*/api/customers', () =>
        HttpResponse.json<ApiErrorBody>(
          { error: { code: 'CUSTOMER_EMAIL_TAKEN', message, details: [{ field: 'email', message }] } },
          { status: 409 },
        ),
      ),
    );
    const { user, dialog } = await openForm();

    await user.type(within(dialog).getByLabelText('Nom'), 'Karim');
    await user.type(within(dialog).getByLabelText('Email'), 'karim@atlas.example');
    await user.click(within(dialog).getByRole('button', { name: 'Créer le client' }));

    expect(await within(dialog).findByText(message)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Email')).toHaveAccessibleDescription(message);
    expect(within(dialog).getByLabelText('Nom')).toHaveValue('Karim');
  });

  it('opens the page of the new customer', async () => {
    let sent: unknown;
    server.use(
      http.post('*/api/customers', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json<Customer>(makeCustomer({ name: 'Karim', email: null, phone: '0612345678' }), {
          status: 201,
        });
      }),
    );
    const { user, dialog } = await openForm();

    await user.type(within(dialog).getByLabelText('Nom'), 'Karim');
    await user.type(within(dialog).getByLabelText('Téléphone'), '0612345678');
    await user.click(within(dialog).getByRole('button', { name: 'Créer le client' }));

    expect(await screen.findByRole('heading', { name: 'Karim', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent).toEqual({ name: 'Karim', company: '', email: '', phone: '0612345678' });
  });
});
