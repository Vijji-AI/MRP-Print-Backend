import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import type { Role } from './lib/types';
import { AppLayout } from './components/Layout';
import { PageLoader } from './components/ui';
import { Login } from './pages/auth/Login';
import { Signup } from './pages/auth/Signup';
import { CustomerDashboard } from './pages/customer/Dashboard';
import { SamplesPage } from './pages/customer/Samples';
import { SampleEditorPage } from './pages/SampleEditor';
import { PrintRunPage } from './pages/customer/PrintRun';
import { HistoryPage } from './pages/customer/History';
import { BillingPage } from './pages/customer/Billing';
import { SettingsPage } from './pages/customer/Settings';
import { AdminDashboard } from './pages/admin/Dashboard';
import { CustomersPage } from './pages/admin/Customers';
import { CustomerDetailPage } from './pages/admin/CustomerDetail';
import { PaymentsPage } from './pages/admin/Payments';
import { AdminSamplesPage } from './pages/admin/Samples';
import { PrintsPage } from './pages/admin/Prints';
import { AdminsPage } from './pages/admin/Admins';

function Guard({ role, children }: { role: Role; children: ReactNode }) {
  const auth = useAuth();
  const loc = useLocation();
  if (auth.loading) return <PageLoader />;
  if (!auth.role) return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} state={{ from: loc.pathname }} replace />;
  if (auth.role !== role) return <Navigate to={auth.role === 'admin' ? '/admin' : '/app'} replace />;
  return <>{children}</>;
}

function Home() {
  const { loading, role } = useAuth();
  if (loading) return <PageLoader />;
  return <Navigate to={role === 'admin' ? '/admin' : role === 'customer' ? '/app' : '/login'} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/admin/login" element={<Login admin />} />
      <Route path="/signup" element={<Signup />} />

      <Route path="/app" element={<Guard role="customer"><AppLayout variant="customer" /></Guard>}>
        <Route index element={<CustomerDashboard />} />
        <Route path="samples" element={<SamplesPage />} />
        <Route path="samples/new" element={<SampleEditorPage />} />
        <Route path="samples/:id" element={<SampleEditorPage />} />
        <Route path="print" element={<PrintRunPage />} />
        <Route path="print/:sampleId" element={<PrintRunPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="/admin" element={<Guard role="admin"><AppLayout variant="admin" /></Guard>}>
        <Route index element={<AdminDashboard />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerDetailPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="samples" element={<AdminSamplesPage />} />
        <Route path="samples/new" element={<SampleEditorPage admin />} />
        <Route path="samples/:id" element={<SampleEditorPage admin />} />
        <Route path="prints" element={<PrintsPage />} />
        <Route path="admins" element={<AdminsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
