import { useState } from 'react';

export type SortDirection = 'asc' | 'desc';

/**
 * Shared state hook for table column sorting across admin and portal tables.
 */
export function useTableSort<K extends string>(
  defaultKey: K,
  defaultDir: SortDirection = 'asc'
) {
  const [sortKey, setSortKey] = useState<K>(defaultKey);
  const [sortDir, setSortDir] = useState<SortDirection>(defaultDir);

  const toggleSort = (key: K) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return { sortKey, sortDir, toggleSort };
}

/**
 * Sorts an array by a typed accessor supporting numbers, booleans, and locale strings.
 */
export function sortRowsBy<T>(
  items: readonly T[],
  dir: SortDirection,
  accessor: (item: T) => string | number | boolean | null | undefined
): T[] {
  const mult = dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const va = accessor(a);
    const vb = accessor(b);
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * mult;
    }
    if (typeof va === 'boolean' && typeof vb === 'boolean') {
      return (Number(va) - Number(vb)) * mult;
    }
    return (
      String(va ?? '').localeCompare(String(vb ?? ''), 'id', { numeric: true }) * mult
    );
  });
}
