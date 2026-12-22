import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../lib/prisma.js';
import { createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('guardedWrite under a concurrent change', () => {
  it('returns 409 when the write misses but the ticket still passes the rules', async () => {
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });
    const client = await loginAs(agent);
    vi.spyOn(prisma.ticket, 'updateMany').mockResolvedValueOnce({ count: 0 });

    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'TICKET_MODIFIED' } });
  });

  it('refuses the agent when the admin reassigns the ticket between the check and the write', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });
    const client = await loginAs(agent);
    const realUpdateMany = prisma.ticket.updateMany.bind(prisma.ticket);
    // The cast only drops the PrismaPromise type tag; the real updateMany still runs.
    vi.spyOn(prisma.ticket, 'updateMany').mockImplementationOnce((async (args) => {
      await prisma.ticket.update({ where: { id: ticket.id }, data: { assignedToId: other.id } });
      return realUpdateMany(args);
    }) as typeof prisma.ticket.updateMany);

    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ error: { code: 'FORBIDDEN' } });
    const stored = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    expect(stored).toMatchObject({ assignedToId: other.id, status: 'in_progress' });
  });
});
