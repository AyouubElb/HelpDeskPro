import { Prisma } from '../../generated/prisma/client.js';
import { AppError, conflict, notFound } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { containsText } from '../../lib/search.js';
import type { CustomerInput, ListCompaniesQuery, ListCustomersQuery } from './customers.schemas.js';

const customerSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  company: { select: { id: true, name: true } },
  createdAt: true,
  updatedAt: true,
  _count: { select: { tickets: true } },
} satisfies Prisma.CustomerSelect;

type CustomerRow = Prisma.CustomerGetPayload<{ select: typeof customerSelect }>;

const toCustomerDto = ({ _count, ...customer }: CustomerRow) => ({ ...customer, ticketCount: _count.tickets });

export async function listCustomers({ search, page, pageSize }: ListCustomersQuery) {
  const where: Prisma.CustomerWhereInput = {
    ...(search && {
      OR: [
        { name: containsText(search) },
        { email: containsText(search) },
        { phone: containsText(search) },
        { company: { name: containsText(search) } },
      ],
    }),
  };

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      select: customerSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    data: customers.map(toCustomerDto),
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}

export async function getCustomer(id: string) {
  const customer = await prisma.customer.findUnique({ where: { id }, select: customerSelect });
  if (!customer) throw notFound('Client introuvable.');
  return toCustomerDto(customer);
}

async function refuseTakenEmail<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const message = 'Un client utilise déjà cet email.';
      throw new AppError(409, 'CUSTOMER_EMAIL_TAKEN', message, [{ field: 'email', message }]);
    }
    throw error;
  }
}

// One customer write at a time: two at once can each miss the other's change and leave an empty company.
function customerTransaction<T>(write: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`LOCK TABLE companies IN SHARE ROW EXCLUSIVE MODE`;
    return write(tx);
  });
}

async function findOrCreateCompany(tx: Prisma.TransactionClient, name: string) {
  // Not an upsert: Prisma runs it as a read then an insert, which fails when two requests race.
  await tx.company.createMany({ data: { name }, skipDuplicates: true });
  const company = await tx.company.findUniqueOrThrow({ where: { name }, select: { id: true } });
  return company.id;
}

export async function createCustomer({ company, ...input }: CustomerInput) {
  const customer = await refuseTakenEmail(
    customerTransaction(async (tx) =>
      tx.customer.create({
        data: { ...input, companyId: company && (await findOrCreateCompany(tx, company)) },
        select: customerSelect,
      }),
    ),
  );
  return toCustomerDto(customer);
}

async function deleteCompanyIfEmpty(tx: Prisma.TransactionClient, id: string | null) {
  if (id) await tx.company.deleteMany({ where: { id, customers: { none: {} } } });
}

export async function updateCustomer(id: string, { company, ...input }: CustomerInput) {
  const customer = await refuseTakenEmail(
    customerTransaction(async (tx) => {
      const previous = await tx.customer.findUnique({ where: { id }, select: { companyId: true } });
      if (!previous) throw notFound('Client introuvable.');

      const companyId = company && (await findOrCreateCompany(tx, company));
      const updated = await tx.customer.update({
        where: { id },
        data: { ...input, companyId },
        select: customerSelect,
      });
      if (previous.companyId !== companyId) await deleteCompanyIfEmpty(tx, previous.companyId);
      return updated;
    }),
  );
  return toCustomerDto(customer);
}

async function deleteCustomerRow(tx: Prisma.TransactionClient, id: string) {
  try {
    return await tx.customer.delete({ where: { id }, select: { companyId: true } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') throw notFound('Client introuvable.');
      if (error.code === 'P2003') {
        throw conflict('CUSTOMER_HAS_TICKETS', 'Ce client a des tickets, il ne peut pas être supprimé.');
      }
    }
    throw error;
  }
}

export async function deleteCustomer(id: string) {
  await customerTransaction(async (tx) => {
    const { companyId } = await deleteCustomerRow(tx, id);
    await deleteCompanyIfEmpty(tx, companyId);
  });
}

export function listCompanies({ search }: ListCompaniesQuery) {
  return prisma.company.findMany({
    where: { ...(search && { name: containsText(search) }) },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
    take: 10,
  });
}
