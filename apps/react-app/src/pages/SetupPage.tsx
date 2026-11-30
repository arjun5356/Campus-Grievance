import { PageHeader, Panel } from "@/components/common/ui";

export default function SetupPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16">
      <PageHeader
        title="Supabase is not configured"
        description="The React application needs a project URL and a public publishable key before it can sign anyone in."
      />

      <Panel title="Configure the application">
        <ol className="space-y-3 text-[13px] leading-5 text-ink-soft">
          <li>
            <span className="font-medium text-ink">1. Create the env file.</span>{" "}
            Copy <code className="font-mono text-[12px]">apps/react-app/.env.example</code>{" "}
            to <code className="font-mono text-[12px]">apps/react-app/.env.local</code>.
          </li>
          <li>
            <span className="font-medium text-ink">2. Add the public values.</span>{" "}
            Set <code className="font-mono text-[12px]">VITE_SUPABASE_URL</code> and{" "}
            <code className="font-mono text-[12px]">VITE_SUPABASE_ANON_KEY</code>{" "}
            from the Supabase project settings.
          </li>
          <li>
            <span className="font-medium text-ink">3. Restart Vite.</span> Vite
            reads environment variables at startup, so stop and run{" "}
            <code className="font-mono text-[12px]">npm run dev</code> again.
          </li>
        </ol>
        <p className="mt-4 border-t border-line pt-3 text-[12px] leading-5 text-muted">
          Never add a service-role key here. Every Vite variable is compiled into
          the browser bundle, and the service-role key bypasses row level
          security.
        </p>
      </Panel>
    </div>
  );
}
