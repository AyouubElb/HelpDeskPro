import type { Customer, Role, TicketCategory, TicketPriority, TicketStatus, User } from '../generated/prisma/client.js';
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

interface CustomerOverrides {
  name?: string;
  email?: string | null;
  phone?: string | null;
  company?: string;
}

/** A company is given by name and created when missing, as the API does. */
export async function createCustomer({ name, email, phone = null, company }: CustomerOverrides = {}) {
  sequence += 1;
  return prisma.customer.create({
    data: {
      name: name ?? `Customer ${sequence}`,
      email: email === undefined ? `customer.${sequence}@test.example` : email,
      phone,
      company:
        company === undefined
          ? undefined
          : { connectOrCreate: { where: { name: company }, create: { name: company } } },
    },
  });
}

interface TicketOverrides {
  status?: TicketStatus;
  category?: TicketCategory;
  priority?: TicketPriority;
  createdBy?: User;
  assignedTo?: User | null;
  createdAt?: Date;
  dueAt?: Date;
  resolvedAt?: Date | null;
  requester?: Customer;
}

/** Fills the columns the CHECK constraints tie together: a finished ticket gets a resolvedAt. */
export async function createTicket({
  status = 'open',
  category = 'other',
  priority = 'medium',
  createdBy,
  assignedTo = null,
  createdAt = new Date(),
  dueAt = computeDueAt(createdAt, SLA_HOURS[priority]),
  resolvedAt = status === 'resolved' || status === 'closed' ? new Date() : null,
  requester,
}: TicketOverrides = {}) {
  const creator = createdBy ?? (await createUser({ role: 'admin' }));
  const customer = requester ?? (await createCustomer());
  return prisma.ticket.create({
    data: {
      title: `Ticket ${sequence}`,
      description: 'Created by a test.',
      status,
      category,
      priority,
      createdById: creator.id,
      requesterId: customer.id,
      assignedToId: assignedTo?.id ?? null,
      createdAt,
      dueAt,
      resolvedAt,
    },
  });
}
