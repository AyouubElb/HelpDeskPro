import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useLocation } from 'react-router';

function CrashScreen() {
  return (
    <div role="alert" className="card grid justify-items-start gap-2 border-red px-5 py-[22px]">
      <h2 className="font-mono text-[15px] font-semibold">Cette page a rencontré une erreur.</h2>
      <p className="max-w-[46ch] text-[13.5px] text-pencil">
        Rechargez la page. Si le problème continue, prévenez l’administrateur.
      </p>
      <button type="button" className="btn" onClick={() => window.location.reload()}>
        Recharger la page
      </button>
    </div>
  );
}

export function PageBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <ErrorBoundary FallbackComponent={CrashScreen} resetKeys={[location.key]}>
      {children}
    </ErrorBoundary>
  );
}

export function AppBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary
      fallbackRender={() => (
        <div className="ruled grid min-h-screen place-items-center px-5 md:pl-14">
          <CrashScreen />
        </div>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}
