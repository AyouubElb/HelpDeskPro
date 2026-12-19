import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';
import { TEST_DATABASE, testDatabaseUrl } from './db.js';

export default async function setup(project: TestProject) {
  // test.env only reaches the workers; the app modules imported below read process.env at load time.
  Object.assign(process.env, project.config.env);
  const url = testDatabaseUrl(TEST_DATABASE);

  // Creates the database when missing and applies the hand written SQL; never `db push` or `migrate reset`.
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'ignore' });

  const { prisma } = await import('../lib/prisma.js');
  const { SLA_HOURS } = await import('./factories.js');
  try {
    for (const [priority, resolutionHours] of Object.entries(SLA_HOURS)) {
      await prisma.slaPolicy.upsert({
        where: { priority: priority as keyof typeof SLA_HOURS },
        create: { priority: priority as keyof typeof SLA_HOURS, resolutionHours },
        update: { resolutionHours },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}
