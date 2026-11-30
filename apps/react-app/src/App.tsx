import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/auth-context";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import DashboardPage from "@/pages/DashboardPage";
import TicketsPage from "@/pages/TicketsPage";
import TicketDetailPage from "@/pages/TicketDetailPage";
import NewTicketPage from "@/pages/NewTicketPage";
import EscalationsPage from "@/pages/EscalationsPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import NetworkPage from "@/pages/NetworkPage";
import NetworkReportPage from "@/pages/NetworkReportPage";
import ProfilePage from "@/pages/ProfilePage";
import AdminUsersPage from "@/pages/admin/AdminUsersPage";
import AdminUserDetailPage from "@/pages/admin/AdminUserDetailPage";
import AdminDepartmentsPage from "@/pages/admin/AdminDepartmentsPage";
import AdminDepartmentDetailPage from "@/pages/admin/AdminDepartmentDetailPage";
import AdminSlaPage from "@/pages/admin/AdminSlaPage";
import NotFoundPage from "@/pages/NotFoundPage";
import SetupPage from "@/pages/SetupPage";

export default function App() {
  const { configured } = useAuth();

  if (!configured) {
    return <SetupPage />;
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
          <Route path="/network" element={<NetworkPage />} />
          <Route path="/network/report" element={<NetworkReportPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          <Route element={<ProtectedRoute roles={["student", "staff"]} />}>
            <Route path="/tickets/new" element={<NewTicketPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={["staff", "admin"]} />}>
            <Route path="/escalations" element={<EscalationsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={["admin"]} />}>
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/users/:id" element={<AdminUserDetailPage />} />
            <Route path="/admin/departments" element={<AdminDepartmentsPage />} />
            <Route
              path="/admin/departments/:id"
              element={<AdminDepartmentDetailPage />}
            />
            <Route path="/admin/sla" element={<AdminSlaPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
