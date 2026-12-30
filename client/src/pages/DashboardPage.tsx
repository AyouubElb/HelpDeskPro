import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  CircleDashedIcon,
  ClockCountdownIcon,
  PencilLineIcon,
  PlusIcon,
  UserMinusIcon,
  UsersThreeIcon,
  WarningIcon,
} from '../components/Icons';
import { BrokenState, PageHead, SkeletonRows } from '../components/PageStates';
import Panel from '../components/Panel';
import { PriorityLabel, SlaDue } from '../components/TicketBadges';
import TicketsChart from '../components/TicketsChart';
import TicketSheet from '../components/TicketSheet';
import { formatDateTime, formatToday } from '../lib/format';
import { useCurrentUser } from '../lib/hooks/useAuth';
import { useDashboardStats } from '../lib/hooks/useStaff';
import type { AgentWorkload } from '../types';

interface TileProps {
  label: string;
  icon: ReactNode;
  value: number;
  sub: ReactNode;
  late?: boolean;
}

function Tile({ label, icon, value, sub, late = false }: TileProps) {
  return (
    <div className={`card ${late ? 'border-red' : ''}`}>
      <div className={`panel-head ${late ? 'border-red' : ''}`}>
        <span className="cap">
          {icon}
          {label}
        </span>
      </div>
      <div className="panel-body gap-[5px]">
        <b className={`text-2xl leading-tight font-bold tracking-[-0.01em] tabular-nums ${late ? 'text-red' : ''}`}>
          {value}
        </b>
        <span className="text-[12.5px] text-pencil">{sub}</span>
      </div>
    </div>
  );
}

function Workload({ agents }: { agents: AgentWorkload[] }) {
  return (
    <Panel title="Charge par agent" icon={<UsersThreeIcon />}>
      <p className="hint">Tickets ouverts ou en cours.</p>
      <div className="overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              <th className="pl-0">Agent</th>
              <th className="text-right">Actifs</th>
              <th className="pr-0 text-right">En retard</th>
            </tr>
          </thead>
          <tbody>
            {agents.map((agent) => (
              <tr key={agent.id}>
                <td className="pl-0">
                  <Link to={`/tickets?assignedTo=${agent.id}`} className="ticket-link">
                    {agent.name}
                  </Link>
                </td>
                <td className="text-right">{agent.active}</td>
                <td className={`pr-0 text-right ${agent.overdue > 0 ? 'font-semibold text-red' : ''}`}>
                  {agent.overdue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

const tileLink = 'font-semibold underline decoration-[1.5px] underline-offset-3';

export default function DashboardPage() {
  const stats = useDashboardStats();
  const me = useCurrentUser();
  const mine = me.role === 'admin' ? '' : `&assignedTo=${me.id}`;
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        crumb={formatToday()}
        title="Tableau de bord"
        action={
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <PlusIcon />
            Nouveau ticket
          </button>
        }
      />

      {stats.isPending && <SkeletonRows rows={3} />}
      {stats.isError && <BrokenState error={stats.error} onRetry={() => stats.refetch()} />}
      {stats.data && (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
            <Tile
              label="Ouverts"
              icon={<CircleDashedIcon />}
              value={stats.data.open}
              sub={
                <Link to={`/tickets?status=open${mine}`} className={tileLink}>
                  Voir les tickets ouverts
                </Link>
              }
            />
            <Tile
              label="En cours"
              icon={<PencilLineIcon />}
              value={stats.data.inProgress}
              sub={
                <Link to={`/tickets?status=in_progress${mine}`} className={tileLink}>
                  Voir les tickets en cours
                </Link>
              }
            />
            <Tile
              label="En retard"
              icon={<WarningIcon />}
              value={stats.data.overdue}
              sub="Échéance SLA dépassée, pas encore résolus"
              late={stats.data.overdue > 0}
            />
            {stats.data.team && (
              <Tile
                label="Non assignés"
                icon={<UserMinusIcon />}
                value={stats.data.team.unassigned}
                sub="Tickets actifs sans agent"
              />
            )}
          </div>

          <div
            className={`grid items-start gap-4 ${stats.data.team ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : 'lg:grid-cols-2'}`}
          >
            <Panel title="À traiter en priorité" icon={<ClockCountdownIcon />}>
              <p className="hint">
                {me.role === 'admin'
                  ? 'Les échéances les plus proches de l’équipe.'
                  : 'Vos échéances les plus proches.'}
              </p>
              {stats.data.urgent.length === 0 ? (
                <p className="text-pencil">Aucun ticket à traiter.</p>
              ) : (
                <ul className="-mx-3.5 grid">
                  {stats.data.urgent.map((ticket) => (
                    <li
                      key={ticket.id}
                      className={`row-link flex flex-wrap items-center justify-between gap-3 border-b border-line px-3.5 py-[9px] last:border-b-0 hover:bg-tint ${ticket.slaStatus === 'overdue' ? 'row-late' : ''}`}
                      title={`Échéance : ${formatDateTime(ticket.dueAt)}`}
                    >
                      <Link to={`/tickets/${ticket.id}`} className="ticket-link">
                        {ticket.title}
                      </Link>
                      <span className="flex flex-wrap items-center gap-3">
                        {me.role === 'admin' && (
                          <span className="text-pencil">{ticket.assignedTo?.name ?? 'Non assigné'}</span>
                        )}
                        <PriorityLabel priority={ticket.priority} />
                        <SlaDue ticket={ticket} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            {stats.data.team && <Workload agents={stats.data.team.workload} />}
            <div className={`min-w-0 ${stats.data.team ? 'lg:col-span-full' : ''}`}>
              <TicketsChart />
            </div>
          </div>
        </>
      )}

      {creating && <TicketSheet onClose={() => setCreating(false)} />}
    </div>
  );
}
