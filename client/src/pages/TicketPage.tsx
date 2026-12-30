import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import ActivityPanel from '../components/ActivityPanel';
import CommentsPanel from '../components/CommentsPanel';
import ConfirmDelete from '../components/ConfirmDelete';
import { TextAlignLeftIcon } from '../components/Icons';
import { BrokenState, EmptyState, SkeletonRows } from '../components/PageStates';
import Panel from '../components/Panel';
import { LateStamp, StatusStamp } from '../components/TicketBadges';
import { AssignPanel, RequesterPanel, SlaPanel, StatusPanel } from '../components/TicketPanels';
import TicketSheet from '../components/TicketSheet';
import { isNotFound } from '../lib/api/client';
import { CATEGORY_LABELS, formatDateAt } from '../lib/format';
import { useCurrentUser } from '../lib/hooks/useAuth';
import { useListParams } from '../lib/hooks/useListParams';
import { useComments, useDeleteTicket, useTicket } from '../lib/hooks/useTickets';
import { canDelete, canEdit } from '../lib/ticketRules';

export default function TicketPage() {
  const { id = '' } = useParams();
  const user = useCurrentUser();
  const navigate = useNavigate();
  const ticketQuery = useTicket(id);
  const comments = useComments(id);
  const remove = useDeleteTicket();
  const { searchParams, page, updateParams } = useListParams();
  const tab = searchParams.get('tab') === 'activity' ? 'activity' : 'comments';
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (ticketQuery.isPending) return <SkeletonRows rows={6} />;
  if (ticketQuery.isError) {
    if (isNotFound(ticketQuery.error)) {
      return (
        <EmptyState
          title="Ce ticket n’existe pas"
          text="Il a peut-être été supprimé."
          action={
            <Link to="/tickets" className="btn">
              Voir les tickets
            </Link>
          }
        />
      );
    }
    return <BrokenState error={ticketQuery.error} onRetry={() => ticketQuery.refetch()} />;
  }

  const ticket = ticketQuery.data;
  const editable = canEdit(user, ticket);
  const deletable = canDelete(user, ticket);
  const commentCount = comments.data?.length ?? 0;
  const consequence =
    commentCount === 0
      ? ''
      : commentCount === 1
        ? 'Son commentaire sera supprimé avec lui. '
        : `Ses ${commentCount} commentaires seront supprimés avec lui. `;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="crumb">
            <Link to="/tickets" className="underline">
              Tickets
            </Link>
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="h-title">{ticket.title}</h1>
            <StatusStamp status={ticket.status} />
            {ticket.slaStatus === 'overdue' && <LateStamp />}
          </div>
          <p className="mt-1 text-[13px] text-pencil">
            {CATEGORY_LABELS[ticket.category]} · Créé par {ticket.createdBy.name} le {formatDateAt(ticket.createdAt)}
          </p>
        </div>
        {(editable || deletable) && (
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <button type="button" className="btn" onClick={() => setEditing(true)}>
                Modifier
              </button>
            )}
            {deletable && (
              <button type="button" className="btn btn-danger" onClick={() => setDeleting(true)}>
                Supprimer le ticket
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid items-start gap-x-4 gap-y-3 lg:grid-cols-[minmax(0,1fr)_300px] lg:grid-rows-[auto_1fr]">
        <div className="grid min-w-0 gap-3 lg:col-start-2 lg:row-start-1">
          <StatusPanel ticket={ticket} />
          <AssignPanel ticket={ticket} />
        </div>
        <div className="grid min-w-0 gap-3 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Panel title="Description" icon={<TextAlignLeftIcon />}>
            <p className="text-sm leading-relaxed whitespace-pre-line">{ticket.description}</p>
          </Panel>
          <section className="card">
            <div role="tablist" aria-label="Suivi du ticket" className="panel-head panel-tabs">
              <button
                type="button"
                role="tab"
                id="tab-comments"
                aria-controls="panel-comments"
                aria-selected={tab === 'comments'}
                className="tab"
                onClick={() => updateParams({ tab: undefined })}
              >
                Commentaires{comments.data && ` (${commentCount})`}
              </button>
              <button
                type="button"
                role="tab"
                id="tab-activity"
                aria-controls="panel-activity"
                aria-selected={tab === 'activity'}
                className="tab"
                onClick={() => updateParams({ tab: 'activity' })}
              >
                Activité
              </button>
            </div>
            <div
              role="tabpanel"
              id="panel-comments"
              aria-labelledby="tab-comments"
              className="p-3.5 text-[13px]"
              hidden={tab !== 'comments'}
            >
              <CommentsPanel ticket={ticket} />
            </div>
            <div
              role="tabpanel"
              id="panel-activity"
              aria-labelledby="tab-activity"
              className="p-3.5 text-[13px]"
              hidden={tab !== 'activity'}
            >
              {tab === 'activity' && (
                <ActivityPanel
                  key={ticket.id}
                  ticketId={ticket.id}
                  page={page}
                  onPageChange={(n) => updateParams({ page: n > 1 ? String(n) : undefined })}
                />
              )}
            </div>
          </section>
        </div>
        <div className="grid min-w-0 gap-3 lg:col-start-2 lg:row-start-2">
          <RequesterPanel requester={ticket.requester} />
          <SlaPanel ticket={ticket} />
        </div>
      </div>

      {editing && <TicketSheet ticket={ticket} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDelete
          title={`Supprimer le ticket « ${ticket.title} » ?`}
          text={`${consequence}Cette action est définitive.`}
          keepLabel="Garder le ticket"
          confirmLabel="Oui, supprimer le ticket"
          pending={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate(ticket, { onSuccess: () => void navigate('/tickets', { replace: true }) })}
          onClose={() => {
            setDeleting(false);
            remove.reset();
          }}
        />
      )}
    </div>
  );
}
