import { Link } from 'react-router';
import { PriorityLabel, SlaDue, StatusStamp } from './TicketBadges';
import { formatDate } from '../lib/format';
import type { Ticket } from '../types';

interface TicketsTableProps {
  tickets: Ticket[];
  refreshing: boolean;
}

export default function TicketsTable({ tickets, refreshing }: TicketsTableProps) {
  return (
    <div className={`card overflow-x-auto transition-opacity ${refreshing ? 'opacity-60' : ''}`}>
      <table className="tbl">
        <thead>
          <tr>
            <th>Ticket</th>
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
              <td className="min-w-[260px] whitespace-normal">
                <Link to={`/tickets/${ticket.id}`} className="ticket-link">
                  {ticket.title}
                </Link>
              </td>
              <td>
                <StatusStamp status={ticket.status} />
              </td>
              <td>
                <PriorityLabel priority={ticket.priority} />
              </td>
              <td className={ticket.assignedTo ? '' : 'text-pencil'}>{ticket.assignedTo?.name ?? 'Non assigné'}</td>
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
