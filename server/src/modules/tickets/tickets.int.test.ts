import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import type { TicketPriority, TicketStatus } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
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
        category: 'hardware',
        priority,
        requesterId: customer.id,
      });

      expect(res.status).toBe(201);
      const { dueAt, createdAt } = res.body as { dueAt: string; createdAt: string };
      expect(Date.parse(dueAt) - Date.parse(createdAt)).toBe(hours * HOUR_MS);
      expect(res.body).toMatchObject({ slaStatus: 'on_track' });
    },
  );

  const ticket = {
    title: 'Imprimante en panne',
    description: 'Le client ne peut plus imprimer ses factures.',
    category: 'hardware',
  };

  it('returns the requester with their company', async () => {
    const customer = await createCustomer({ name: 'Karim', phone: '0612345678', company: 'Atlas' });
    const client = await loginAs(await createUser());

    const res = await client.post('/api/tickets').send({ ...ticket, requesterId: customer.id });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      requester: {
        id: customer.id,
        name: 'Karim',
        email: customer.email,
        phone: '0612345678',
        company: { name: 'Atlas' },
      },
    });
  });

  it('refuses a ticket without a requester', async () => {
    const client = await loginAs(await createUser());

    const res = await client.post('/api/tickets').send(ticket);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ field: 'requesterId' }] } });
  });

  it('refuses a requester who does not exist', async () => {
    const client = await loginAs(await createUser());

    const res = await client.post('/api/tickets').send({ ...ticket, requesterId: randomUUID() });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_REQUESTER' } });
  });
});

describe('changing the requester with PUT /api/tickets/:id', () => {
  const edit = {
    title: 'Titre corrigé',
    description: 'Description corrigée par le test.',
    category: 'other',
    priority: 'medium',
  };

  it('lets the agent who created the ticket pick another requester', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ createdBy: agent });
    const karim = await createCustomer({ name: 'Karim' });

    const res = await (await loginAs(agent)).put(`/api/tickets/${ticket.id}`).send({ ...edit, requesterId: karim.id });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ requester: { id: karim.id, name: 'Karim' } });
  });

  it('refuses a requester who does not exist and keeps the current one', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ createdBy: agent });

    const res = await (
      await loginAs(agent)
    )
      .put(`/api/tickets/${ticket.id}`)
      .send({ ...edit, requesterId: randomUUID() });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_REQUESTER' } });
    const stored = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(stored).toMatchObject({ requesterId: ticket.requesterId, title: ticket.title });
  });

  it('refuses the change on a closed ticket', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'closed', assignedTo: agent });
    const karim = await createCustomer();

    const res = await (await loginAs(admin)).put(`/api/tickets/${ticket.id}`).send({ ...edit, requesterId: karim.id });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_CLOSED' } });
  });
});

describe('finding tickets by requester with GET /api/tickets', () => {
  const ids = (body: unknown) => (body as { data: { id: string }[] }).data.map((ticket) => ticket.id);

  it.each([
    ['name', 'KARIM'],
    ['company', 'logistique'],
  ])('searches the requester %s', async (_field, search) => {
    const ticket = await createTicket({
      requester: await createCustomer({ name: 'Karim', company: 'Atlas Logistique' }),
    });
    await createTicket({ requester: await createCustomer({ name: 'Omar', company: 'Riad' }) });
    const client = await loginAs(await createUser());

    const res = await client.get('/api/tickets').query({ search });

    expect(ids(res.body)).toEqual([ticket.id]);
  });

  it.each(['%', '_', '\\'])('searches %s as plain text', async (character) => {
    const ticket = await createTicket({ requester: await createCustomer({ name: `Remise 10${character}` }) });
    await createTicket();
    const client = await loginAs(await createUser());

    const res = await client.get('/api/tickets').query({ search: character });

    expect(ids(res.body)).toEqual([ticket.id]);
  });

  it('returns only the tickets of the requester asked for', async () => {
    const karim = await createCustomer();
    const ticket = await createTicket({ requester: karim });
    await createTicket();
    const client = await loginAs(await createUser());

    const res = await client.get('/api/tickets').query({ requester: karim.id });

    expect(ids(res.body)).toEqual([ticket.id]);
    expect(res.body).toMatchObject({ meta: { total: 1 } });
  });
});

describe('the category of a ticket', () => {
  const input = {
    title: 'Imprimante en panne',
    description: 'Le client ne peut plus imprimer ses factures.',
    priority: 'medium',
  };

  it('is returned when the ticket is created', async () => {
    const customer = await createCustomer();
    const client = await loginAs(await createUser());

    const res = await client.post('/api/tickets').send({ ...input, category: 'hardware', requesterId: customer.id });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ category: 'hardware' });
  });

  it.each([
    ['missing', undefined],
    ['unknown', 'printer'],
  ])('is refused when it is %s, on creation and on edit', async (_case, category) => {
    const ticket = await createTicket();
    const client = await loginAs(await createUser({ role: 'admin' }));
    const body = { ...input, category, requesterId: ticket.requesterId };

    const created = await client.post('/api/tickets').send(body);
    const edited = await client.put(`/api/tickets/${ticket.id}`).send(body);

    for (const res of [created, edited]) {
      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        error: { code: 'VALIDATION_ERROR', details: [{ field: 'category', message: 'Choisissez une catégorie.' }] },
      });
    }
  });

  it('filters the list together with the priority', async () => {
    const ticket = await createTicket({ category: 'network', priority: 'high' });
    await createTicket({ category: 'network', priority: 'low' });
    await createTicket({ category: 'hardware', priority: 'high' });
    const client = await loginAs(await createUser());

    const res = await client.get('/api/tickets').query({ category: 'network', priority: 'high' });

    expect(res.body).toMatchObject({ data: [{ id: ticket.id }], meta: { total: 1 } });
  });

  it('is refused as a filter when it is unknown', async () => {
    const client = await loginAs(await createUser());

    const res = await client.get('/api/tickets').query({ category: 'printer' });

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR', details: [{ field: 'category' }] } });
  });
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
  const edit = {
    title: 'Titre corrigé',
    description: 'Description corrigée par le test.',
    category: 'other',
    priority: 'medium',
  };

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
