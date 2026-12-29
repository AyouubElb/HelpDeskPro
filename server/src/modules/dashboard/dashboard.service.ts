import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import type { AuthUser } from '../auth/auth.tokens.js';
import { getSlaStatus } from '../tickets/sla.js';
import { ACTIVE_STATUSES } from '../tickets/transitions.js';
import { countPerDay, DAY_MS } from './chart.js';

const URGENT_LIMIT = 5;

/** The admin follows every ticket, an agent only their own. */
const visibleTickets = (user: AuthUser): Prisma.TicketWhereInput =>
  user.role === 'admin' ? {} : { assignedToId: user.id };

async function getTeam(now: Date) {
  const active = { status: { in: ACTIVE_STATUSES } };

  const [unassigned, agents] = await Promise.all([
    prisma.ticket.count({ where: { ...active, assignedToId: null } }),
    prisma.user.findMany({
      where: { role: 'agent' },
      select: { id: true, name: true, assignedTickets: { where: active, select: { dueAt: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);

  const workload = agents
    .map(({ assignedTickets, ...agent }) => ({
      ...agent,
      active: assignedTickets.length,
      overdue: assignedTickets.filter((ticket) => ticket.dueAt < now).length,
    }))
    .sort((a, b) => b.active - a.active || b.overdue - a.overdue);

  return { unassigned, workload };
}

export async function getStats(user: AuthUser) {
  const now = new Date();
  const scope = visibleTickets(user);
  const active = { ...scope, status: { in: ACTIVE_STATUSES } };

  const [open, inProgress, overdue, urgent, team] = await Promise.all([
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
    user.role === 'admin' ? getTeam(now) : undefined,
  ]);

  return {
    open,
    inProgress,
    overdue,
    urgent: urgent.map(({ resolvedAt, ...ticket }) => ({
      ...ticket,
      slaStatus: getSlaStatus({ ...ticket, resolvedAt }, now),
    })),
    team,
  };
}

export async function getChart(user: AuthUser, days: number) {
  const now = new Date();
  const since = new Date(now.getTime() - (days + 1) * DAY_MS);

  const tickets = await prisma.ticket.findMany({
    where: { ...visibleTickets(user), OR: [{ createdAt: { gte: since } }, { resolvedAt: { gte: since } }] },
    select: { createdAt: true, dueAt: true, resolvedAt: true },
  });

  return { data: countPerDay(tickets, days, now) };
}
