// src/hooks/crud/useServerSearch.ts
// Search a list endpoint on the server (`?search=`), across ALL records the user may see,
// not just the page already loaded. Only runs while there is a search term.
//
// Usage on a list page:  const hits = useServerSearch<Vendor>('accounts/api/vendors/', searchValue);
//                        const rows = hits ?? data.results;   // hits is undefined when not searching
import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/apiClient';

// Up to 10 pages of matches (200 records at the API's 20 per page) for one search.
const MAX_PAGES = 10;

export async function fetchSearchResults<T>(endpoint: string, search: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data } = await api.get(`/${endpoint.replace(/^\//, '')}`, { params: { search, page } });
    if (Array.isArray(data)) return [...items, ...data];
    items.push(...(data.results ?? []));
    if (!data.next) break;
  }
  return items;
}

export function useServerSearch<T>(endpoint: string, search: string | undefined | null): T[] | undefined {
  const term = (search ?? '').trim();
  const { data } = useQuery({
    queryKey: ['server-search', endpoint, term],
    queryFn: () => fetchSearchResults<T>(endpoint, term),
    enabled: term.length > 0,
    staleTime: 30_000,
  });
  return term ? data : undefined;
}
