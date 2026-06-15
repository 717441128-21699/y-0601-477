import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore, useDataStore } from '@/store';
import { UserRole } from '@/types';
import Layout from '@/components/layout/Layout';
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import NewReimbursementPage from '@/pages/NewReimbursementPage';
import ReimbursementListPage from '@/pages/ReimbursementListPage';
import ReimbursementDetailPage from '@/pages/ReimbursementDetailPage';
import ApprovalCenterPage from '@/pages/ApprovalCenterPage';
import PaymentCenterPage from '@/pages/PaymentCenterPage';
import ReportsPage from '@/pages/ReportsPage';
import BudgetManagementPage from '@/pages/BudgetManagementPage';
import NotificationsPage from '@/pages/NotificationsPage';
import NotFoundPage from '@/pages/NotFoundPage';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, currentUser } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && currentUser && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function InitData() {
  const { initData } = useDataStore();

  useEffect(() => {
    initData();
  }, [initData]);

  return null;
}

export default function App() {
  return (
    <Router>
      <InitData />
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout>
                <DashboardPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/reimbursement/new"
          element={
            <ProtectedRoute allowedRoles={['employee', 'supervisor', 'finance', 'ceo']}>
              <Layout>
                <NewReimbursementPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/reimbursement/list"
          element={
            <ProtectedRoute>
              <Layout>
                <ReimbursementListPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/reimbursement/:id"
          element={
            <ProtectedRoute>
              <Layout>
                <ReimbursementDetailPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/approval"
          element={
            <ProtectedRoute allowedRoles={['supervisor', 'finance', 'ceo']}>
              <Layout>
                <ApprovalCenterPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/payment"
          element={
            <ProtectedRoute allowedRoles={['finance', 'ceo']}>
              <Layout>
                <PaymentCenterPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={['supervisor', 'finance', 'ceo']}>
              <Layout>
                <ReportsPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/budget"
          element={
            <ProtectedRoute allowedRoles={['ceo']}>
              <Layout>
                <BudgetManagementPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <Layout>
                <NotificationsPage />
              </Layout>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Router>
  );
}
