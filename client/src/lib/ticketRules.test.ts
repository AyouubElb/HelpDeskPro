import { describe, expect, it } from 'vitest';
import { makeCustomer, makeTicket, makeUser } from '../test/fixtures';
import type { TicketStatus } from '../types';
import { canDelete, canDeleteCustomer, canEdit, nextStatuses, statusBlockedReason } from './ticketRules';

const admin = makeUser({ role: 'admin', name: 'Admin' });
const agent = makeUser({ role: 'agent' });
const otherAgent = makeUser({ role: 'agent' });
const ref = (user: { id: string; name: string }) => ({ id: user.id, name: user.name });

describe('nextStatuses', () => {
  it.each<[TicketStatus, TicketStatus[]]>([
    ['open', ['in_progress', 'resolved']],
    ['in_progress', ['resolved']],
    ['resolved', ['in_progress', 'closed']],
    ['closed', []],
  ])('offers the API transitions from %s', (status, expected) => {
    expect(nextStatuses(makeTicket({ status }))).toStrictEqual(expected);
  });
});

describe('canEdit', () => {
  it('lets the admin edit any ticket that is not closed', () => {
    expect(canEdit(admin, makeTicket({ status: 'resolved', assignedTo: ref(agent) }))).toBe(true);
  });

  it('lets an agent edit a ticket they created', () => {
    expect(canEdit(agent, makeTicket({ createdBy: ref(agent) }))).toBe(true);
  });

  it('lets an agent edit a ticket assigned to them', () => {
    expect(canEdit(agent, makeTicket({ status: 'in_progress', assignedTo: ref(agent) }))).toBe(true);
  });

  it('refuses an agent a ticket they neither created nor are assigned', () => {
    expect(canEdit(agent, makeTicket({ status: 'in_progress', assignedTo: ref(otherAgent) }))).toBe(false);
  });

  it('refuses everyone a closed ticket', () => {
    const closed = makeTicket({ status: 'closed', createdBy: ref(agent), assignedTo: ref(agent) });

    expect(canEdit(admin, closed)).toBe(false);
    expect(canEdit(agent, closed)).toBe(false);
  });
});

describe('canDelete', () => {
  it('lets the admin delete an open ticket', () => {
    expect(canDelete(admin, makeTicket({ status: 'open' }))).toBe(true);
  });

  it.each<TicketStatus>(['in_progress', 'resolved', 'closed'])('refuses the admin a %s ticket', (status) => {
    expect(canDelete(admin, makeTicket({ status, assignedTo: ref(agent) }))).toBe(false);
  });

  it('refuses an agent, even on their own open ticket', () => {
    expect(canDelete(agent, makeTicket({ status: 'open', createdBy: ref(agent) }))).toBe(false);
  });
});

describe('canDeleteCustomer', () => {
  it('lets the admin delete a customer without tickets', () => {
    expect(canDeleteCustomer(admin, makeCustomer({ ticketCount: 0 }))).toBe(true);
  });

  it('refuses the admin a customer who has tickets', () => {
    expect(canDeleteCustomer(admin, makeCustomer({ ticketCount: 1 }))).toBe(false);
  });

  it('refuses an agent, even for a customer without tickets', () => {
    expect(canDeleteCustomer(agent, makeCustomer({ ticketCount: 0 }))).toBe(false);
  });
});

describe('statusBlockedReason', () => {
  it('asks the admin to assign an unassigned ticket', () => {
    expect(statusBlockedReason(admin, makeTicket({ assignedTo: null }))).toBe(
      'Assignez un agent pour changer le statut.',
    );
  });

  it('tells an agent that an admin must assign the ticket first', () => {
    expect(statusBlockedReason(agent, makeTicket({ assignedTo: null }))).toBe(
      'Un admin doit d’abord assigner ce ticket à un agent.',
    );
  });

  it('tells an agent that only the assignee can change the status', () => {
    expect(statusBlockedReason(agent, makeTicket({ status: 'in_progress', assignedTo: ref(otherAgent) }))).toBe(
      'Seul l’agent assigné peut changer le statut.',
    );
  });

  it('lets the assigned agent change the status', () => {
    expect(statusBlockedReason(agent, makeTicket({ status: 'in_progress', assignedTo: ref(agent) }))).toBeNull();
  });

  it('lets the admin change the status of an assigned ticket', () => {
    expect(statusBlockedReason(admin, makeTicket({ status: 'in_progress', assignedTo: ref(agent) }))).toBeNull();
  });
});
