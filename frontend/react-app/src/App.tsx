import { Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { IdentityVerification } from './pages/IdentityVerification';
import { Results } from './pages/Results';
import { Login } from './pages/Login';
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

