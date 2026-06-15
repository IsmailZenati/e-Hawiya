import { Link } from 'react-router-dom';
import { ResultCard } from '../components/ResultCard';
import { SecondaryButton } from '../components/Buttons';
import { useAuth } from '../contexts/AuthContext';

export function Staff() {
  const { user, hasRole } = useAuth();

  return (
    <div className="space-y-4">
      <ResultCard title="Staff workspace">
        <p className="text-sm text-slate-700">
          Signed in as <span className="font-medium">{user?.email ?? '—'}</span>.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Role: <span className="font-semibold">{user?.roles?.join(', ') || '—'}</span>
        </p>
      </ResultCard>

      <div className="grid gap-4 md:grid-cols-2">
        {(hasRole('operator') || hasRole('admin')) && (
          <ResultCard title="Operator">
            <p className="text-sm text-slate-700">Manual processing of risky cases.</p>
            <Link to="/staff/operator">
              <SecondaryButton className="mt-2">Open review queue</SecondaryButton>
            </Link>
          </ResultCard>
        )}

        {(hasRole('auditor') || hasRole('logger') || hasRole('admin')) && (
          <ResultCard title={hasRole('logger') && !hasRole('auditor') ? 'Logger' : 'Auditor'}>
            <p className="text-sm text-slate-700">
              Control, traceability, compliance, and periodic audits of operations and access.
            </p>
            <Link to="/staff/audit">
              <SecondaryButton className="mt-2">Open audit log</SecondaryButton>
            </Link>
          </ResultCard>
        )}
      </div>

      {hasRole('admin') && (
        <ResultCard title="Administrator">
          <p className="text-sm text-slate-700">User management, settings, and security.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link to="/users">
              <SecondaryButton>User management</SecondaryButton>
            </Link>
            <Link to="/identities">
              <SecondaryButton>Identity management</SecondaryButton>
            </Link>
            <Link to="/staff/admin">
              <SecondaryButton>Security & settings</SecondaryButton>
            </Link>
          </div>
        </ResultCard>
      )}
    </div>
  );
}

