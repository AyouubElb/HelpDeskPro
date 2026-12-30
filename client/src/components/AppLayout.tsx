import { NavLink, Outlet } from 'react-router';
import { ROLE_LABELS } from '../lib/format';
import { useCurrentUser, useLogout } from '../lib/hooks/useAuth';
import { PageBoundary } from './ErrorBoundaries';
import { GaugeIcon, SignOutIcon, TicketIcon, UsersIcon } from './Icons';
import Initials from './Initials';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center justify-center gap-1 text-[11px] max-md:-outline-offset-2 md:flex-none md:flex-row md:justify-start md:gap-2.5 md:rounded md:px-2 md:py-1.5 md:text-[13.5px] ${isActive ? 'bg-tint font-semibold text-main-text' : 'text-ink hover:bg-paper'}`;

// One menu and one logout button: a side column on a computer, a top line and a bottom bar on a phone.
export default function AppLayout() {
  const user = useCurrentUser();
  const logout = useLogout();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex items-center border-b border-line bg-card px-4 py-2 text-[13.5px] md:sticky md:top-0 md:h-screen md:w-[220px] md:shrink-0 md:flex-col md:items-stretch md:gap-3.5 md:border-r md:border-b-0 md:px-3 md:py-4">
        <div className="flex flex-col gap-1.5 md:px-1.5">
          <span className="logo">HelpDeskPro</span>
          <span className="hidden text-xs text-pencil md:block">Support client</span>
        </div>
        <nav
          aria-label="Menu"
          className="fixed inset-x-0 bottom-0 z-10 flex h-(--menu-bar) border-t border-line bg-card md:static md:h-auto md:flex-col md:gap-0.5 md:border-t-0"
        >
          <NavLink to="/" end className={navLinkClass}>
            <GaugeIcon size={17} />
            Tableau de bord
          </NavLink>
          <NavLink to="/tickets" className={navLinkClass}>
            <TicketIcon size={17} />
            Tickets
          </NavLink>
          <NavLink to="/customers" className={navLinkClass}>
            <UsersIcon size={17} />
            Clients
          </NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:mt-auto md:ml-0 md:flex-col md:items-start md:gap-0.5 md:border-t md:border-line md:px-2 md:pt-2.5">
          <div className="flex items-center gap-2">
            <Initials name={user.name} />
            <div className="flex flex-col max-md:sr-only">
              <b className="text-[13px]">{user.name}</b>
              <span className="text-xs text-pencil">{ROLE_LABELS[user.role]}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn-link grid size-10 place-items-center font-semibold md:mt-1 md:block md:size-auto"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <SignOutIcon size={20} className="md:hidden" />
            <span className="max-md:sr-only">Se déconnecter</span>
          </button>
        </div>
      </aside>
      <main className="ruled min-w-0 flex-1 px-4 pt-6 pb-[calc(var(--menu-bar)+24px)] md:pr-8 md:pb-8 md:pl-14">
        <PageBoundary>
          <Outlet />
        </PageBoundary>
      </main>
    </div>
  );
}
