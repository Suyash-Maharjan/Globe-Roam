import { useCallback, useEffect, useRef, useState } from "react";

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// Loads data for admin tables. Keeps showing the previous rows while a new page or filter
// loads (no flashing skeletons on every keystroke); `initial` is true only the first time.
export function useList(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, key: null });
  const [version, setVersion] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const key = JSON.stringify(deps) + ":" + version;

  useEffect(() => {
    let cancelled = false;
    fnRef.current().then(
      (data) => !cancelled && setState({ data, error: null, key }),
      (error) => !cancelled && setState((s) => ({ data: s.data, error, key }))
    );
    return () => {
      cancelled = true;
    };
  }, [key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return {
    data: state.data,
    error: state.key === key ? state.error : null,
    initial: state.data === null && state.key !== key,
    refreshing: state.key !== key,
    reload,
  };
}
