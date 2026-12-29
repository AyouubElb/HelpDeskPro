export const DAY_MS = 24 * 60 * 60 * 1000;

export interface ChartDay {
  date: string;
  created: number;
  onTime: number;
  late: number;
}

const moroccoDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Casablanca' });

export function countPerDay(
  tickets: { createdAt: Date; dueAt: Date; resolvedAt: Date | null }[],
  days: number,
  now: Date,
): ChartDay[] {
  const today = Date.parse(moroccoDay.format(now));
  const chart = Array.from({ length: days }, (_, index) => ({
    date: new Date(today - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10),
    created: 0,
    onTime: 0,
    late: 0,
  }));
  const byDate = new Map(chart.map((day) => [day.date, day]));

  for (const { createdAt, dueAt, resolvedAt } of tickets) {
    const createdDay = byDate.get(moroccoDay.format(createdAt));
    if (createdDay) createdDay.created += 1;

    if (!resolvedAt) continue;
    const resolvedDay = byDate.get(moroccoDay.format(resolvedAt));
    if (resolvedDay) resolvedDay[resolvedAt > dueAt ? 'late' : 'onTime'] += 1;
  }

  return chart;
}
