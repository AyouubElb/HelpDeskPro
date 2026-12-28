import { FIELD_LABELS, activitySentence, changeTexts } from '../lib/activity';
import { ROLE_LABELS, formatDateTime } from '../lib/format';
import { useTicketActivity } from '../lib/hooks/useTickets';
import type { ActivityChange } from '../types';

function ChangeLine({ change }: { change: ActivityChange }) {
  const [before, after] = changeTexts(change);

  if (change.field === 'description') {
    return (
      <details className="text-pencil">
        <summary className="cursor-pointer">
          Description modifiée · <span className="underline">Voir</span>
        </summary>
        <dl className="grid gap-1 pt-1.5">
          <dt className="text-xs">Avant</dt>
          <dd className="whitespace-pre-line text-ink">{before}</dd>
          <dt className="text-xs">Après</dt>
          <dd className="whitespace-pre-line text-ink">{after}</dd>
        </dl>
      </details>
    );
  }
  return (
    <p className="text-pencil">
      {FIELD_LABELS[change.field]} : {before} → {after}
    </p>
  );
}

export default function ActivityPanel({ ticketId }: { ticketId: string }) {
  const activity = useTicketActivity(ticketId, {});

  if (activity.isPending) return <p className="text-pencil">Chargement de l’activité…</p>;
  if (activity.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2.5">
        <span className="text-pencil">L’activité n’a pas pu s’afficher.</span>
        <button type="button" className="btn" onClick={() => activity.refetch()}>
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <ol className="grid">
      {activity.data.data.map((entry) => (
        <li key={entry.id} className="grid gap-1 border-b border-line py-3 first:pt-0">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-[13px]">{entry.author.name}</b>
            <span className="role-tag">{ROLE_LABELS[entry.author.role]}</span>
            <time dateTime={entry.createdAt} className="text-xs text-pencil tabular-nums">
              {formatDateTime(entry.createdAt)}
            </time>
          </div>
          <p className="text-[13.5px]">{activitySentence(entry)}</p>
          {entry.changes.map((change) => (
            <ChangeLine key={change.field} change={change} />
          ))}
        </li>
      ))}
    </ol>
  );
}
