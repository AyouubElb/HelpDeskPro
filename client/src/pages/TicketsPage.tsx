import { useState } from 'react';
import { PlusIcon } from '../components/Icons';
import { BrokenState, EmptyState, MissingPage, PageHead, SkeletonRows } from '../components/PageStates';
import Pagination from '../components/Pagination';
import SearchBox from '../components/SearchBox';
import TicketSheet from '../components/TicketSheet';
import TicketsTable from '../components/TicketsTable';
import { CATEGORIES, CATEGORY_LABELS, PRIORITY_LABELS } from '../lib/format';
import { useListParams } from '../lib/hooks/useListParams';
import { useAgents } from '../lib/hooks/useStaff';
import { useTickets } from '../lib/hooks/useTickets';
import type { TicketParams, TicketPriority, TicketStatus } from '../types';

const PAGE_SIZE = 8;
const STATUSES: TicketStatus[] = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITIES: TicketPriority[] = ['high', 'medium', 'low'];
const TABS: { status?: TicketStatus; label: string }[] = [
  { label: 'Tous' },
  { status: 'open', label: 'Ouverts' },
  { status: 'in_progress', label: 'En cours' },
  { status: 'resolved', label: 'Résolus' },
  { status: 'closed', label: 'Fermés' },
];

// A hand-edited URL with an unknown value is treated as no filter.
function pick<T extends string>(value: string | null, allowed: T[]): T | undefined {
  return allowed.find((item) => item === value);
}

export default function TicketsPage() {
  const { searchParams, urlSearch, page, search, setSearch, updateParams, clearParams } = useListParams();
  const status = pick(searchParams.get('status'), STATUSES);
  const category = pick(searchParams.get('category'), CATEGORIES);
  const priority = pick(searchParams.get('priority'), PRIORITIES);
  const assignedTo = searchParams.get('assignedTo') || undefined;
  const [creating, setCreating] = useState(false);

  const params: TicketParams = {
    status,
    category,
    priority,
    assignedTo,
    search: urlSearch || undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const tickets = useTickets(params);
  const agents = useAgents();
  const data = tickets.data;
  const filtered = Boolean(status || category || priority || assignedTo || urlSearch);

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        crumb="Support"
        title="Tickets"
        action={
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <PlusIcon />
            Nouveau ticket
          </button>
        }
      />

      <div role="tablist" aria-label="Statut" className="flex flex-wrap gap-0.5 border-b-[1.5px] border-line">
        {TABS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            role="tab"
            aria-selected={status === tab.status}
            className="tab"
            onClick={() => updateParams({ status: tab.status })}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={setSearch} placeholder="Ticket, client, entreprise…" />
        <select
          aria-label="Catégorie"
          className="input select w-auto flex-[0_1_210px]"
          value={category ?? ''}
          onChange={(event) => updateParams({ category: event.target.value || undefined })}
        >
          <option value="">Toutes les catégories</option>
          {CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {CATEGORY_LABELS[value]}
            </option>
          ))}
        </select>
        <select
          aria-label="Priorité"
          className="input select w-auto flex-[0_1_210px]"
          value={priority ?? ''}
          onChange={(event) => updateParams({ priority: event.target.value || undefined })}
        >
          <option value="">Toutes les priorités</option>
          {PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {PRIORITY_LABELS[value]}
            </option>
          ))}
        </select>
        <select
          aria-label="Agent assigné"
          className="input select w-auto flex-[0_1_210px]"
          value={assignedTo ?? ''}
          onChange={(event) => updateParams({ assignedTo: event.target.value || undefined })}
        >
          <option value="">Tous les agents</option>
          {agents.data?.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </select>
      </div>

      {!data && tickets.isPending && <SkeletonRows />}
      {!data && tickets.isError && <BrokenState error={tickets.error} onRetry={() => tickets.refetch()} />}
      {data &&
        data.data.length === 0 &&
        (data.meta.total > 0 ? (
          <MissingPage onFirstPage={() => updateParams({ page: undefined })} />
        ) : filtered ? (
          <EmptyState
            title="Aucun ticket ne correspond"
            text="Changez les filtres ou la recherche."
            action={
              <button type="button" className="btn" onClick={clearParams}>
                Effacer les filtres
              </button>
            }
          />
        ) : (
          <EmptyState title="Aucun ticket pour l’instant" text="Les tickets créés apparaîtront ici." />
        ))}
      {data && data.data.length > 0 && (
        <>
          <TicketsTable tickets={data.data} refreshing={tickets.isPlaceholderData} showRequester />
          <Pagination
            meta={data.meta}
            shown={data.data.length}
            page={page}
            unit="ticket"
            onPageChange={(n) => updateParams({ page: n > 1 ? String(n) : undefined })}
          />
        </>
      )}

      {creating && <TicketSheet onClose={() => setCreating(false)} />}
    </div>
  );
}
