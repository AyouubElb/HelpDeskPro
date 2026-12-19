import { execSync } from 'node:child_process';
import { E2E_DATABASE, testDatabaseUrl } from './db.js';

// Must be set before the app loads: env.ts reads process.env once.
process.env.DATABASE_URL = testDatabaseUrl(E2E_DATABASE);
process.env.PORT = '3100';
process.env.CLIENT_URL = 'http://localhost:5174';

execSync('npx prisma migrate deploy', { stdio: 'inherit' });
execSync('npx prisma db seed', { stdio: 'inherit' });

await import('../server.js');
