import { useCallback, useEffect, useRef, useState } from "react";

// Runs an async function when `key` changes and exposes loading/error/data.
// `reload()` re-runs it. Loading is derived (not set in an effect), so there
// are no cascading renders.
export function useAsync(fn, key) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ key: null, data: null, error: null });
  const fnRef = useRef(fn);
  const fullKey = `${key}:${version}`;

  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let cancelled = false;
    fnRef.current().then(
      (data) => !cancelled && setState({ key: fullKey, data, error: null }),
      (error) => !cancelled && setState({ key: fullKey, data: null, error })
    );
    return () => {
      cancelled = true;
    };
  }, [fullKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = state.key !== fullKey;

  return {
    data: loading ? null : state.data,
    error: loading ? null : state.error,
    loading,
    reload,
  };
}
