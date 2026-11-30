import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
          404
        </p>
        <h1 className="mt-1 text-[20px] font-semibold text-ink">
          This page is not available
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          The record may have been moved, or your account may not have access to
          it.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex h-9 items-center rounded-sm bg-accent px-3.5 text-[13px] font-medium text-white hover:bg-accent-hover"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
