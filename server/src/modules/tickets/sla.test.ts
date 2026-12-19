import { describe, expect, it } from 'vitest';
import { computeDueAt, getSlaStatus } from './sla.js';

const HOUR_MS = 60 * 60 * 1000;
const now = new Date('2026-12-01T12:00:00.000Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * HOUR_MS);

describe('computeDueAt', () => {
  it('adds the resolution hours to the creation date', () => {
    expect(computeDueAt(now, 4)).toStrictEqual(hoursFromNow(4));
  });

  it('counts calendar hours across days', () => {
    expect(computeDueAt(now, 72)).toStrictEqual(new Date('2026-12-04T12:00:00.000Z'));
  });
});

describe('getSlaStatus', () => {
  it.each(['open', 'in_progress'] as const)('is on_track for a %s ticket before its deadline', (status) => {
    expect(getSlaStatus({ status, dueAt: hoursFromNow(1), resolvedAt: null }, now)).toBe('on_track');
  });

  it.each(['open', 'in_progress'] as const)('is overdue for a %s ticket past its deadline', (status) => {
    expect(getSlaStatus({ status, dueAt: hoursFromNow(-1), resolvedAt: null }, now)).toBe('overdue');
  });

  it.each(['resolved', 'closed'] as const)('is met for a %s ticket resolved before its deadline', (status) => {
    expect(getSlaStatus({ status, dueAt: hoursFromNow(-1), resolvedAt: hoursFromNow(-2) }, now)).toBe('met');
  });

  it.each(['resolved', 'closed'] as const)('is breached for a %s ticket resolved after its deadline', (status) => {
    expect(getSlaStatus({ status, dueAt: hoursFromNow(-2), resolvedAt: hoursFromNow(-1) }, now)).toBe('breached');
  });

  it('counts a ticket resolved exactly at its deadline as met', () => {
    expect(getSlaStatus({ status: 'resolved', dueAt: now, resolvedAt: now }, now)).toBe('met');
  });
});
