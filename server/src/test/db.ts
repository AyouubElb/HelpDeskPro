import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import type { PrismaClient } from '../generated/prisma/client.js';

export const TEST_DATABASE = 'helpdeskpro_test';
export const E2E_DATABASE = 'helpdeskpro_e2e';

/** The last line of defense against wiping the dev database. */
export function assertTestDatabase(name: string) {
  if (!name.endsWith('_test') && !name.endsWith('_e2e')) {
    throw new Error(`Refusing to use the database "${name}" for tests: its name must end in _test or _e2e.`);
  }
}

/** The dev DATABASE_URL with only the database name replaced, so any local credentials work. */
export function testDatabaseUrl(name: string): string {
  assertTestDatabase(name);
  const devUrl =
    process.env.DATABASE_URL ?? (existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')).DATABASE_URL : undefined);
  if (!devUrl) throw new Error('DATABASE_URL is not set (environment or server/.env).');

  const url = new URL(devUrl);
  url.pathname = `/${name}`;
  return url.toString();
}

export async function truncate(prisma: PrismaClient) {
  const [{ name }] = await prisma.$queryRaw<[{ name: string }]>`SELECT current_database() AS name`;
  assertTestDatabase(name);
  await prisma.$executeRaw`TRUNCATE ticket_activities, ticket_comments, tickets, customers, companies, users RESTART IDENTITY CASCADE`;
}
