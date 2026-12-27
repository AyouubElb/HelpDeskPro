import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { makeCustomer, makeTicket, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, Customer, CustomerPage, TicketPage } from '../types';

const HAS_TICKETS = 'Ce client a des tickets, il ne peut pas être supprimé.';
const admin = makeUser({ role: 'admin', name: 'Admin' });
const agent = makeUser({ role: 'agent' });

function serveCustomer(customer: Customer) {
  server.use(http.get(`*/api/customers/${customer.id}`, () => HttpResponse.json<Customer>(customer)));
}

describe('CustomerPage', () => {
  it('shows the company and links to the email and the phone', async () => {
    const customer = makeCustomer({
      name: 'Karim Alami',
      company: { id: 'company-1', name: 'Atlas Logistique' },
      email: 'karim@atlas.example',
      phone: '+212 6 12-34-56-78',
    });
    serveCustomer(customer);
    renderPage(`/customers/${customer.id}`, { user: agent });

    expect(await screen.findByRole('heading', { name: 'Karim Alami', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Atlas Logistique')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'karim@atlas.example' })).toHaveAttribute(
      'href',
      'mailto:karim@atlas.example',
    );
    expect(screen.getByRole('link', { name: '+212 6 12-34-56-78' })).toHaveAttribute('href', 'tel:+212612345678');
  });

  it('asks only for the tickets of this customer, page by page', async () => {
    const user = userEvent.setup();
    const customer = makeCustomer({ ticketCount: 11 });
    const queries: Record<string, string>[] = [];
    serveCustomer(customer);
    server.use(
      http.get('*/api/tickets', ({ request }) => {
        const query = Object.fromEntries(new URL(request.url).searchParams);
        queries.push(query);
        return HttpResponse.json<TicketPage>({
          data: [makeTicket({ title: `Ticket de la page ${query.page}` })],
          meta: { page: Number(query.page), pageSize: 10, total: 11, totalPages: 2 },
        });
      }),
    );
    renderPage(`/customers/${customer.id}`, { user: agent });

    expect(await screen.findByRole('link', { name: 'Ticket de la page 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Page 2' }));

    expect(await screen.findByRole('link', { name: 'Ticket de la page 2' })).toBeInTheDocument();
    expect(queries).toEqual([
      { requester: customer.id, page: '1', pageSize: '10' },
      { requester: customer.id, page: '2', pageSize: '10' },
    ]);
  });

  it('says when the customer has no tickets', async () => {
    const customer = makeCustomer();
    serveCustomer(customer);
    renderPage(`/customers/${customer.id}`, { user: agent });

    expect(await screen.findByRole('heading', { name: 'Aucun ticket pour ce client' })).toBeInTheDocument();
  });

  it('says when the customer does not exist, with a link to the list', async () => {
    server.use(
      http.get('*/api/customers/unknown', () =>
        HttpResponse.json<ApiErrorBody>(
          { error: { code: 'NOT_FOUND', message: 'Client introuvable.' } },
          { status: 404 },
        ),
      ),
    );
    renderPage('/customers/unknown', { user: agent });

    expect(await screen.findByRole('heading', { name: 'Ce client n’existe pas' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir les clients' })).toHaveAttribute('href', '/customers');
  });

  it('edits the customer from a form filled with the current values', async () => {
    const user = userEvent.setup();
    const customer = makeCustomer({ name: 'Karim', email: 'karim@atlas.example', phone: '0612345678' });
    let sent: unknown;
    serveCustomer(customer);
    server.use(
      http.put(`*/api/customers/${customer.id}`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json<Customer>({ ...customer, name: 'Karim Alami' });
      }),
    );
    renderPage(`/customers/${customer.id}`, { user: agent });

    await user.click(await screen.findByRole('button', { name: 'Modifier' }));
    const dialog = screen.getByRole('dialog', { name: 'Modifier le client' });
    expect(within(dialog).getByLabelText('Nom')).toHaveValue('Karim');
    expect(within(dialog).getByLabelText('Email')).toHaveValue('karim@atlas.example');
    expect(within(dialog).getByLabelText('Téléphone')).toHaveValue('0612345678');
    await user.type(within(dialog).getByLabelText('Nom'), ' Alami');
    await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('heading', { name: 'Karim Alami', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent).toEqual({ name: 'Karim Alami', company: '', email: 'karim@atlas.example', phone: '0612345678' });
  });
});

describe('deleting a customer', () => {
  it('offers no delete button to an agent', async () => {
    const customer = makeCustomer({ ticketCount: 0 });
    serveCustomer(customer);
    renderPage(`/customers/${customer.id}`, { user: agent });

    expect(await screen.findByRole('button', { name: 'Modifier' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Supprimer' })).not.toBeInTheDocument();
  });

  it('disables the button and says why when the customer has tickets', async () => {
    const customer = makeCustomer({ ticketCount: 1 });
    serveCustomer(customer);
    renderPage(`/customers/${customer.id}`, { user: admin });

    const button = await screen.findByRole('button', { name: 'Supprimer' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(HAS_TICKETS);
  });

  it('deletes the customer once confirmed and returns to the list', async () => {
    const user = userEvent.setup();
    const customer = makeCustomer({ name: 'Karim' });
    let deleted = false;
    serveCustomer(customer);
    server.use(
      http.delete(`*/api/customers/${customer.id}`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get('*/api/customers', () =>
        HttpResponse.json<CustomerPage>({ data: [], meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 } }),
      ),
    );
    renderPage(`/customers/${customer.id}`, { user: admin });

    await user.click(await screen.findByRole('button', { name: 'Supprimer' }));
    expect(deleted).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer le client' }));

    expect(await screen.findByRole('heading', { name: 'Aucun client pour l’instant' })).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it('shows the refusal when a ticket was created in the meantime, then disables the button', async () => {
    const user = userEvent.setup();
    const customer = makeCustomer({ ticketCount: 0 });
    serveCustomer(customer);
    server.use(
      http.delete(`*/api/customers/${customer.id}`, () => {
        serveCustomer({ ...customer, ticketCount: 1 });
        return HttpResponse.json<ApiErrorBody>(
          { error: { code: 'CUSTOMER_HAS_TICKETS', message: HAS_TICKETS } },
          { status: 409 },
        );
      }),
    );
    renderPage(`/customers/${customer.id}`, { user: admin });

    await user.click(await screen.findByRole('button', { name: 'Supprimer' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Oui, supprimer le client' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(HAS_TICKETS);
    await user.click(within(dialog).getByRole('button', { name: 'Garder le client' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Supprimer' })).toBeDisabled());
  });
});
