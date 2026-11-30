"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-md border border-line bg-surface p-6">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
          Something went wrong
        </p>
        <h1 className="mt-1 text-[19px] font-semibold text-ink">
          The page could not be loaded
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-ink-soft">
          This is usually temporary. Try again, and if the problem continues
          check that the Supabase project is reachable.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover"
        >
          Try again
        </button>
        {error.digest && (
          <p className="mt-4 font-mono text-[11px] text-faint">
            Reference: {error.digest}
          </p>
        )}
      </div>
    </main>
  );
}
