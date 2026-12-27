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
});
