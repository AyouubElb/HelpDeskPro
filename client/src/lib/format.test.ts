import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDate, formatDateAt, formatDateTime, formatDuration, formatToday, plural } from './format';

// Local ISO strings (no Z) so the expected text holds in any time zone.
const iso = '2026-10-13T16:30:00';

describe('formatDate', () => {
  it('shows the day, month and year in French order', () => {
    expect(formatDate(iso)).toBe('13/10/2026');
  });
});

describe('formatDateTime', () => {
  it('adds the time after the date', () => {
    expect(formatDateTime(iso)).toBe('13/10/2026 16:30');
  });
});

describe('formatDateAt', () => {
  it('joins the date and the time with "à"', () => {
    expect(formatDateAt(iso)).toBe('13/10/2026 à 16:30');
  });
});

describe('formatDuration', () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const now = Date.parse(iso);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['48 h', '2 j', 48 * HOUR],
    ['28 h', '1 j 4 h', 28 * HOUR],
    ['11 h 50', '11 h', 11 * HOUR + 50 * MINUTE],
    ['59 min', '59 min', 59 * MINUTE],
    ['10 s', '1 min', 10_000],
  ])('writes %s as "%s", before and after the date', (_, expected, duration) => {
    expect(formatDuration(new Date(now + duration).toISOString())).toBe(expected);
    expect(formatDuration(new Date(now - duration).toISOString())).toBe(expected);
  });
});

describe('formatToday', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('spells out today with a capital first letter', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(iso));

    expect(formatToday()).toBe('Mardi 13 octobre 2026');
  });
});

describe('plural', () => {
  it.each([
    [0, '0 ticket'],
    [1, '1 ticket'],
    [2, '2 tickets'],
  ])('writes %i with the right form', (count, expected) => {
    expect(plural(count, 'ticket')).toBe(expected);
  });
});
