"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Runs `fn` whenever `key` changes (or `reload()` is called). Previous data is
 * kept while reloading so tables don't flash. Pass `key = null` to skip.
 *
 * `initial` (e.g. data a Server Component already fetched) is shown right away
 * and refreshed in the background, so the first paint already has content.
 */
export function useAsync<T>(key: string | null, fn: () => Promise<T>, initial?: T) {
  const [tick, setTick] = useState(0);
  const fullKey = key === null ? null : `${key}#${tick}`;
  const [res, setRes] = useState<{ key: string | null; data?: T; error?: string }>(() => ({
    key: null,
    data: initial,
  }));

  useEffect(() => {
    if (fullKey === null) return;
    let cancelled = false;
    fn().then(
      (data) => !cancelled && setRes({ key: fullKey, data }),
      (err: Error) => !cancelled && setRes((r) => ({ key: fullKey, data: r.data, error: err.message })),
    );
    return () => {
      cancelled = true;
    };
    // fn is intentionally keyed by `key`, not by identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullKey]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const loading = fullKey !== null && res.key !== fullKey;
  return { data: res.data, error: loading ? undefined : res.error, loading, reload };
}
