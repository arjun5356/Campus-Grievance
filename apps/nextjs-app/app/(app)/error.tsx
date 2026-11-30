"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-md border border-line bg-surface p-6">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
        Request failed
      </p>
      <h1 className="mt-1 text-[18px] font-semibold text-ink">
        We could not load this section
      </h1>
      <p className="mt-2 max-w-xl text-[13px] leading-6 text-ink-soft">
        The data request did not complete. Retry the page; if it keeps failing,
        the database connection or access policy may need attention.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover"
      >
        Retry
      </button>
      {error.digest && (
        <p className="mt-3 font-mono text-[11px] text-faint">Reference: {error.digest}</p>
      )}
    </div>
  );
}
