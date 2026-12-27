import { activitySentence } from '../lib/activity';
import { ROLE_LABELS, STATUS_LABELS, formatDateTime } from '../lib/format';
import { useTicketActivity } from '../lib/hooks/useTickets';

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
          {entry.changes.map(
            (change) =>
              change.field === 'status' && (
                <p key={change.field} className="text-pencil">
                  Statut : {STATUS_LABELS[change.from]} → {STATUS_LABELS[change.to]}
                </p>
              ),
          )}
        </li>
      ))}
    </ol>
  );
}
