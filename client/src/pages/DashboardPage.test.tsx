import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { formatDateTime } from '../lib/format';
import { makeTicket, makeUser } from '../test/fixtures';
import { renderPage } from '../test/render';
import { server } from '../test/server';
import type { ApiErrorBody, ChartDay, Comment, DashboardStats, Ticket, User } from '../types';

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

const numbers: DashboardStats = { open: 3, inProgress: 2, overdue: 1, urgent: [] };

function serveStats(stats: Partial<DashboardStats>) {
  server.use(http.get('*/api/dashboard/stats', () => HttpResponse.json<DashboardStats>({ ...numbers, ...stats })));
}

describe('the numbers', () => {
  it('shows the admin the four tiles, with links to all the tickets of a status', async () => {
    serveStats({ team: { unassigned: 4, workload: [] } });
    renderPage('/', { user: makeUser({ role: 'admin' }) });

    const open = await screen.findByRole('link', { name: 'Voir les tickets ouverts' });
    const page = screen.getByRole('main');
    expect(page).toHaveTextContent('Ouverts3');
    expect(page).toHaveTextContent('En cours2');
    expect(page).toHaveTextContent('En retard1');
    expect(page).toHaveTextContent('Non assignés4');
    expect(open).toHaveAttribute('href', '/tickets?status=open');
    expect(screen.getByRole('link', { name: 'Voir les tickets en cours' })).toHaveAttribute(
      'href',
      '/tickets?status=in_progress',
    );
  });

  it('links the tiles of an agent to their own tickets, and shows nothing about the team', async () => {
    const me = makeUser({ role: 'agent' });
    serveStats({});
    renderPage('/', { user: me });

    const open = await screen.findByRole('link', { name: 'Voir les tickets ouverts' });
    expect(open).toHaveAttribute('href', `/tickets?status=open&assignedTo=${me.id}`);
    expect(screen.getByRole('link', { name: 'Voir les tickets en cours' })).toHaveAttribute(
      'href',
      `/tickets?status=in_progress&assignedTo=${me.id}`,
    );
    expect(screen.queryByText('Non assignés')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Charge par agent' })).not.toBeInTheDocument();
  });

  it('shows the admin the workload of each agent, with a link to their tickets', async () => {
    serveStats({
      team: {
        unassigned: 0,
        workload: [
          { id: 'youssef', name: 'Youssef', active: 5, overdue: 2 },
          { id: 'sara', name: 'Sara', active: 0, overdue: 0 },
        ],
      },
    });
    renderPage('/', { user: makeUser({ role: 'admin' }) });

    expect(await screen.findByRole('row', { name: 'Youssef 5 2' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: 'Sara 0 0' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Youssef' })).toHaveAttribute('href', '/tickets?assignedTo=youssef');
  });
});

describe('the urgent tickets', () => {
  const HOUR = 3_600_000;
  const hoursFromNow = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

  const late = makeTicket({
    title: 'Imprimante en panne',
    priority: 'high',
    slaStatus: 'overdue',
    dueAt: hoursFromNow(-28.5),
    assignedTo: { id: 'youssef', name: 'Youssef' },
  });
  const unassigned = makeTicket({ title: 'Accès refusé', dueAt: hoursFromNow(32.5) });

  const rowOf = (title: string) =>
    screen.getAllByRole('listitem').find((item) => within(item).queryByRole('link', { name: title }));

  it('shows the admin the agent, the priority and the deadline of each ticket', async () => {
    serveStats({ urgent: [late, unassigned], team: { unassigned: 1, workload: [] } });
    renderPage('/', { user: makeUser({ role: 'admin' }) });

    const link = await screen.findByRole('link', { name: 'Imprimante en panne' });
    expect(link).toHaveAttribute('href', `/tickets/${late.id}`);
    expect(rowOf('Imprimante en panne')).toHaveTextContent(/Youssef.*Haute.*En retard de 1 j 4 h/);
    expect(rowOf('Imprimante en panne')).toHaveAttribute('title', `Échéance : ${formatDateTime(late.dueAt)}`);
    expect(rowOf('Accès refusé')).toHaveTextContent(/Non assigné.*Moyenne.*Dans 1 j 8 h/);
    expect(rowOf('Accès refusé')).toHaveTextContent(formatDateTime(unassigned.dueAt));
    expect(rowOf('Accès refusé')).not.toHaveTextContent('En retard');
  });

  it('leaves the agent out of the rows of an agent', async () => {
    serveStats({ urgent: [late] });
    renderPage('/', { user: makeUser({ role: 'agent' }) });

    expect(await screen.findByRole('link', { name: 'Imprimante en panne' })).toBeInTheDocument();
    expect(rowOf('Imprimante en panne')).not.toHaveTextContent('Youssef');
  });

  it('says when there is nothing to do', async () => {
    serveStats({ urgent: [] });
    renderPage('/', { user: makeUser() });

    expect(await screen.findByText('Aucun ticket à traiter.')).toBeInTheDocument();
  });
});

const twoDays: ChartDay[] = [
  { date: '2026-12-27', created: 1, onTime: 0, late: 0 },
  { date: '2026-12-28', created: 3, onTime: 2, late: 1 },
];

/** Serves these days and records the period each request asks for. */
function serveChart(days: ChartDay[]) {
  const asked: (string | null)[] = [];
  server.use(
    http.get('*/api/dashboard/chart', ({ request }) => {
      asked.push(new URL(request.url).searchParams.get('days'));
      return HttpResponse.json<{ data: ChartDay[] }>({ data: days });
    }),
  );
  return asked;
}

describe('the period of the chart', () => {
  it.each([
    ['/', '7'],
    ['/?days=30', '30'],
    ['/?days=12', '7'],
  ])('shows %s over %s days', async (path, days) => {
    const asked = serveChart(twoDays);
    renderPage(path, { user: makeUser() });

    expect(await screen.findByText('Voir les chiffres')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `${days} jours`, pressed: true })).toBeInTheDocument();
    expect(asked).toStrictEqual([days]);
  });

  it('follows the buttons, and goes back to 7 days with the menu link', async () => {
    const user = userEvent.setup();
    const asked = serveChart(twoDays);
    renderPage('/', { user: makeUser() });

    await user.click(await screen.findByRole('button', { name: '30 jours' }));
    expect(screen.getByRole('button', { name: '30 jours', pressed: true })).toBeInTheDocument();
    await waitFor(() => expect(asked).toStrictEqual(['7', '30']));

    await user.click(screen.getByRole('link', { name: 'Tableau de bord' }));
    expect(screen.getByRole('button', { name: '7 jours', pressed: true })).toBeInTheDocument();
  });
});

describe('the numbers of the chart', () => {
  it('lists them in a table, the newest day first', async () => {
    const user = userEvent.setup();
    serveChart(twoDays);
    renderPage('/', { user: makeUser() });

    await user.click(await screen.findByText('Voir les chiffres'));

    const [header, first, second] = within(screen.getByRole('table')).getAllByRole('row');
    expect(header).toHaveAccessibleName('Jour Créés Résolus à temps Résolus en retard');
    expect(first).toHaveAccessibleName('28/12 3 2 1');
    expect(second).toHaveAccessibleName('27/12 1 0 0');
  });

  it('shows the numbers of the day under the pointer', async () => {
    const user = userEvent.setup();
    serveChart(twoDays);
    renderPage('/', { user: makeUser() });

    await user.hover(await screen.findByText('lun. 28'));

    expect(screen.getByText('lundi 28 décembre')).toBeInTheDocument();
    expect(screen.getByText('Créés : 3')).toBeInTheDocument();
    expect(screen.getByText('Résolus à temps : 2')).toBeInTheDocument();
    expect(screen.getByText('Résolus en retard : 1')).toBeInTheDocument();
  });

  it('says when nothing happened in the period', async () => {
    serveChart([
      { date: '2026-12-27', created: 0, onTime: 0, late: 0 },
      { date: '2026-12-28', created: 0, onTime: 0, late: 0 },
    ]);
    renderPage('/', { user: makeUser() });

    expect(await screen.findByText('Aucun ticket créé ou résolu sur cette période.')).toBeInTheDocument();
    expect(screen.queryByText('Voir les chiffres')).not.toBeInTheDocument();
  });

  it('keeps the rest of the page when the chart fails, and loads it with Réessayer', async () => {
    const user = userEvent.setup();
    serveStats({ open: 3 });
    serveChart(twoDays);
    server.use(
      http.get(
        '*/api/dashboard/chart',
        () =>
          HttpResponse.json<ApiErrorBody>(
            { error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur.' } },
            { status: 500 },
          ),
        { once: true },
      ),
    );
    renderPage('/', { user: makeUser() });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Erreur interne du serveur.');
    expect(screen.getByRole('main')).toHaveTextContent('Ouverts3');

    await user.click(within(alert).getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByText('Voir les chiffres')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('the home page after a ticket change', () => {
  /** Opens the ticket from the home page, whose numbers are then in the cache. */
  async function openFromHome(ticket: Ticket, me: User) {
    const user = userEvent.setup();
    serveStats({ open: 1, urgent: [ticket] });
    serveChart(twoDays);
    server.use(
      http.get(`*/api/tickets/${ticket.id}`, () => HttpResponse.json<Ticket>(ticket)),
      http.get(`*/api/tickets/${ticket.id}/comments`, () => HttpResponse.json<{ data: Comment[] }>({ data: [] })),
    );
    renderPage('/', { user: me });
    expect(await screen.findByText('Voir les chiffres')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: ticket.title }));
    return user;
  }

  function serveNewNumbers() {
    serveStats({ open: 0, urgent: [] });
    serveChart([]);
  }

  async function expectNewNumbers(user: UserEvent) {
    await user.click(screen.getByRole('link', { name: 'Tableau de bord' }));
    expect(await screen.findByText('Aucun ticket à traiter.')).toBeInTheDocument();
    expect(await screen.findByText('Aucun ticket créé ou résolu sur cette période.')).toBeInTheDocument();
  }

  it('shows the new numbers once a ticket is resolved', async () => {
    const me = makeUser({ role: 'agent' });
    const ticket = makeTicket({ status: 'in_progress', assignedTo: { id: me.id, name: me.name } });
    const user = await openFromHome(ticket, me);
    server.use(
      http.patch(`*/api/tickets/${ticket.id}/status`, () => {
        serveNewNumbers();
        return HttpResponse.json<Ticket>({ ...ticket, status: 'resolved', slaStatus: 'met' });
      }),
    );

    await user.click(await screen.findByRole('button', { name: 'Marquer résolu' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Marquer résolu' })).not.toBeInTheDocument());

    await expectNewNumbers(user);
  });

  it('shows the new numbers once a ticket is deleted', async () => {
    const ticket = makeTicket({ status: 'open' });
    const user = await openFromHome(ticket, makeUser({ role: 'admin' }));
    server.use(
      http.delete(`*/api/tickets/${ticket.id}`, () => {
        serveNewNumbers();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(await screen.findByRole('button', { name: 'Supprimer le ticket' }));
    await user.click(screen.getByRole('button', { name: 'Oui, supprimer le ticket' }));
    expect(await screen.findByText('Ticket supprimé.')).toBeInTheDocument();

    await expectNewNumbers(user);
  });
});
