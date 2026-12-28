import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

afterEach(() => {
  vi.restoreAllMocks();
});

function onNextTicketUpdate(fake: (realUpdate: () => Promise<{ count: number }>) => Promise<{ count: number }>) {
  const realTransaction = prisma.$transaction.bind(prisma);
  vi.spyOn(prisma, '$transaction').mockImplementationOnce((run: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
    realTransaction((tx) => {
      const realUpdateMany = tx.ticket.updateMany.bind(tx.ticket);
      vi.spyOn(tx.ticket, 'updateMany').mockImplementationOnce(((args) =>
        fake(() => realUpdateMany(args))) as typeof tx.ticket.updateMany);
      return run(tx);
    }),
  );
}

describe('guardedWrite under a concurrent change', () => {
  it('returns 409 when the write misses but the ticket still passes the rules', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });
    const client = await loginAs(agent);
    onNextTicketUpdate(() => Promise.resolve({ count: 0 }));

    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_MODIFIED' } });
  });

  it('refuses the agent when the admin reassigns the ticket between the check and the write', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });
    const client = await loginAs(agent);
    onNextTicketUpdate(async (realUpdate) => {
      await prisma.ticket.update({ where: { id: ticket.id }, data: { assignedToId: other.id } });
      return realUpdate();
    });

    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
    const stored = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(stored).toMatchObject({ assignedToId: other.id, status: 'in_progress' });
  });

  it('refuses the second of two assignments and records only the first', async () => {
    const [admin, otherAdmin, sara, youssef] = await Promise.all([
      createUser({ role: 'admin' }),
      createUser({ role: 'admin' }),
      createUser({ role: 'agent' }),
      createUser({ role: 'agent' }),
    ]);
    const ticket = await createTicket();
    const [client, otherClient] = await Promise.all([loginAs(admin), loginAs(otherAdmin)]);
    onNextTicketUpdate(async (realUpdate) => {
      await otherClient.patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: sara.id });
      return realUpdate();
    });

    const res = await client.patch(`/api/tickets/${ticket.id}/assign`).send({ assignedTo: youssef.id });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_MODIFIED' } });
    const stored = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id }, include: { activities: true } });
    expect(stored.assignedToId).toBe(sara.id);
    expect(stored.activities).toHaveLength(1);
    expect(stored.activities[0]).toMatchObject({ authorId: otherAdmin.id });
  });

  it('refuses a status change when the old status it would record is no longer true', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'open', assignedTo: agent });
    const client = await loginAs(agent);
    onNextTicketUpdate(async (realUpdate) => {
      await prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'in_progress' } });
      return realUpdate();
    });

    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_MODIFIED' } });
    expect(await prisma.ticketActivity.count()).toBe(0);
  });
});

describe('guardedWrite when the history entry cannot be saved', () => {
  it('answers 500 and undoes the ticket change', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const [admin, agent] = await Promise.all([createUser({ role: 'admin' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'open', assignedTo: agent });
    const client = await loginAs(admin);
    let updated: { count: number } | undefined;
    onNextTicketUpdate(async (realUpdate) => {
      updated = await realUpdate();
      // The entry then names an author who no longer exists.
      await prisma.user.delete({ where: { id: admin.id } });
      return updated;
    });

    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'in_progress' });

    expect(updated).toStrictEqual({ count: 1 });
    expect(res.status).toBe(500);
    expect(await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } })).toStrictEqual(ticket);
    expect(await prisma.ticketActivity.count()).toBe(0);
  });
});
