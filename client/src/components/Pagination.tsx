import { CaretLeftIcon, CaretRightIcon } from './Icons';
import { plural } from '../lib/format';
import { pageItems } from '../lib/pagination';
import type { PageMeta } from '../types';

interface PaginationProps {
  meta: PageMeta;
  shown: number;
  page: number;
  unit: 'ticket' | 'client' | 'activité';
  onPageChange: (page: number) => void;
}

// `page` is the one asked for, so the button changes at once; the range shows what's on screen.
export default function Pagination({ meta, shown, page, unit, onPageChange }: PaginationProps) {
  if (meta.total === 0) return null;
  const from = (meta.page - 1) * meta.pageSize + 1;
  const to = from + shown - 1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 text-[12.5px] text-pencil tabular-nums">
      <span>
        {from} à {to} sur {plural(meta.total, unit)}
      </span>
      {meta.totalPages > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap gap-1">
          <button
            type="button"
            className="pg max-md:size-10"
            aria-label="Page précédente"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <CaretLeftIcon />
          </button>
          <span className="self-center px-2 md:hidden">
            Page {page} sur {meta.totalPages}
          </span>
          <div className="flex flex-wrap gap-1 max-md:hidden">
            {pageItems(page, meta.totalPages).map((item, index) =>
              item === '…' ? (
                <span key={`gap-${index}`} className="grid min-w-[30px] place-items-center">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className="pg"
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? 'page' : undefined}
                  onClick={() => onPageChange(item)}
                >
                  {item}
                </button>
              ),
            )}
          </div>
          <button
            type="button"
            className="pg max-md:size-10"
            aria-label="Page suivante"
            disabled={page >= meta.totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            <CaretRightIcon />
          </button>
        </nav>
      )}
    </div>
  );
}
