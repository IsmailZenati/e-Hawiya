import { Routes, Route, NavLink } from 'react-router-dom'
import { Home } from './pages/Home'
import { IdentityVerification } from './pages/IdentityVerification'
import { Results } from './pages/Results'

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="layout">
      <nav className="nav">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
          Home
        </NavLink>
        <NavLink to="/verify" className={({ isActive }) => (isActive ? 'active' : '')}>
          Identity Verification
        </NavLink>
        <NavLink to="/results" className={({ isActive }) => (isActive ? 'active' : '')}>
          Results
        </NavLink>
      </nav>
      {children}
    </div>
  )
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/verify" element={<IdentityVerification />} />
        <Route path="/results" element={<Results />} />
      </Routes>
    </Layout>
  )
}
