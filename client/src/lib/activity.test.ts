import { describe, expect, it } from 'vitest';
import { makeActivity } from '../test/fixtures';
import type { ActivityChange, TicketStatus } from '../types';
import { activitySentence, changeTexts } from './activity';

const sara = { id: 'user-1', name: 'Sara' };
const youssef = { id: 'user-2', name: 'Youssef' };

describe('activitySentence', () => {
  it('describes a creation', () => {
    expect(activitySentence(makeActivity({ type: 'created', changes: [] }))).toBe('a créé le ticket');
  });

  it('describes an edit', () => {
    const entry = makeActivity({ type: 'updated', changes: [{ field: 'title', from: 'Avant', to: 'Après' }] });

    expect(activitySentence(entry)).toBe('a modifié le ticket');
  });

  it.each<[TicketStatus, TicketStatus, string]>([
    ['open', 'in_progress', 'a passé le ticket en cours'],
    ['resolved', 'in_progress', 'a rouvert le ticket'],
    ['in_progress', 'resolved', 'a marqué le ticket résolu'],
    ['resolved', 'closed', 'a fermé le ticket'],
  ])('describes a status change from %s to %s', (from, to, expected) => {
    const entry = makeActivity({ type: 'status_changed', changes: [{ field: 'status', from, to }] });

    expect(activitySentence(entry)).toBe(expected);
  });

  it('describes an assignment to an agent', () => {
    const entry = makeActivity({ type: 'assigned', changes: [{ field: 'assignedTo', from: sara, to: youssef }] });

    expect(activitySentence(entry)).toBe('a assigné le ticket');
  });

  it('describes the removal of the agent, even when the status changed with it', () => {
    const entry = makeActivity({
      type: 'assigned',
      changes: [
        { field: 'assignedTo', from: sara, to: null },
        { field: 'status', from: 'in_progress', to: 'open' },
      ],
    });

    expect(activitySentence(entry)).toBe('a retiré l’agent');
  });
});

describe('changeTexts', () => {
  // Local ISO strings (no Z) so the expected text holds in any time zone.
  it.each<[ActivityChange, [string, string]]>([
    [{ field: 'title', from: 'Avant', to: 'Après' }, ['Avant', 'Après']],
    [{ field: 'category', from: 'software', to: 'network' }, ['Logiciel', 'Réseau']],
    [{ field: 'priority', from: 'low', to: 'high' }, ['Basse', 'Haute']],
    [{ field: 'status', from: 'open', to: 'in_progress' }, ['Ouvert', 'En cours']],
    [
      { field: 'dueAt', from: '2026-12-02T09:00:00', to: '2026-12-01T13:30:00' },
      ['02/12/2026 09:00', '01/12/2026 13:30'],
    ],
    [{ field: 'requester', from: sara, to: youssef }, ['Sara', 'Youssef']],
    [{ field: 'assignedTo', from: null, to: sara }, ['Non assigné', 'Sara']],
    [{ field: 'assignedTo', from: sara, to: null }, ['Sara', 'Non assigné']],
  ])('shows the old and new values of %o', (change, expected) => {
    expect(changeTexts(change)).toStrictEqual(expected);
  });
});
