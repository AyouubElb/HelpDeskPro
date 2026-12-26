import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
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
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { company: { name: { contains: search, mode: 'insensitive' } } },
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

async function findOrCreateCompany(tx: Prisma.TransactionClient, name: string) {
  // Not an upsert: Prisma runs it as a read then an insert, which fails when two requests race.
  await tx.company.createMany({ data: { name }, skipDuplicates: true });
  const company = await tx.company.findUniqueOrThrow({ where: { name }, select: { id: true } });
  return company.id;
}

export async function createCustomer({ company, ...input }: CustomerInput) {
  const customer = await refuseTakenEmail(
    prisma.$transaction(async (tx) =>
      tx.customer.create({
        data: { ...input, companyId: company && (await findOrCreateCompany(tx, company)) },
        select: customerSelect,
      }),
    ),
  );
  return toCustomerDto(customer);
}

export function listCompanies({ search }: ListCompaniesQuery) {
  return prisma.company.findMany({
    where: { name: { contains: search, mode: 'insensitive' } },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
    take: 10,
  });
}
