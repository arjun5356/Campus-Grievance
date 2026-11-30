import { Link } from "react-router-dom";
import { EmptyState, PageHeader, Panel } from "@/components/common/ui";
import { usePageTitle } from "@/hooks/usePageTitle";
import { buttonClass } from "@/components/common/buttonClass";

export default function NotFoundPage() {
  usePageTitle("Page not found");

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16">
      <PageHeader
        title="Page not found"
        description="The page you asked for does not exist or you no longer have access to it."
        actions={
          <Link to="/dashboard" className={buttonClass("primary", "sm")}>
            Back to dashboard
          </Link>
        }
      />
      <Panel>
        <EmptyState
          title="Nothing here"
          description="Check the address, or use the navigation to reach your tickets."
        />
      </Panel>
    </div>
  );
}
