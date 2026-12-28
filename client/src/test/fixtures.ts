import type { Activity, Customer, Ticket, User } from '../types';

let sequence = 0;

export function makeUser(overrides: Partial<User> = {}): User {
  sequence += 1;
  return {
    id: `user-${sequence}`,
    name: `Agent ${sequence}`,
    email: `agent.${sequence}@test.local`,
    role: 'agent',
    ...overrides,
  };
}

export function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  sequence += 1;
  return {
    id: `customer-${sequence}`,
    name: `Client ${sequence}`,
    email: `client.${sequence}@test.example`,
    phone: null,
    company: null,
    ticketCount: 0,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    ...overrides,
  };
}

export function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  sequence += 1;
  return {
    id: `ticket-${sequence}`,
    title: `Ticket ${sequence}`,
    description: 'Créé par un test.',
    category: 'other',
    status: 'open',
    priority: 'medium',
    dueAt: '2026-12-02T09:00:00.000Z',
    resolvedAt: null,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
    requester: {
      id: 'customer-1',
      name: 'Client Test',
      email: 'client@test.example',
      phone: null,
      company: null,
    },
    createdBy: { id: 'admin-1', name: 'Admin' },
    assignedTo: null,
    slaStatus: 'on_track',
    ...overrides,
  };
}

export function makeActivity(overrides: Partial<Activity> = {}): Activity {
  sequence += 1;
  return {
    id: `activity-${sequence}`,
    type: 'created',
    changes: [],
    createdAt: '2026-12-01T09:00:00.000Z',
    author: { id: 'admin-1', name: 'Admin', role: 'admin' },
    ...overrides,
  };
}
