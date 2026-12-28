import { isDeepStrictEqual } from 'node:util';
import { Prisma, type TicketPriority, type TicketStatus } from '../../generated/prisma/client.js';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { containsText } from '../../lib/search.js';
import { logActivity, type ActivityChange } from '../activity/activity.service.js';
import type { AuthUser } from '../auth/auth.tokens.js';
import { computeDueAt, getSlaStatus } from './sla.js';
import type { CreateTicketInput, ListTicketsQuery, UpdateTicketInput } from './tickets.schemas.js';
import { ALLOWED_FROM, FINISHED_STATUSES, STATUS_LABELS, isActive } from './transitions.js';

const ticketSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  status: true,
  priority: true,
  dueAt: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { id: true, name: true } },
  assignedTo: { select: { id: true, name: true } },
  requester: {
    select: { id: true, name: true, email: true, phone: true, company: { select: { id: true, name: true } } },
  },
} satisfies Prisma.TicketSelect;

type TicketRow = Prisma.TicketGetPayload<{ select: typeof ticketSelect }>;

const toTicketDto = (ticket: TicketRow, now = new Date()) => ({ ...ticket, slaStatus: getSlaStatus(ticket, now) });

/** The columns the business rules depend on, and the old values the history keeps. */
const ticketStateSelect = {
  title: true,
  description: true,
  category: true,
  status: true,
  priority: true,
  dueAt: true,
  createdById: true,
  assignedToId: true,
  assignedTo: { select: { id: true, name: true } },
  requester: { select: { id: true, name: true } },
  createdAt: true,
} satisfies Prisma.TicketSelect;

type TicketState = Prisma.TicketGetPayload<{ select: typeof ticketStateSelect }>;

async function findTicketState(tx: Prisma.TransactionClient, id: string): Promise<TicketState> {
  const ticket = await tx.ticket.findUnique({ where: { id }, select: ticketStateSelect });
  if (!ticket) throw notFound('Ticket introuvable.');
  return ticket;
}

/**
 * Check-then-write without a race: `write` runs an updateMany/deleteMany whose WHERE clause
 * repeats the rules enforced by `check`, so it only applies to the state that was checked.
 * If no row matches, the ticket changed in between: the rules run again on fresh data to
 * report the precise reason. `write` returns null when there is nothing to change.
 */
async function guardedWrite(
  id: string,
  check: (ticket: TicketState) => void,
  write: (tx: Prisma.TransactionClient, ticket: TicketState) => Promise<{ count: number } | null>,
) {
  await prisma.$transaction(async (tx) => {
    const ticket = await findTicketState(tx, id);
    check(ticket);
    const result = await write(tx, ticket);
    if (result === null || result.count > 0) return;

    check(await findTicketState(tx, id));
    throw conflict('TICKET_MODIFIED', 'Le ticket a été modifié entre-temps. Rechargez la page et réessayez.');
  });
}

const unknownRequester = () => badRequest('INVALID_REQUESTER', 'Le demandeur choisi n’existe pas.');

async function findRequester(tx: Prisma.TransactionClient, id: string) {
  const requester = await tx.customer.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!requester) throw unknownRequester();
  return requester;
}

/** The foreign key refuses a requester that does not exist, even one deleted a moment ago. */
async function refuseUnknownRequester<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw unknownRequester();
    }
    throw error;
  }
}

async function getResolutionHours(client: Prisma.TransactionClient, priority: TicketPriority) {
  const policy = await client.slaPolicy.findUniqueOrThrow({ where: { priority } });
  return policy.resolutionHours;
}

export async function listTickets(query: ListTicketsQuery) {
  const { status, category, priority, assignedTo, requester, search, page, pageSize } = query;
  const where: Prisma.TicketWhereInput = {
    status,
    category,
    priority,
    assignedToId: assignedTo,
    requesterId: requester,
    ...(search && {
      OR: [
        { title: containsText(search) },
        { description: containsText(search) },
        { requester: { name: containsText(search) } },
        { requester: { company: { name: containsText(search) } } },
      ],
    }),
  };

  const [tickets, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      select: ticketSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.ticket.count({ where }),
  ]);

  const now = new Date();
  return {
    data: tickets.map((ticket) => toTicketDto(ticket, now)),
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getTicket(id: string) {
  const ticket = await prisma.ticket.findUnique({ where: { id }, select: ticketSelect });
  if (!ticket) throw notFound('Ticket introuvable.');
  return toTicketDto(ticket);
}

export async function createTicket(input: CreateTicketInput, user: AuthUser) {
  const createdAt = new Date();
  const ticket = await refuseUnknownRequester(
    prisma.ticket.create({
      data: {
        ...input,
        createdById: user.id,
        createdAt,
        dueAt: computeDueAt(createdAt, await getResolutionHours(prisma, input.priority)),
        activities: { create: { authorId: user.id, type: 'created', changes: [], createdAt } },
      },
      select: ticketSelect,
    }),
  );
  return toTicketDto(ticket);
}

export async function updateTicket(id: string, input: UpdateTicketInput, user: AuthUser) {
  await guardedWrite(
    id,
    (ticket) => {
      const isOwner = ticket.createdById === user.id || ticket.assignedToId === user.id;
      if (user.role !== 'admin' && !isOwner) {
        throw forbidden('Vous ne pouvez modifier que les tickets que vous avez créés ou qui vous sont assignés.');
      }
      if (ticket.status === 'closed') throw conflict('TICKET_CLOSED', 'Un ticket fermé ne peut plus être modifié.');
    },
    async (tx, ticket) => {
      const requester =
        input.requesterId === ticket.requester.id ? ticket.requester : await findRequester(tx, input.requesterId);
      // A new priority moves the deadline only while the ticket is still being worked on.
      const dueAt =
        isActive(ticket.status) && input.priority !== ticket.priority
          ? computeDueAt(ticket.createdAt, await getResolutionHours(tx, input.priority))
          : ticket.dueAt;

      const fields: ActivityChange[] = [
        { field: 'title', from: ticket.title, to: input.title },
        { field: 'description', from: ticket.description, to: input.description },
        { field: 'requester', from: ticket.requester, to: requester },
        { field: 'category', from: ticket.category, to: input.category },
        { field: 'priority', from: ticket.priority, to: input.priority },
        { field: 'dueAt', from: ticket.dueAt.toISOString(), to: dueAt.toISOString() },
      ];
      const changes = fields.filter(({ from, to }) => !isDeepStrictEqual(from, to));
      if (changes.length === 0) return null;

      const result = await refuseUnknownRequester(
        tx.ticket.updateMany({
          where: { id, status: ticket.status, assignedToId: ticket.assignedToId },
          data: { ...input, dueAt },
        }),
      );
      if (result.count > 0) {
        await logActivity(tx, { ticketId: id, authorId: user.id, type: 'updated', changes });
      }
      return result;
    },
  );
  return getTicket(id);
}

function checkStatusChange(ticket: TicketState, target: TicketStatus, user: AuthUser) {
  if (user.role === 'agent' && ticket.assignedToId !== user.id) {
    throw forbidden("Seul l'agent assigné peut changer le statut de ce ticket.");
  }
  if (ticket.status === 'closed') {
    throw conflict('TICKET_CLOSED', 'Un ticket fermé ne peut plus changer de statut.');
  }
  if (!ALLOWED_FROM[target].includes(ticket.status)) {
    throw conflict(
      'INVALID_STATUS_TRANSITION',
      `Transition impossible : ${STATUS_LABELS[ticket.status]} → ${STATUS_LABELS[target]}.`,
    );
  }
  if (ticket.assignedToId === null) {
    throw conflict('TICKET_NOT_ASSIGNED', 'Assignez un agent avant de démarrer ou de résoudre ce ticket.');
  }
}

export async function changeStatus(id: string, target: TicketStatus, user: AuthUser) {
  await guardedWrite(
    id,
    (ticket) => checkStatusChange(ticket, target, user),
    async (tx, ticket) => {
      const result = await tx.ticket.updateMany({
        where: {
          id,
          status: ticket.status,
          assignedToId: user.role === 'agent' ? user.id : { not: null },
        },
        data: {
          status: target,
          ...(target === 'resolved' && { resolvedAt: new Date() }),
          ...(target === 'in_progress' && { resolvedAt: null }),
        },
      });
      if (result.count > 0) {
        await logActivity(tx, {
          ticketId: id,
          authorId: user.id,
          type: 'status_changed',
          changes: [{ field: 'status', from: ticket.status, to: target }],
        });
      }
      return result;
    },
  );
  return getTicket(id);
}

async function checkAssignee(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, role: true } });
  if (!user) throw notFound('Utilisateur introuvable.');
  if (user.role !== 'agent') throw badRequest('INVALID_ASSIGNEE', 'Seul un agent peut être assigné à un ticket.');
  return { id: user.id, name: user.name };
}

export async function assignTicket(id: string, assigneeId: string | null, user: AuthUser) {
  const assignee = assigneeId ? await checkAssignee(assigneeId) : null;

  await guardedWrite(
    id,
    (ticket) => {
      if (FINISHED_STATUSES.includes(ticket.status)) {
        throw conflict('TICKET_FINISHED', "Un ticket résolu ou fermé ne peut pas être réassigné : rouvrez-le d'abord.");
      }
    },
    async (tx, ticket) => {
      if (ticket.assignedTo?.id === assignee?.id) return null;

      // Nobody works on an unassigned ticket anymore, so it goes back to open.
      const status = assignee ? ticket.status : 'open';
      const result = await tx.ticket.updateMany({
        where: { id, status: ticket.status, assignedToId: ticket.assignedToId },
        data: { assignedToId: assigneeId, status },
      });
      if (result.count > 0) {
        await logActivity(tx, {
          ticketId: id,
          authorId: user.id,
          type: 'assigned',
          changes: [
            { field: 'assignedTo', from: ticket.assignedTo, to: assignee },
            ...(status !== ticket.status ? [{ field: 'status' as const, from: ticket.status, to: status }] : []),
          ],
        });
      }
      return result;
    },
  );
  return getTicket(id);
}

export async function deleteTicket(id: string) {
  await guardedWrite(
    id,
    (ticket) => {
      if (ticket.status !== 'open') {
        throw conflict(
          'TICKET_NOT_DELETABLE',
          "Seul un ticket ouvert peut être supprimé : un ticket traité fait partie de l'historique.",
        );
      }
    },
    (tx) => tx.ticket.deleteMany({ where: { id, status: 'open' } }),
  );
}
