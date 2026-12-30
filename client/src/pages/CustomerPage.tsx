import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import ConfirmDelete from '../components/ConfirmDelete';
import CustomerForm from '../components/CustomerForm';
import { AddressBookIcon } from '../components/Icons';
import { BrokenState, EmptyState, MissingPage, PageHead, SkeletonRows } from '../components/PageStates';
import Pagination from '../components/Pagination';
import Panel from '../components/Panel';
import TicketsTable from '../components/TicketsTable';
import { isNotFound } from '../lib/api/client';
import { phoneHref } from '../lib/format';
import { useCurrentUser } from '../lib/hooks/useAuth';
import { useCustomer, useDeleteCustomer } from '../lib/hooks/useCustomers';
import { useListParams } from '../lib/hooks/useListParams';
import { useTickets } from '../lib/hooks/useTickets';
import { canDeleteCustomer } from '../lib/ticketRules';

const PAGE_SIZE = 10;

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="panel-row grid grid-cols-[110px_minmax(0,1fr)] gap-2.5 py-1.5">
      <dt className="text-pencil">{label}</dt>
      <dd>{children ?? <span className="text-pencil">—</span>}</dd>
    </div>
  );
}

export default function CustomerPage() {
  const { id = '' } = useParams();
  const user = useCurrentUser();
  const navigate = useNavigate();
  const { page, updateParams } = useListParams();
  const customerQuery = useCustomer(id);
  const tickets = useTickets({ requester: id, page, pageSize: PAGE_SIZE });
  const remove = useDeleteCustomer(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (customerQuery.isPending) return <SkeletonRows rows={6} />;
  if (customerQuery.isError) {
    if (isNotFound(customerQuery.error)) {
      return (
        <EmptyState
          title="Ce client n’existe pas"
          text="Il a peut-être été supprimé."
          action={
            <Link to="/customers" className="btn">
              Voir les clients
            </Link>
          }
        />
      );
    }
    return <BrokenState error={customerQuery.error} onRetry={() => customerQuery.refetch()} />;
  }

  const customer = customerQuery.data;
  const isAdmin = user.role === 'admin';
  const deletable = canDeleteCustomer(user, customer);
  const data = tickets.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        crumb={
          <Link to="/customers" className="underline">
            Clients
          </Link>
        }
        title={customer.name}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && !deletable && (
              <p id="delete-blocked" className="text-xs text-pencil">
                Ce client a des tickets, il ne peut pas être supprimé.
              </p>
            )}
            <button type="button" className="btn" onClick={() => setEditing(true)}>
              Modifier
            </button>
            {isAdmin && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={!deletable}
                aria-describedby={deletable ? undefined : 'delete-blocked'}
                onClick={() => setDeleting(true)}
              >
                Supprimer
              </button>
            )}
          </div>
        }
      />

      <Panel title="Coordonnées" icon={<AddressBookIcon />}>
        <dl>
          <Detail label="Entreprise">{customer.company?.name}</Detail>
          <Detail label="Email">
            {customer.email && (
              <a href={`mailto:${customer.email}`} className="break-all">
                {customer.email}
              </a>
            )}
          </Detail>
          <Detail label="Téléphone">
            {customer.phone && <a href={phoneHref(customer.phone)}>{customer.phone}</a>}
          </Detail>
        </dl>
      </Panel>

      <h2 className="cap">Tickets</h2>
      {!data && tickets.isPending && <SkeletonRows />}
      {!data && tickets.isError && <BrokenState error={tickets.error} onRetry={() => tickets.refetch()} />}
      {data &&
        data.data.length === 0 &&
        (data.meta.total > 0 ? (
          <MissingPage onFirstPage={() => updateParams({ page: undefined })} />
        ) : (
          <EmptyState title="Aucun ticket pour ce client" text="Ses tickets apparaîtront ici." />
        ))}
      {data && data.data.length > 0 && (
        <>
          <TicketsTable tickets={data.data} refreshing={tickets.isPlaceholderData} />
          <Pagination
            meta={data.meta}
            shown={data.data.length}
            page={page}
            unit="ticket"
            onPageChange={(n) => updateParams({ page: n > 1 ? String(n) : undefined })}
          />
        </>
      )}

      {editing && <CustomerForm customer={customer} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDelete
          title={`Supprimer le client « ${customer.name} » ?`}
          text="Cette action est définitive."
          keepLabel="Garder le client"
          confirmLabel="Oui, supprimer le client"
          pending={remove.isPending}
          error={remove.error}
          onConfirm={() =>
            remove.mutate(undefined, { onSuccess: () => void navigate('/customers', { replace: true }) })
          }
          onClose={() => {
            setDeleting(false);
            remove.reset();
          }}
        />
      )}
    </div>
  );
}
