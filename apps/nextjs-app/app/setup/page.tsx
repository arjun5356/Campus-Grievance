import type { Metadata } from "next";

export const metadata: Metadata = { title: "Setup" };

const steps = [
  {
    title: "Create the Supabase project",
    body: "Create a project at supabase.com, then copy the Project URL, anon key and service-role key from Project Settings → API.",
  },
  {
    title: "Apply migrations and reference data",
    body: "Link the Supabase CLI to your project and push the migrations. The seed file adds departments, categories, campus locations and the SLA matrix.",
    code: "supabase link --project-ref <project-ref>\nsupabase db push",
  },
  {
    title: "Configure environment variables",
    body: "Copy .env.example to .env.local and fill in the values. The service-role key is server-only and must never be exposed to the browser.",
    code: "NEXT_PUBLIC_SUPABASE_URL=...\nNEXT_PUBLIC_SUPABASE_ANON_KEY=...\nSUPABASE_SERVICE_ROLE_KEY=...",
  },
  {
    title: "Create the first administrator",
    body: "Run the account script once per staff or administrator account. Students register themselves at /register.",
    code: 'npm run seed:users -- --email admin@college.edu --password "ChangeMe123!" --name "Registrar" --role admin',
  },
];

export default function SetupPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
        Campus Operations
      </p>
      <h1 className="mt-1 text-[24px] font-semibold text-ink">
        Finish connecting Supabase
      </h1>
      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-ink-soft">
        The application shell is running, but it needs a database and auth
        project before accounts and tickets can work. Complete the steps below,
        then restart the dev server.
      </p>

      <ol className="mt-8 space-y-6">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-4">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-line bg-surface text-[11.5px] font-semibold text-ink-soft num">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[13.5px] font-semibold text-ink">{step.title}</h2>
              <p className="mt-1 text-[13px] leading-6 text-muted">{step.body}</p>
              {step.code && (
                <pre className="mt-2 overflow-x-auto rounded-sm border border-line bg-surface px-3 py-2 font-mono text-[12px] leading-5 text-ink-soft">
                  {step.code}
                </pre>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-8 rounded-md border border-line bg-surface px-4 py-3">
        <p className="text-[12.5px] leading-5 text-ink-soft">
          Full instructions, including the account bootstrap command and
          deployment notes, are in{" "}
          <span className="font-mono text-[12px]">README.md</span>.
        </p>
      </div>
    </main>
  );
}
