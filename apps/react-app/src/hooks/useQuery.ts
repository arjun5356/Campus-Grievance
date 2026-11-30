import { useCallback, useEffect, useRef, useState } from "react";

export interface QueryState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

interface Result<T> {
  key: string;
  data: T | null;
  error: string | null;
}

/**
 * Small data-fetching hook built on useEffect. A stable key controls when the
 * loader runs; `refetch` forces a fresh request after a mutation.
 */
export function useQuery<T>(
  key: string,
  loader: () => Promise<T>,
  options?: { enabled?: boolean },
) {
  const enabled = options?.enabled ?? true;
  const loaderRef = useRef(loader);
  const [result, setResult] = useState<Result<T> | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const requestKey = `${key}:${version}`;

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    loaderRef
      .current()
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, data, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setResult({
            key: requestKey,
            data: null,
            error:
              error instanceof Error
                ? error.message
                : "Something went wrong. Please try again.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, enabled]);

  const refetch = useCallback(() => setVersion((value) => value + 1), []);

  const current = result?.key === requestKey ? result : null;

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: enabled && !current,
    refetch,
  };
}
