import { Link } from 'react-router';
import Initials from './Initials';
import { PriorityLabel, SlaDue, StatusStamp } from './TicketBadges';
import { CATEGORY_LABELS, formatDate, formatDateTime } from '../lib/format';
import type { Ticket } from '../types';

interface TicketsTableProps {
  tickets: Ticket[];
  refreshing: boolean;
  showRequester?: boolean;
}

export default function TicketsTable({ tickets, refreshing, showRequester = false }: TicketsTableProps) {
  return (
    <div className={`card tbl-entries overflow-x-auto transition-opacity ${refreshing ? 'opacity-60' : ''}`}>
      <table role="table" className="tbl">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader">Ticket</th>
            {showRequester && <th role="columnheader">Demandeur</th>}
            <th role="columnheader">Statut</th>
            <th role="columnheader">Priorité</th>
            <th role="columnheader" className="@max-[830px]:hidden">
              Assigné à
            </th>
            <th role="columnheader">Échéance SLA</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {tickets.map((ticket) => (
            <tr
              key={ticket.id}
              role="row"
              className={`row-link ${ticket.slaStatus === 'overdue' ? 'row-late' : ''}`}
              title={`Échéance : ${formatDateTime(ticket.dueAt)}`}
            >
              <td role="cell" className="entry-line min-w-[240px] whitespace-normal">
                <Link to={`/tickets/${ticket.id}`} className="ticket-link">
                  {ticket.title}
                </Link>
                <span className="block text-xs text-pencil @max-[830px]:hidden">
                  {CATEGORY_LABELS[ticket.category]} · créé le {formatDate(ticket.createdAt)}
                </span>
              </td>
              {showRequester && (
                <td role="cell" className="entry-line">
                  {ticket.requester.name}
                  {ticket.requester.company && (
                    <span className="block text-xs text-pencil @max-[830px]:inline @max-[830px]:text-[13px] @max-[830px]:before:content-['_·_']">
                      {ticket.requester.company.name}
                    </span>
                  )}
                </td>
              )}
              <td role="cell">
                <StatusStamp status={ticket.status} />
              </td>
              <td role="cell">
                <PriorityLabel priority={ticket.priority} />
              </td>
              <td role="cell" className="@max-[830px]:hidden">
                <span className="flex items-center gap-2">
                  <Initials name={ticket.assignedTo?.name ?? null} />
                  <span className={ticket.assignedTo ? '' : 'text-pencil'}>
                    {ticket.assignedTo?.name ?? 'Non assigné'}
                  </span>
                </span>
              </td>
              <td role="cell">
                <SlaDue ticket={ticket} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
