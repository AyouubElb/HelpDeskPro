import type { ReactNode } from 'react';
import { getErrorMessage } from '../lib/api/client';

export function PageHead({ crumb, title, action }: { crumb: ReactNode; title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="crumb">{crumb}</p>
        <h1 className="h-title">{title}</h1>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card grid justify-items-start gap-2 px-5 py-[22px]">
      <h2 className="font-mono text-[15px] font-semibold">{title}</h2>
      <p className="max-w-[46ch] text-[13.5px] text-pencil">{text}</p>
      {action}
    </div>
  );
}

export function MissingPage({ onFirstPage }: { onFirstPage: () => void }) {
  return (
    <EmptyState
      title="Cette page n’existe pas"
      text="Cette liste compte moins de pages."
      action={
        <button type="button" className="btn" onClick={onFirstPage}>
          Voir la première page
        </button>
      }
    />
  );
}

export function BrokenState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="card grid justify-items-start gap-2 border-red px-5 py-[22px]">
      <h2 className="font-mono text-[15px] font-semibold">Cette page n’a pas pu s’afficher</h2>
      <p className="max-w-[46ch] text-[13.5px] text-pencil">{getErrorMessage(error)}</p>
      <button type="button" className="btn" onClick={onRetry}>
        Réessayer
      </button>
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card grid gap-2.5 p-3" aria-label="Chargement" aria-busy="true">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="grid grid-cols-[1fr_70px_70px_90px] items-center gap-3.5">
          <span className="grid gap-1.5">
            <i className="skel" />
            <i className="skel w-2/5" />
          </span>
          <i className="skel" />
          <i className="skel" />
          <i className="skel" />
        </div>
      ))}
    </div>
  );
}
