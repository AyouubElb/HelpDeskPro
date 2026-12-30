type PageItem = number | '…';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** The places of the pagination: always the first, last and current pages, never more than 7 places. */
export function pageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) return range(1, totalPages);
  if (page <= 4) return [...range(1, 5), '…', totalPages];
  if (page >= totalPages - 3) return [1, '…', ...range(totalPages - 4, totalPages)];
  return [1, '…', page - 1, page, page + 1, '…', totalPages];
}
