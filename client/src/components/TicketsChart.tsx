import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { getErrorMessage } from '../lib/api/client';
import { formatDayMonth, formatLongDay, formatWeekday } from '../lib/format';
import { useCurrentUser } from '../lib/hooks/useAuth';
import { useDashboardChart } from '../lib/hooks/useStaff';
import type { ChartDay, ChartPeriod } from '../types';

const PERIODS: ChartPeriod[] = [7, 30];

const LEGEND = [
  { key: 'created', label: 'Créés', color: 'bg-main' },
  { key: 'onTime', label: 'Résolus à temps', color: 'bg-green' },
  { key: 'late', label: 'Résolus en retard', color: 'bg-red' },
] as const;

function Tooltip({ day, position }: { day: ChartDay; position: number }) {
  return (
    <div
      className="pointer-events-none absolute bottom-full z-10 mb-1 rounded border-[1.5px] border-ink bg-card px-2.5 py-1.5 whitespace-nowrap text-ink shadow-ink"
      style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}
    >
      <b className="block first-letter:uppercase">{formatLongDay(day.date)}</b>
      {LEGEND.map(({ key, label, color }) => (
        <span key={key} className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-[2px] ${color}`} />
          {`${label}\u202f: ${day[key]}`}
        </span>
      ))}
    </div>
  );
}

function Bars({ days }: { days: ChartDay[] }) {
  const [pointed, setPointed] = useState<string | null>(null);
  const pointedIndex = days.findIndex((day) => day.date === pointed);
  const highest = Math.max(4, ...days.map((day) => Math.max(day.created, day.onTime + day.late)));
  const top = Math.ceil(highest / 2) * 2;
  const percent = (value: number) => `${(value / top) * 100}%`;
  const radius = days.length > 7 ? 'rounded-t-[2px]' : 'rounded-t-[4px]';

  const dateLabel = (day: ChartDay, index: number) => {
    if (days.length <= 7) return formatWeekday(day.date);
    return (days.length - 1 - index) % 7 === 0 ? formatDayMonth(day.date) : null;
  };

  return (
    <div
      aria-hidden="true"
      className="relative mt-2 mr-2 mb-10 ml-6 h-48 text-xs text-pencil tabular-nums sm:mb-6"
      onPointerLeave={(event) => event.pointerType === 'mouse' && setPointed(null)}
    >
      {[0, top / 2, top].map((value) => (
        <div
          key={value}
          className={`absolute inset-x-0 border-t ${value === 0 ? 'border-field' : 'border-line'}`}
          style={{ bottom: percent(value) }}
        >
          <span className="absolute right-full -translate-y-1/2 pr-2">{value}</span>
        </div>
      ))}
      <div className="absolute inset-0 flex">
        {days.map((day, index) => (
          <div
            key={day.date}
            className={`relative flex min-w-0 flex-1 items-end justify-center gap-0.5 ${day.date === pointed ? 'bg-tint' : ''}`}
            onPointerEnter={() => setPointed(day.date)}
          >
            <div className={`w-[min(24px,40%)] bg-main ${radius}`} style={{ height: percent(day.created) }} />
            <div className="flex h-full w-[min(24px,40%)] flex-col justify-end">
              <div className={`bg-red ${radius}`} style={{ height: percent(day.late) }} />
              <div
                className={`bg-green ${day.late > 0 && day.onTime > 0 ? 'border-t-2 border-card' : radius}`}
                style={{ height: percent(day.onTime) }}
              />
            </div>
            <span className="absolute inset-x-0 top-full flex justify-center pt-1.5 text-center">
              {dateLabel(day, index)}
            </span>
          </div>
        ))}
      </div>
      {days[pointedIndex] && <Tooltip day={days[pointedIndex]} position={(pointedIndex / (days.length - 1)) * 100} />}
    </div>
  );
}

function Numbers({ days }: { days: ChartDay[] }) {
  return (
    <details className="min-w-0">
      <summary className="cursor-pointer font-semibold">Voir les chiffres</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th className="pl-0">Jour</th>
              {LEGEND.map(({ key, label }) => (
                <th key={key} className="text-right whitespace-normal last:pr-0">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map((day) => (
              <tr key={day.date}>
                <td className="pl-0">{formatDayMonth(day.date)}</td>
                {LEGEND.map(({ key }) => (
                  <td key={key} className="text-right last:pr-0">
                    {day[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default function TicketsChart() {
  const me = useCurrentUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const period: ChartPeriod = searchParams.get('days') === '30' ? 30 : 7;
  const chart = useDashboardChart(period);
  const isEmpty = chart.data?.every((day) => day.created + day.onTime + day.late === 0);

  return (
    <section className="card panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid gap-2.5">
          <h2 className="cap">Tickets créés et résolus</h2>
          <p className="hint">{me.role === 'admin' ? 'Tous les tickets, par jour.' : 'Vos tickets, par jour.'}</p>
        </div>
        <div role="group" aria-label="Période" className="flex gap-1">
          {PERIODS.map((days) => (
            <button
              key={days}
              type="button"
              className="pg"
              aria-pressed={days === period}
              onClick={() => setSearchParams(days === 7 ? {} : { days: String(days) })}
            >
              {days} jours
            </button>
          ))}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {LEGEND.map(({ key, label, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[2px] ${color}`} />
            {label}
          </li>
        ))}
      </ul>
      {chart.isPending && <div className="skel h-48" aria-label="Chargement" aria-busy="true" />}
      {chart.isError && !chart.data && (
        <div role="alert" className="grid justify-items-start gap-2">
          <p className="text-pencil">{getErrorMessage(chart.error)}</p>
          <button type="button" className="btn" onClick={() => chart.refetch()}>
            Réessayer
          </button>
        </div>
      )}
      {isEmpty && <p className="text-pencil">Aucun ticket créé ou résolu sur cette période.</p>}
      {chart.data && !isEmpty && (
        <>
          <Bars days={chart.data} />
          <Numbers days={chart.data} />
        </>
      )}
    </section>
  );
}
