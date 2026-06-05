import { Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { IdentityVerification } from './pages/IdentityVerification';
import { Results } from './pages/Results';
import { Login } from './pages/Login';
import { Staff } from './pages/Staff';
import { OperatorReview } from './pages/OperatorReview';
import { Audit } from './pages/Audit';
import { OperatorCase } from './pages/OperatorCase';
import { AdminSecurity } from './pages/AdminSecurity';
import { Users } from './pages/Users';
import { PageLayout } from './components/PageLayout';
import { ProtectedRoute } from './components/ProtectedRoute';

export default function App() {
  return (
    <PageLayout>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* Public landing page and verification wizard */}
        <Route path="/" element={<Home />} />
        <Route path="/verify" element={<IdentityVerification />} />
        <Route
          path="/staff"
          element={
            <ProtectedRoute requiredRoles={['admin', 'operator', 'auditor', 'logger']}>
              <Staff />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/operator"
          element={
            <ProtectedRoute requiredRoles={['admin', 'operator']}>
              <OperatorReview />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/operator/:id"
          element={
            <ProtectedRoute requiredRoles={['admin', 'operator']}>
              <OperatorCase />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/audit"
          element={
            <ProtectedRoute requiredRoles={['admin', 'auditor', 'logger']}>
              <Audit />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/admin"
          element={
            <ProtectedRoute requiredRoles={['admin']}>
              <AdminSecurity />
            </ProtectedRoute>
          }
        />
        <Route
          path="/results"
          element={
            <ProtectedRoute>
              <Results />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute requiredRoles={['admin']}>
              <Users />
            </ProtectedRoute>
          }
        />
      </Routes>
    </PageLayout>
  );
}

