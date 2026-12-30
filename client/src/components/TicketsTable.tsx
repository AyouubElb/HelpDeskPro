import { Link } from 'react-router';
import Initials from './Initials';
import { PriorityLabel, SlaDue, StatusStamp } from './TicketBadges';
import { CATEGORY_LABELS, formatDate } from '../lib/format';
import type { Ticket } from '../types';

interface TicketsTableProps {
  tickets: Ticket[];
  refreshing: boolean;
  showRequester?: boolean;
}

export default function TicketsTable({ tickets, refreshing, showRequester = false }: TicketsTableProps) {
  return (
    <div className={`card overflow-x-auto transition-opacity ${refreshing ? 'opacity-60' : ''}`}>
      <table className="tbl">
        <thead>
          <tr>
            <th>Ticket</th>
            {showRequester && <th>Demandeur</th>}
            <th>Catégorie</th>
            <th>Statut</th>
            <th>Priorité</th>
            <th>Assigné à</th>
            <th>Échéance SLA</th>
            <th>Créé le</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <td className="min-w-[240px] whitespace-normal">
                <Link to={`/tickets/${ticket.id}`} className="ticket-link">
                  {ticket.title}
                </Link>
              </td>
              {showRequester && (
                <td>
                  {ticket.requester.name}
                  {ticket.requester.company && (
                    <span className="block text-xs text-pencil">{ticket.requester.company.name}</span>
                  )}
                </td>
              )}
              <td>{CATEGORY_LABELS[ticket.category]}</td>
              <td>
                <StatusStamp status={ticket.status} />
              </td>
              <td>
                <PriorityLabel priority={ticket.priority} />
              </td>
              <td>
                <span className="flex items-center gap-2">
                  <Initials name={ticket.assignedTo?.name ?? null} />
                  <span className={ticket.assignedTo ? '' : 'text-pencil'}>
                    {ticket.assignedTo?.name ?? 'Non assigné'}
                  </span>
                </span>
              </td>
              <td>
                <SlaDue ticket={ticket} />
              </td>
              <td>{formatDate(ticket.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
