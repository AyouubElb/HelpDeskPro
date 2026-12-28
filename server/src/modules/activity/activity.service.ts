import type {
  ActivityType,
  Prisma,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from '../../generated/prisma/client.js';
import { notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import type { ListActivityQuery } from './activity.schemas.js';

type Change<Field extends string, Value> = { field: Field; from: Value; to: Value };
type NamedRef = { id: string; name: string };

export type ActivityChange =
  | Change<'title' | 'description', string>
  | Change<'category', TicketCategory>
  | Change<'priority', TicketPriority>
  | Change<'status', TicketStatus>
  | Change<'dueAt', string>
  | Change<'assignedTo', NamedRef | null>
  | Change<'requester', NamedRef>;

type NewActivity = {
  ticketId: string;
  authorId: string;
  type: Exclude<ActivityType, 'created'>;
  changes: ActivityChange[];
};

/** Takes the transaction client, so the entry is saved with the ticket change or not at all. */
export async function logActivity(tx: Prisma.TransactionClient, activity: NewActivity) {
  await tx.ticketActivity.create({ data: activity });
}

const activitySelect = {
  id: true,
  type: true,
  changes: true,
  createdAt: true,
  author: { select: { id: true, name: true, role: true } },
} satisfies Prisma.TicketActivitySelect;

export async function listActivity(ticketId: string, { page, pageSize }: ListActivityQuery) {
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { id: true } });
  if (!ticket) throw notFound('Ticket introuvable.');

  const [data, total] = await Promise.all([
    prisma.ticketActivity.findMany({
      where: { ticketId },
      select: activitySelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.ticketActivity.count({ where: { ticketId } }),
  ]);
  return { data, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
}
