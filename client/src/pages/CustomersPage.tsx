import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import CustomerForm from '../components/CustomerForm';
import { PlusIcon } from '../components/Icons';
import { BrokenState, EmptyState, MissingPage, PageHead, SkeletonRows } from '../components/PageStates';
import Pagination from '../components/Pagination';
import SearchBox from '../components/SearchBox';
import { useCustomers } from '../lib/hooks/useCustomers';
import { useListParams } from '../lib/hooks/useListParams';

const PAGE_SIZE = 10;

export default function CustomersPage() {
  const navigate = useNavigate();
  const { urlSearch, page, search, setSearch, updateParams, clearParams } = useListParams();
  const [creating, setCreating] = useState(false);
  const customers = useCustomers({ search: urlSearch || undefined, page, pageSize: PAGE_SIZE });
  const data = customers.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        crumb="Support"
        title="Clients"
        action={
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <PlusIcon />
            Nouveau client
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={setSearch} placeholder="Rechercher un nom, une entreprise, un email…" />
      </div>

      {!data && customers.isPending && <SkeletonRows />}
      {!data && customers.isError && <BrokenState error={customers.error} onRetry={() => customers.refetch()} />}
      {data &&
        data.data.length === 0 &&
        (data.meta.total > 0 ? (
          <MissingPage onFirstPage={() => updateParams({ page: undefined })} />
        ) : urlSearch ? (
          <EmptyState
            title={`Aucun client ne correspond à « ${urlSearch} »`}
            text="Essayez un autre nom, email, téléphone ou une autre entreprise."
            action={
              <button type="button" className="btn" onClick={clearParams}>
                Effacer la recherche
              </button>
            }
          />
        ) : (
          <EmptyState title="Aucun client pour l’instant" text="Les clients créés apparaîtront ici." />
        ))}
      {data && data.data.length > 0 && (
        <>
          <div
            className={`card tbl-entries overflow-x-auto transition-opacity ${customers.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            <table role="table" className="tbl">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Nom</th>
                  <th role="columnheader">Email</th>
                  <th role="columnheader">Téléphone</th>
                  <th role="columnheader">Tickets</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {data.data.map((customer) => (
                  <tr key={customer.id} role="row" className="row-link">
                    <td role="cell" className="entry-line min-w-[180px] whitespace-normal">
                      <Link to={`/customers/${customer.id}`} className="ticket-link">
                        {customer.name}
                      </Link>
                      {customer.company && <span className="block text-xs text-pencil">{customer.company.name}</span>}
                    </td>
                    <td
                      role="cell"
                      data-label={customer.email ? undefined : 'Email'}
                      className={`entry-line ${customer.email ? '' : 'text-pencil'}`}
                    >
                      {customer.email ?? '—'}
                    </td>
                    <td
                      role="cell"
                      data-label={customer.phone ? undefined : 'Téléphone'}
                      className={customer.phone ? '' : 'text-pencil'}
                    >
                      {customer.phone ?? '—'}
                    </td>
                    <td role="cell" data-label="Tickets" className="tabular-nums">
                      {customer.ticketCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            meta={data.meta}
            shown={data.data.length}
            page={page}
            unit="client"
            onPageChange={(n) => updateParams({ page: n > 1 ? String(n) : undefined })}
          />
        </>
      )}

      {creating && (
        <CustomerForm
          onClose={() => setCreating(false)}
          onSaved={(customer) => navigate(`/customers/${customer.id}`)}
        />
      )}
    </div>
  );
}
