import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import type { AuthUser } from '../auth/auth.tokens.js';
import { getSlaStatus } from '../tickets/sla.js';
import { ACTIVE_STATUSES } from '../tickets/transitions.js';

const URGENT_LIMIT = 5;

/** The admin follows every ticket, an agent only their own. */
const visibleTickets = (user: AuthUser): Prisma.TicketWhereInput =>
  user.role === 'admin' ? {} : { assignedToId: user.id };

export async function getStats(user: AuthUser) {
  const now = new Date();
  const scope = visibleTickets(user);
  const active = { ...scope, status: { in: ACTIVE_STATUSES } };

  const [open, inProgress, overdue, urgent] = await Promise.all([
    prisma.ticket.count({ where: { ...scope, status: 'open' } }),
    prisma.ticket.count({ where: { ...scope, status: 'in_progress' } }),
    prisma.ticket.count({ where: { ...active, dueAt: { lt: now } } }),
    prisma.ticket.findMany({
      where: active,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        dueAt: true,
        resolvedAt: true,
        assignedTo: { select: { id: true, name: true } },
      },
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }],
      take: URGENT_LIMIT,
    }),
  ]);

  return {
    open,
    inProgress,
    overdue,
    urgent: urgent.map(({ resolvedAt, ...ticket }) => ({
      ...ticket,
      slaStatus: getSlaStatus({ ...ticket, resolvedAt }, now),
    })),
  };
}
