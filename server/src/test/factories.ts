import type { Role, TicketPriority, TicketStatus, User } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../modules/auth/password.js';
import { computeDueAt } from '../modules/tickets/sla.js';

export const TEST_PASSWORD = 'Test1234!';

/** Same values as prisma/seed.ts. */
export const SLA_HOURS: Record<TicketPriority, number> = { high: 4, medium: 24, low: 72 };

// bcrypt at cost 12 takes ~250 ms: hash once per file, not once per user.
let passwordHash: Promise<string> | undefined;
let sequence = 0;

export async function createUser({ role = 'agent', name }: { role?: Role; name?: string } = {}) {
  sequence += 1;
  return prisma.user.create({
    data: {
      name: name ?? `${role} ${sequence}`,
      email: `${role}.${sequence}@test.local`,
      passwordHash: await (passwordHash ??= hashPassword(TEST_PASSWORD)),
      role,
    },
  });
}

interface TicketOverrides {
  status?: TicketStatus;
  priority?: TicketPriority;
  createdBy?: User;
  assignedTo?: User | null;
  createdAt?: Date;
  dueAt?: Date;
  resolvedAt?: Date | null;
}

/** Fills the columns the CHECK constraints tie together: a finished ticket gets a resolvedAt. */
export async function createTicket({
  status = 'open',
  priority = 'medium',
  createdBy,
  assignedTo = null,
  createdAt = new Date(),
  dueAt = computeDueAt(createdAt, SLA_HOURS[priority]),
  resolvedAt = status === 'resolved' || status === 'closed' ? new Date() : null,
}: TicketOverrides = {}) {
  const creator = createdBy ?? (await createUser({ role: 'admin' }));
  return prisma.ticket.create({
    data: {
      title: `Ticket ${sequence}`,
      description: 'Created by a test.',
      status,
      priority,
      createdById: creator.id,
      assignedToId: assignedTo?.id ?? null,
      createdAt,
      dueAt,
      resolvedAt,
    },
  });
}
