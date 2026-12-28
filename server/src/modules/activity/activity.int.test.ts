import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { describe, expect, it } from 'vitest';
import { app } from '../../app.js';
import type { Prisma, Ticket, TicketStatus, User } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { SLA_HOURS, createCustomer, createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

const HOUR_MS = 60 * 60 * 1000;

const ref = ({ id, name }: { id: string; name: string }) => ({ id, name });

const storedEntries = (ticketId: string) =>
  prisma.ticketActivity.findMany({ where: { ticketId }, select: { type: true, authorId: true, changes: true } });

/** The edit form sends every field, so a test states only the ones it changes. */
const edit = (ticket: Ticket, changes: object = {}) => ({
  title: ticket.title,
  description: ticket.description,
  category: ticket.category,
  priority: ticket.priority,
  requesterId: ticket.requesterId,
  ...changes,
});

function addEntries(ticket: Ticket, author: User, count: number) {
  const changes = [{ field: 'title', from: 'Avant', to: 'Après' }];
  return prisma.ticketActivity.createMany({
    data: Array.from({ length: count }, () => ({
      ticketId: ticket.id,
      authorId: author.id,
      type: 'updated' as const,
      changes,
      createdAt: ticket.createdAt,
    })),
  });
}

describe('the entry written with each ticket change', () => {
  it('records the creation at the creation date of the ticket', async () => {
    const [agent, customer] = await Promise.all([createUser({ role: 'agent' }), createCustomer()]);

    const res = await (await loginAs(agent)).post('/api/tickets').send({
      title: 'Écran noir',
      description: 'Le poste ne démarre plus.',
      category: 'hardware',
      requesterId: customer.id,
    });

    expect(res.status).toBe(201);
    const { id, createdAt } = res.body as { id: string; createdAt: string };
    const entries = await prisma.ticketActivity.findMany({ where: { ticketId: id } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      type: 'created',
      authorId: agent.id,
      changes: [],
      createdAt: new Date(createdAt),
    });
  });

  it('records a status change with the old and new status', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'open', assignedTo: agent });

    await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'in_progress' });

    expect(await storedEntries(ticket.id)).toStrictEqual([
      {
        type: 'status_changed',
        authorId: agent.id,
        changes: [{ field: 'status', from: 'open', to: 'in_progress' }],
      },
    ]);
  });

  it('records a new agent with the names of both agents', async () => {
    const [admin, sara, youssef] = await Promise.all([
      createUser({ role: 'admin' }),
      createUser({ name: 'Sara' }),
      createUser({ name: 'Youssef' }),
    ]);
    const ticket = await createTicket({ assignedTo: sara });

    await (await loginAs(admin)).patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: youssef.id });

    expect(await storedEntries(ticket.id)).toStrictEqual([
      {
        type: 'assigned',
        authorId: admin.id,
        changes: [{ field: 'assignedTo', from: ref(sara), to: ref(youssef) }],
      },
    ]);
  });

  it('puts the return to open in the same entry when the agent of a ticket in progress is removed', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });

    await (await loginAs(admin)).patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: null });

    expect(await storedEntries(ticket.id)).toStrictEqual([
      {
        type: 'assigned',
        authorId: admin.id,
        changes: [
          { field: 'assignedTo', from: ref(agent), to: null },
          { field: 'status', from: 'in_progress', to: 'open' },
        ],
      },
    ]);
  });

  it('lists every field of one edit in a single entry, with the new deadline', async () => {
    const [admin, before, after] = await Promise.all([
      createUser({ role: 'admin' }),
      createCustomer({ name: 'Karim' }),
      createCustomer({ name: 'Omar' }),
    ]);
    const ticket = await createTicket({ category: 'software', priority: 'medium', requester: before });

    await (await loginAs(admin)).put(`/api/tickets/${ticket.id}`).send({
      title: 'Titre corrigé',
      description: 'Description corrigée.',
      category: 'network',
      priority: 'high',
      requesterId: after.id,
    });

    const dueAt = new Date(ticket.createdAt.getTime() + SLA_HOURS.high * HOUR_MS);
    expect(await storedEntries(ticket.id)).toStrictEqual([
      {
        type: 'updated',
        authorId: admin.id,
        changes: [
          { field: 'title', from: ticket.title, to: 'Titre corrigé' },
          { field: 'description', from: ticket.description, to: 'Description corrigée.' },
          { field: 'requester', from: ref(before), to: ref(after) },
          { field: 'category', from: 'software', to: 'network' },
          { field: 'priority', from: 'medium', to: 'high' },
          { field: 'dueAt', from: ticket.dueAt.toISOString(), to: dueAt.toISOString() },
        ],
      },
    ]);
  });

  it('leaves the deadline out when the priority of a resolved ticket changes', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'resolved', priority: 'medium', assignedTo: agent });

    await (await loginAs(admin)).put(`/api/tickets/${ticket.id}`).send(edit(ticket, { priority: 'high' }));

    const [entry] = await storedEntries(ticket.id);
    expect(entry?.changes).toStrictEqual([{ field: 'priority', from: 'medium', to: 'high' }]);
  });

  it('keeps the name of the old requester after they are renamed and deleted', async () => {
    const [admin, karim, omar] = await Promise.all([
      createUser({ role: 'admin' }),
      createCustomer({ name: 'Karim' }),
      createCustomer({ name: 'Omar' }),
    ]);
    const ticket = await createTicket({ requester: karim });
    const client = await loginAs(admin);
    await client.put(`/api/tickets/${ticket.id}`).send(edit(ticket, { requesterId: omar.id }));

    await client.put(`/api/customers/${karim.id}`).send({ name: 'Karim Tazi', email: karim.email });
    const deletion = await client.delete(`/api/customers/${karim.id}`);

    expect(deletion.status).toBe(204);
    const res = await client.get(`/api/tickets/${ticket.id}/activity`);
    expect(res.body).toMatchObject({ data: [{ changes: [{ field: 'requester', from: ref(karim), to: ref(omar) }] }] });
  });

  it('writes nothing for a comment', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket();

    const res = await (await loginAs(agent)).post(`/api/tickets/${ticket.id}/comments`).send({ message: 'Vu.' });

    expect(res.status).toBe(201);
    expect(await storedEntries(ticket.id)).toStrictEqual([]);
  });

  it('disappears with its ticket', async () => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket();
    await addEntries(ticket, admin, 2);

    const res = await (await loginAs(admin)).delete(`/api/tickets/${ticket.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.ticketActivity.count()).toBe(0);
  });
});

describe('a request that changes nothing', () => {
  it('accepts an edit with the current values, without an entry or a new updatedAt', async () => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket();

    const res = await (await loginAs(admin)).put(`/api/tickets/${ticket.id}`).send(edit(ticket));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: ticket.id, updatedAt: ticket.updatedAt.toISOString() });
    expect(await storedEntries(ticket.id)).toStrictEqual([]);
  });

  it.each([
    ['the current agent', true],
    ['nobody when there is no agent', false],
  ])('accepts an assignment to %s, without an entry or a new updatedAt', async (_case, assigned) => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ assignedTo: assigned ? agent : null });

    const res = await (
      await loginAs(admin)
    )
      .patch(`/api/tickets/${ticket.id}/assign`)
      .send({ assignedTo: ticket.assignedToId });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: ticket.id, updatedAt: ticket.updatedAt.toISOString() });
    expect(await storedEntries(ticket.id)).toStrictEqual([]);
  });

  it('still refuses an agent who may not edit the ticket', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket();

    const res = await (await loginAs(agent)).put(`/api/tickets/${ticket.id}`).send(edit(ticket));

    expect(res.status).toBe(403);
  });

  it('still refuses the current agent on a resolved ticket', async () => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'resolved', assignedTo: agent });

    const res = await (await loginAs(admin)).patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: agent.id });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_FINISHED' } });
  });
});

describe('a refused change', () => {
  it.each<[number, string, TicketStatus, (client: TestAgent, ticket: Ticket) => request.Test]>([
    [
      400,
      'an unknown requester',
      'open',
      (client, ticket) => client.put(`/api/tickets/${ticket.id}`).send(edit(ticket, { requesterId: randomUUID() })),
    ],
    [
      404,
      'an unknown agent',
      'open',
      (client, ticket) => client.patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: randomUUID() }),
    ],
    [
      409,
      'an edit of a closed ticket',
      'closed',
      (client, ticket) => client.put(`/api/tickets/${ticket.id}`).send(edit(ticket, { title: 'Titre corrigé' })),
    ],
  ])('writes no entry after a %i for %s', async (status, _case, ticketStatus, send) => {
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: ticketStatus, assignedTo: agent });

    const res = await send(await loginAs(admin), ticket);

    expect(res.status).toBe(status);
    expect(await storedEntries(ticket.id)).toStrictEqual([]);
  });

  it('writes no entry after a 403 for a ticket assigned to someone else', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ assignedTo: other });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'in_progress' });

    expect(res.status).toBe(403);
    expect(await storedEntries(ticket.id)).toStrictEqual([]);
  });
});

describe('GET /api/tickets/:id/activity', () => {
  it('shows any agent the entries newest first, with their author', async () => {
    const [agent, admin] = await Promise.all([
      createUser({ role: 'agent' }),
      createUser({ role: 'admin', name: 'Nadia' }),
    ]);
    const ticket = await createTicket();
    const changes = [{ field: 'title', from: 'Avant', to: 'Après' }];
    const entry = { ticketId: ticket.id, authorId: admin.id };
    const newest = await prisma.ticketActivity.create({
      data: { ...entry, type: 'updated', changes, createdAt: new Date('2026-12-02T09:00:00Z') },
    });
    const oldest = await prisma.ticketActivity.create({
      data: { ...entry, type: 'created', changes: [], createdAt: new Date('2026-12-01T09:00:00Z') },
    });

    const res = await (await loginAs(agent)).get(`/api/tickets/${ticket.id}/activity`);

    const author = { id: admin.id, name: 'Nadia', role: 'admin' };
    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({
      data: [
        { id: newest.id, type: 'updated', changes, createdAt: '2026-12-02T09:00:00.000Z', author },
        { id: oldest.id, type: 'created', changes: [], createdAt: '2026-12-01T09:00:00.000Z', author },
      ],
      meta: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
    });
  });

  it('sorts entries of the same date by id, so that each one shows once across the pages', async () => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket();
    await addEntries(ticket, admin, 12);
    const client = await loginAs(admin);

    const [first, second] = await Promise.all([
      client.get(`/api/tickets/${ticket.id}/activity`),
      client.get(`/api/tickets/${ticket.id}/activity?page=2`),
    ]);

    const ids = [first, second].map((res) => (res.body as { data: { id: string }[] }).data.map(({ id }) => id));
    expect(ids.map((page) => page.length)).toStrictEqual([10, 2]);
    const newestFirst = await prisma.ticketActivity.findMany({ orderBy: { id: 'desc' }, select: { id: true } });
    expect(ids.flat()).toStrictEqual(newestFirst.map(({ id }) => id));
    expect(second.body).toMatchObject({ meta: { page: 2, pageSize: 10, total: 12, totalPages: 2 } });
  });

  it('answers an empty page past the end', async () => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket();
    await addEntries(ticket, admin, 1);

    const res = await (await loginAs(admin)).get(`/api/tickets/${ticket.id}/activity?page=5`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: [], meta: { page: 5, total: 1, totalPages: 1 } });
  });

  it.each(['page=0', 'pageSize=0', 'pageSize=101'])('refuses %s', async (query) => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket();

    const res = await (await loginAs(agent)).get(`/api/tickets/${ticket.id}/activity?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('answers 404 for an unknown ticket', async () => {
    const agent = await createUser({ role: 'agent' });

    const res = await (await loginAs(agent)).get(`/api/tickets/${randomUUID()}/activity`);

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('refuses a request without a session', async () => {
    const ticket = await createTicket();

    const res = await request(app).get(`/api/tickets/${ticket.id}/activity`);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it.each(['post', 'put', 'patch', 'delete'] as const)('has no %s route, even for the admin', async (method) => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket();
    await addEntries(ticket, admin, 1);
    const [entry] = await prisma.ticketActivity.findMany();
    const client = await loginAs(admin);

    const collection = await client[method](`/api/tickets/${ticket.id}/activity`);
    const item = await client[method](`/api/tickets/${ticket.id}/activity/${entry?.id}`);

    expect([collection.status, item.status]).toStrictEqual([404, 404]);
    expect(await prisma.ticketActivity.count()).toBe(1);
  });
});

describe('the database rules on ticket_activities', () => {
  it.each<[string, Pick<Prisma.TicketActivityUncheckedCreateInput, 'type' | 'changes'>]>([
    ['a creation with changes', { type: 'created', changes: [{ field: 'title', from: 'a', to: 'b' }] }],
    ['another entry without changes', { type: 'updated', changes: [] }],
    ['changes that are not a list', { type: 'updated', changes: { field: 'title' } }],
  ])('refuse %s', async (_case, entry) => {
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket();

    const insert = prisma.ticketActivity.create({ data: { ...entry, ticketId: ticket.id, authorId: admin.id } });

    await expect(insert).rejects.toThrow('ticket_activities_changes_chk');
  });

  it('refuse to delete the author of an entry', async () => {
    const author = await createUser({ role: 'agent' });
    await addEntries(await createTicket(), author, 1);

    await expect(prisma.user.delete({ where: { id: author.id } })).rejects.toMatchObject({ code: 'P2003' });
  });
});
