import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data with loading / refreshing / error states. `refresh()` is for pull-to-refresh
 * (keeps showing current data). Stale responses are ignored.
 */
export function useQuery(fn, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: undefined, error: null, loading: enabled, refreshing: false });
  const seq = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async (mode = 'load') => {
    const id = ++seq.current;
    setState((s) => ({ ...s, data: mode === 'reset' ? undefined : s.data, loading: mode !== 'refresh', refreshing: mode === 'refresh', error: null }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setState({ data, error: null, loading: false, refreshing: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false, refreshing: false }));
    }
  }, []);

  useEffect(() => {
    // New inputs (e.g. another child): clear the old data instead of showing it while loading.
    if (enabled) run('reset');
    else setState((s) => ({ ...s, data: undefined, loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  return { ...state, reload: () => run('load'), refresh: () => run('refresh'), setData: (data) => setState((s) => ({ ...s, data })) };
}

/**
 * Server-paginated list (`fetchPage(page)` resolves to { items, meta }). Loads page 1, then
 * `loadMore()` appends the next page until meta.totalPages is reached. Items are keyed by _id.
 */
export function usePagedQuery(fetchPage, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ items: [], meta: null, page: 0, loading: enabled, refreshing: false, loadingMore: false, error: null });
  const seq = useRef(0);
  const fnRef = useRef(fetchPage);
  fnRef.current = fetchPage;

  const load = useCallback(async (page, mode) => {
    const id = ++seq.current;
    setState((s) => ({ ...s, ...(mode === 'load' ? { items: [], meta: null, page: 0 } : null), error: null, loading: mode === 'load', refreshing: mode === 'refresh', loadingMore: mode === 'more' }));
    try {
      const r = await fnRef.current(page);
      if (id !== seq.current) return;
      setState((s) => ({ ...s, items: page === 1 ? r.items : [...s.items, ...r.items.filter((x) => !s.items.some((y) => y._id === x._id))], meta: r.meta, page, loading: false, refreshing: false, loadingMore: false }));
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false, refreshing: false, loadingMore: false }));
    }
  }, []);

  useEffect(() => {
    if (enabled) load(1, 'load');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  const hasMore = state.meta ? state.page < (state.meta.totalPages || 1) : false;
  return {
    ...state,
    hasMore,
    reload: () => load(1, 'refresh'),
    loadMore: () => {
      if (hasMore && !state.loadingMore && !state.loading) load(state.page + 1, 'more');
    },
    patch: (id, fields) => setState((s) => ({ ...s, items: s.items.map((x) => (x._id === id ? { ...x, ...fields } : x)), meta: s.meta && fields.readAt && s.meta.unread ? { ...s.meta, unread: s.meta.unread - 1 } : s.meta })),
  };
}

/** Mutation with `pending` (blocks duplicate taps) and the last `error`. */
export function useMutation(fn) {
  const [state, setState] = useState({ pending: false, error: null });
  const busy = useRef(false);
  const mutate = useCallback(
    async (...args) => {
      if (busy.current) return undefined;
      busy.current = true;
      setState({ pending: true, error: null });
      try {
        const r = await fn(...args);
        setState({ pending: false, error: null });
        return r;
      } catch (error) {
        setState({ pending: false, error });
        throw error;
      } finally {
        busy.current = false;
      }
    },
    [fn],
  );
  return { ...state, mutate, reset: () => setState({ pending: false, error: null }) };
}

/** The value after it has stopped changing for `ms` (search fields). */
export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
