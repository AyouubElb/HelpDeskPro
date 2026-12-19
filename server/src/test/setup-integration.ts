import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../lib/prisma.js';
import { truncate } from './db.js';

beforeEach(() => truncate(prisma));

afterAll(() => prisma.$disconnect());
