import { useState, useEffect } from 'react';
import { getUsers, updateUserRoles, updateUserStatus, getErrorMessage } from '../api';
import { Toast } from '../components/Toast';
import { StatusBadge } from '../components/StatusBadge';
import { SecondaryButton } from '../components/Buttons';
import { useAuth } from '../contexts/AuthContext';

interface User {
  id: string;
  email: string;
  roles: string[];
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export function Users() {
  const { hasRole } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (!hasRole('admin')) {
      setToast({ type: 'error', msg: 'Access denied. Admin role required.' });
      return;
    }
    loadUsers();
  }, [hasRole]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      await updateUserStatus(id, !currentStatus);
      setToast({ type: 'success', msg: 'User status updated successfully.' });
      loadUsers();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    }
  };

  const handleUpdateRoles = async (id: string, newRoles: string[]) => {
    try {
      await updateUserRoles(id, newRoles);
      setToast({ type: 'success', msg: 'User roles updated successfully.' });
      loadUsers();
    } catch (err) {
      setToast({ type: 'error', msg: getErrorMessage(err) });
    }
  };

  if (!hasRole('admin')) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-surface-alt/70 p-6 text-center">
        <h2 className="mb-2 text-lg font-semibold text-slate-50">Access Denied</h2>
        <p className="text-sm text-slate-400">Admin role required to manage users.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />
      )}
      <div className="rounded-2xl border border-slate-800 bg-surface-alt/70 p-5 shadow-soft sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-50 sm:text-2xl">
              User Management
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Manage user accounts, roles, and access permissions.
            </p>
          </div>
          <SecondaryButton onClick={loadUsers} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </SecondaryButton>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm text-slate-400">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">No users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Email
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Roles
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 text-slate-200">{user.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {user.roles.map((role) => (
                          <StatusBadge
                            key={role}
                            kind={role === 'admin' ? 'error' : role === 'operator' ? 'warning' : 'info'}
                            label={role}
                          />
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        kind={user.isActive ? 'success' : 'error'}
                        label={user.isActive ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <SecondaryButton
                          type="button"
                          onClick={() => handleToggleStatus(user.id, user.isActive)}
                          className="text-xs"
                        >
                          {user.isActive ? 'Deactivate' : 'Activate'}
                        </SecondaryButton>
                        {user.roles.includes('admin') ? (
                          <SecondaryButton
                            type="button"
                            onClick={() =>
                              handleUpdateRoles(
                                user.id,
                                user.roles.filter((r) => r !== 'admin'),
                              )
                            }
                            className="text-xs"
                          >
                            Remove Admin
                          </SecondaryButton>
                        ) : (
                          <SecondaryButton
                            type="button"
                            onClick={() => handleUpdateRoles(user.id, [...user.roles, 'admin'])}
                            className="text-xs"
                          >
                            Make Admin
                          </SecondaryButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
