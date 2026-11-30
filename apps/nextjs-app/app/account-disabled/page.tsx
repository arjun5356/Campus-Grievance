import type { Metadata } from "next";
import { signOut } from "@/app/(auth)/actions";

export const metadata: Metadata = { title: "Account unavailable" };

export default function AccountDisabledPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-md border border-line bg-surface p-6">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
          Campus Operations
        </p>
        <h1 className="mt-1 text-[19px] font-semibold text-ink">
          This account is not active
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-ink-soft">
          Your account has been deactivated, or its profile has not been
          created yet. Contact the facilities office to restore access.
        </p>
        <form action={signOut} className="mt-5">
          <button
            type="submit"
            className="inline-flex h-9 items-center rounded-sm border border-line-strong bg-surface px-3.5 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
