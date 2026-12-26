import { useEffect, useEffectEvent, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDebounce } from './useDebounce';

export function useListParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') ?? '';
  const page = Math.max(1, Math.trunc(Number(searchParams.get('page'))) || 1);

  const [search, setSearch] = useState(urlSearch);
  const [shownSearch, setShownSearch] = useState(urlSearch);
  if (urlSearch !== shownSearch) {
    setShownSearch(urlSearch);
    setSearch(urlSearch);
  }
  const debouncedSearch = useDebounce(search, 300);

  const updateParams = (changes: Record<string, string | undefined>) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (!('page' in changes)) next.delete('page');
      return next;
    });
  };

  const writeSearch = useEffectEvent((value: string) => {
    if (value !== urlSearch) updateParams({ search: value || undefined });
  });
  useEffect(() => {
    writeSearch(debouncedSearch.trim());
  }, [debouncedSearch]);

  const clearParams = () => setSearchParams({});

  return { searchParams, urlSearch, page, search, setSearch, updateParams, clearParams };
}
