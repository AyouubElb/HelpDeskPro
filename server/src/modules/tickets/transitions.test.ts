import { describe, expect, it } from 'vitest';
import type { TicketStatus } from '../../generated/prisma/client.js';
import { ALLOWED_FROM } from './transitions.js';

const STATUSES: TicketStatus[] = ['open', 'in_progress', 'resolved', 'closed'];

// Every pair not listed here must be refused.
const ALLOWED = new Set([
  'open → in_progress',
  'open → resolved',
  'in_progress → resolved',
  'resolved → in_progress',
  'resolved → closed',
]);

const pairs = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to, ALLOWED.has(`${from} → ${to}`)] as const));

describe('ALLOWED_FROM', () => {
  it.each(pairs)('%s → %s allowed: %s', (from, to, allowed) => {
    expect(ALLOWED_FROM[to].includes(from)).toBe(allowed);
  });
});
