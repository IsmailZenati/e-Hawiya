import { Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { IdentityVerification } from './pages/IdentityVerification';
import { Results } from './pages/Results';
import { Login } from './pages/Login';
import { PageLayout } from './components/PageLayout';

export default function App() {
  return (
    <PageLayout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/verify" element={<IdentityVerification />} />
        <Route path="/results" element={<Results />} />
        <Route path="/login" element={<Login />} />
      </Routes>
    </PageLayout>
  );
}

