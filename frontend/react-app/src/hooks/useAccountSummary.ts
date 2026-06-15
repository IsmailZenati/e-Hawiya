import { useEffect, useState } from 'react';
import { getAccountSummary } from '../api';

export type AccountSummary = Awaited<ReturnType<typeof getAccountSummary>>;

export function useAccountSummary(enabled = true) {
  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);

  const refresh = () => {
    if (!enabled) return;
    setLoading(true);
    setError(false);
    getAccountSummary()
      .then((data) => setSummary(data))
      .catch(() => {
        setSummary(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    getAccountSummary()
      .then((data) => {
        if (mounted) setSummary(data);
      })
      .catch(() => {
        if (mounted) {
          setSummary(null);
          setError(true);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [enabled]);

  return { summary, loading, error, refresh };
}
