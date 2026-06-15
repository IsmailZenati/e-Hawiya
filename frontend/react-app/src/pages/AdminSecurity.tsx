import { useState } from 'react';
import { listAuditLogs, getErrorMessage } from '../api';
import { ResultCard } from '../components/ResultCard';
import { Toast } from '../components/Toast';
import { SecondaryButton } from '../components/Buttons';
import { StaffWorkspaceLink } from '../components/StaffWorkspaceLink';

export function AdminSecurity() {
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const exportAudit = async () => {
    setLoading(true);
    setToast(null);
    try {
      const data = await listAuditLogs();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setToast({ type: 'success', msg: 'Audit log exported.' });
    } catch (e) {
      setToast({ type: 'error', msg: getErrorMessage(e) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <StaffWorkspaceLink />

      <ResultCard title="Administrator - security & settings">
        <p className="text-sm text-slate-700">
          User management, settings, and security.
        </p>
      </ResultCard>

      <ResultCard title="Exports & compliance">
        <p className="text-sm text-slate-700">
          Export audit logs for compliance reviews.
        </p>
        <SecondaryButton type="button" disabled={loading} onClick={exportAudit} className="mt-2">
          {loading ? 'Exporting…' : 'Export audit logs (JSON)'}
        </SecondaryButton>
      </ResultCard>
    </div>
  );
}

