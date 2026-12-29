import { describe, expect, it } from 'vitest';
import { countPerDay, DAY_MS } from './chart.js';

const now = new Date('2026-12-28T12:00:00Z');
const dueAt = new Date('2026-12-27T12:00:00Z');

const created = (date: string) => ({ createdAt: new Date(date), dueAt, resolvedAt: null });
const resolved = (date: string) => ({ createdAt: new Date('2026-01-01'), dueAt, resolvedAt: new Date(date) });

describe('countPerDay', () => {
  it('lists every day of the period, oldest first and today last, empty days included', () => {
    expect(countPerDay([], 3, now)).toStrictEqual([
      { date: '2026-12-26', created: 0, onTime: 0, late: 0 },
      { date: '2026-12-27', created: 0, onTime: 0, late: 0 },
      { date: '2026-12-28', created: 0, onTime: 0, late: 0 },
    ]);
  });

  it('counts a ticket on the day it was created and again on the day it was resolved', () => {
    const ticket = { ...resolved('2026-12-28T09:00:00Z'), createdAt: new Date('2026-12-26T09:00:00Z') };

    expect(countPerDay([ticket], 3, now)).toStrictEqual([
      { date: '2026-12-26', created: 1, onTime: 0, late: 0 },
      { date: '2026-12-27', created: 0, onTime: 0, late: 0 },
      { date: '2026-12-28', created: 0, onTime: 0, late: 1 },
    ]);
  });

  it('separates the tickets resolved by their deadline from the late ones', () => {
    const tickets = [
      resolved('2026-12-27T11:59:59Z'),
      resolved('2026-12-27T12:00:00Z'),
      resolved('2026-12-27T12:00:01Z'),
    ];

    expect(countPerDay(tickets, 2, now)[0]).toStrictEqual({ date: '2026-12-27', created: 0, onTime: 2, late: 1 });
  });

  it.each([
    ['UTC+1', '2026-07-05T23:30:00Z', '2026-07-06'],
    ['UTC', '2026-12-27T23:30:00Z', '2026-12-27'],
  ])('starts a day at midnight in Morocco while it is at %s', (_offset, date, day) => {
    const nextDay = new Date(Date.parse(date) + DAY_MS);

    const chart = countPerDay([created(date), resolved(date)], 7, nextDay);

    const counted = chart.filter((entry) => entry.created + entry.onTime + entry.late > 0);
    expect(counted).toMatchObject([{ date: day, created: 1 }]);
  });

  it('ends on the current day in Morocco, even when it is still the day before in UTC', () => {
    const chart = countPerDay([], 7, new Date('2026-07-05T23:30:00Z'));

    expect(chart.at(-1)?.date).toBe('2026-07-06');
  });

  it('keeps 30 different days across the change of time of 20 September 2026', () => {
    const dates = countPerDay([], 30, new Date('2026-10-05T12:00:00Z')).map((day) => day.date);

    expect(new Set(dates).size).toBe(30);
    expect([dates[0], dates.at(-1)]).toStrictEqual(['2026-09-06', '2026-10-05']);
  });

  it('ignores what happened before the first day', () => {
    const chart = countPerDay([created('2026-12-21T23:59:59Z'), resolved('2026-12-21T23:59:59Z')], 7, now);

    expect(chart.every((day) => day.created + day.onTime + day.late === 0)).toBe(true);
  });
});
