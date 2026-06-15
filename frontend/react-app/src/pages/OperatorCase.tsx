import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StaffWorkspaceLink } from '../components/StaffWorkspaceLink';
import { SecondaryButton } from '../components/Buttons';
import { getIdentity, getErrorMessage, getIdentityArtifact } from '../api';
import { ResultCard } from '../components/ResultCard';
import { Toast } from '../components/Toast';
import { VerificationFlagsPanel } from '../components/VerificationFlagsPanel';

type Identity = {
  _id?: string;
  id?: string;
  email?: string;
  cinNumber?: string;
  status?: string;
  ocrScore?: number;
  faceScore?: number;
  livenessScore?: number;
  decision?: string;
  verificationFlags?: Record<string, unknown>;
};

export function OperatorCase() {
  const { id = '' } = useParams();
  const [row, setRow] = useState<Identity | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [artifactUrls, setArtifactUrls] = useState<{
    cinFront?: string | null;
    cinBack?: string | null;
    passport?: string | null;
    selfie?: string | null;
    liveness?: string | null;
  }>({});

  const artifactKinds = useMemo(
    () =>
      [
        ['cinFront', 'cin-front'],
        ['cinBack', 'cin-back'],
        ['passport', 'passport'],
        ['selfie', 'selfie'],
        ['liveness', 'liveness-video'],
      ] as const,
    [],
  );

  useEffect(() => {
    if (!id) return;
    getIdentity(id)
      .then((d) => setRow(d as Identity))
      .catch((e) => setToast({ type: 'error', msg: getErrorMessage(e) }));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const urlsToRevoke: string[] = [];
    setArtifactUrls({});

    (async () => {
      for (const [key, kind] of artifactKinds) {
        try {
          const blob = await getIdentityArtifact(id, kind);
          if (cancelled) return;
          const url = URL.createObjectURL(blob);
          urlsToRevoke.push(url);
          setArtifactUrls((prev) => ({ ...prev, [key]: url }));
        } catch {
          if (cancelled) return;
          setArtifactUrls((prev) => ({ ...prev, [key]: null }));
        }
      }
    })();

    return () => {
      cancelled = true;
      urlsToRevoke.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [artifactKinds, id]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}

      <div className="flex flex-wrap gap-2">
        <StaffWorkspaceLink />
        <Link to="/staff/operator" className="no-underline hover:no-underline">
          <SecondaryButton type="button">← Review queue</SecondaryButton>
        </Link>
      </div>

      <ResultCard title="Case details">
        <div className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <p>
            <span className="text-slate-500">Email:</span> {row?.email ?? '—'}
          </p>
          <p>
            <span className="text-slate-500">CIN:</span>{' '}
            <span className="font-mono">{row?.cinNumber ?? '—'}</span>
          </p>
          <p>
            <span className="text-slate-500">Status:</span> {row?.status ?? '—'}
          </p>
          <p>
            <span className="text-slate-500">Decision:</span> {row?.decision ?? '—'}
          </p>
          <p>
            <span className="text-slate-500">OCR score:</span> {row?.ocrScore ?? '—'}
          </p>
          <p>
            <span className="text-slate-500">Face score:</span> {row?.faceScore ?? '—'}
          </p>
          <p>
            <span className="text-slate-500">Liveness score:</span> {row?.livenessScore ?? '—'}
          </p>
        </div>
      </ResultCard>

      <ResultCard title="Flags & reasons (system)">
        {row?.verificationFlags ? (
          <VerificationFlagsPanel flags={row.verificationFlags} />
        ) : (
          <p className="text-sm text-slate-600">No flags.</p>
        )}
      </ResultCard>

      <div className="grid gap-4 md:grid-cols-2">
        <ResultCard title="CIN (front)">
          {artifactUrls.cinFront ? (
            <img
              src={artifactUrls.cinFront}
              alt="CIN front"
              className="w-full rounded-xl border border-slate-200 bg-white"
              onError={() => {}}
            />
          ) : (
            <p className="text-sm text-slate-600">Not available.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">If missing, user didn’t upload it yet (or access is denied).</p>
        </ResultCard>

        <ResultCard title="CIN (back)">
          {artifactUrls.cinBack ? (
            <img
              src={artifactUrls.cinBack}
              alt="CIN back"
              className="w-full rounded-xl border border-slate-200 bg-white"
              onError={() => {}}
            />
          ) : (
            <p className="text-sm text-slate-600">Not available.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">If missing, user didn’t upload it yet (or access is denied).</p>
        </ResultCard>

        <ResultCard title="Passport (data page)">
          {artifactUrls.passport ? (
            <img
              src={artifactUrls.passport}
              alt="Passport data page"
              className="w-full rounded-xl border border-slate-200 bg-white"
              onError={() => {}}
            />
          ) : (
            <p className="text-sm text-slate-600">Not available.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">Shown when the applicant used passport instead of CIN.</p>
        </ResultCard>

        <ResultCard title="Selfie">
          {artifactUrls.selfie ? (
            <img
              src={artifactUrls.selfie}
              alt="Selfie"
              className="w-full rounded-xl border border-slate-200 bg-white"
              onError={() => {}}
            />
          ) : (
            <p className="text-sm text-slate-600">Not available.</p>
          )}
          <p className="mt-2 text-xs text-slate-500">If missing, user didn’t capture it yet (or access is denied).</p>
        </ResultCard>
      </div>

      <ResultCard title="Liveness video">
        {artifactUrls.liveness ? (
          <video className="w-full rounded-xl border border-slate-200 bg-black" controls src={artifactUrls.liveness} />
        ) : (
          <p className="text-sm text-slate-600">Not available.</p>
        )}
        <p className="mt-2 text-xs text-slate-500">If missing, user didn’t record it yet (or access is denied).</p>
      </ResultCard>
    </div>
  );
}

