import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/auth-context";
import { LoadingBlock, Panel } from "@/components/common/ui";
import type { UserRole } from "@/types";

export function ProtectedRoute({ roles }: { roles?: UserRole[] }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-24">
        <LoadingBlock label="Checking your session" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!profile) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-24">
        <Panel title="Profile unavailable">
          <p className="text-[13px] leading-5 text-ink-soft">
            Your account has no readable profile. Contact the facilities office
            to have your access restored.
          </p>
        </Panel>
      </div>
    );
  }

  if (!profile.is_active) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-24">
        <Panel title="Account inactive">
          <p className="text-[13px] leading-5 text-ink-soft">
            This account has been deactivated. Contact the facilities office if
            you believe this is a mistake.
          </p>
        </Panel>
      </div>
    );
  }

  if (roles && !roles.includes(profile.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
