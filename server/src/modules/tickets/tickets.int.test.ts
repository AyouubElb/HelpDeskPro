import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import type { TicketPriority, TicketStatus } from '../../generated/prisma/client.js';
import { SLA_HOURS, createCustomer, createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

const HOUR_MS = 60 * 60 * 1000;

describe('PATCH /api/tickets/:id/status', () => {
  it.each<[TicketStatus, TicketStatus]>([
    ['open', 'in_progress'],
    ['open', 'resolved'],
    ['in_progress', 'resolved'],
    ['resolved', 'in_progress'],
    ['resolved', 'closed'],
  ])('lets the assigned agent move a ticket from %s to %s', async (from, to) => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: from, assignedTo: agent });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: to });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: to });
  });

  it('sets resolvedAt when the ticket is resolved', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    const { resolvedAt } = res.body as { resolvedAt: string | null };
    expect(resolvedAt).not.toBeNull();
  });

  it('clears resolvedAt when the ticket is reopened', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'resolved', assignedTo: agent });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'in_progress' });

    expect(res.body).toMatchObject({ resolvedAt: null });
  });

  it('refuses a transition that is not in the table', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'closed' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_STATUS_TRANSITION' } });
  });

  it('refuses any change on a closed ticket', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'closed', assignedTo: agent });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'in_progress' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_CLOSED' } });
  });

  it('refuses the admin a status change on an unassigned ticket', async () => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket({ status: 'open', assignedTo: null });

    const res = await (await loginAs(admin)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'in_progress' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_NOT_ASSIGNED' } });
  });
});

describe('POST /api/tickets', () => {
  it.each(Object.entries(SLA_HOURS) as [TicketPriority, number][])(
    'sets the deadline of a %s priority ticket %i hours after its creation',
    async (priority, hours) => {
      const [agent, customer] = await Promise.all([createUser({ role: 'agent' }), createCustomer()]);

      const res = await (await loginAs(agent)).post('/api/tickets').send({
        title: 'Imprimante en panne',
        description: 'Le client ne peut plus imprimer ses factures.',
        priority,
        requesterId: customer.id,
      });

      expect(res.status).toBe(201);
      const { dueAt, createdAt } = res.body as { dueAt: string; createdAt: string };
      expect(Date.parse(dueAt) - Date.parse(createdAt)).toBe(hours * HOUR_MS);
      expect(res.body).toMatchObject({ slaStatus: 'on_track' });
    },
  );
});

describe('slaStatus on ticket responses', () => {
  it('is computed on the list and on the detail', async () => {
    const agent = await createUser({ role: 'agent' });
    const createdAt = new Date(Date.now() - 30 * HOUR_MS);
    const ticket = await createTicket({ status: 'in_progress', priority: 'high', assignedTo: agent, createdAt });
    const client = await loginAs(agent);

    const list = await client.get('/api/tickets');
    const detail = await client.get(`/api/tickets/${ticket.id}`);

    expect(list.body).toMatchObject({ data: [{ slaStatus: 'overdue' }] });
    expect(detail.body).toMatchObject({ slaStatus: 'overdue' });
  });
});

describe('ticket permissions', () => {
  const edit = { title: 'Titre corrigé', description: 'Description corrigée par le test.', priority: 'medium' };

  it('refuses a request without a session', async () => {
    const res = await request(app).get('/api/tickets');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('refuses an agent the deletion of a ticket', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'open', createdBy: agent });

    const res = await (await loginAs(agent)).delete(`/api/tickets/${ticket.id}`);

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('refuses an agent the assignment of a ticket', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'open' });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: agent.id });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('refuses an agent a status change on a ticket assigned to someone else', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', assignedTo: other });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('refuses an agent the edit of a ticket they neither created nor are assigned', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', assignedTo: other });

    const res = await (
      await loginAs(agent)
    )
      .put(`/api/tickets/${ticket.id}`)
      .send({ ...edit, requesterId: ticket.requesterId });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('lets the admin delete an open ticket', async () => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket({ status: 'open' });

    const res = await (await loginAs(admin)).delete(`/api/tickets/${ticket.id}`);

    expect(res.status).toBe(204);
  });

  it('lets the admin assign a ticket to an agent', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'open' });

    const res = await (await loginAs(admin)).patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: agent.id });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ assignedTo: { id: agent.id } });
  });

  it('lets the admin edit any ticket', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', createdBy: agent, assignedTo: agent });

    const res = await (
      await loginAs(admin)
    )
      .put(`/api/tickets/${ticket.id}`)
      .send({ ...edit, requesterId: ticket.requesterId });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Titre corrigé' });
  });
});
