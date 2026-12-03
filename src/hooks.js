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
    setState((s) => ({ ...s, loading: mode === 'load', refreshing: mode === 'refresh', error: null }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setState({ data, error: null, loading: false, refreshing: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false, refreshing: false }));
    }
  }, []);

  useEffect(() => {
    if (enabled) run();
    else setState((s) => ({ ...s, loading: false }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  return { ...state, reload: () => run('load'), refresh: () => run('refresh'), setData: (data) => setState((s) => ({ ...s, data })) };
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
