import { useLocation, Link } from 'react-router-dom'

type State = {
  identityId?: string
  identity?: Record<string, unknown>
  ocrResult?: Record<string, unknown> | null
  ocrValid?: Record<string, unknown> | null
  faceResult?: Record<string, unknown> | null
  faceEmbedding?: number[] | null
  livenessResult?: Record<string, unknown> | null
  decisionResult?: Record<string, unknown> | null
}

function arrPreview(arr: unknown[], max = 8): string {
  if (arr.length <= max) return JSON.stringify(arr)
  return '[' + (arr as number[]).slice(0, max).join(', ') + ', ... ] (' + arr.length + ' dims)'
}

export function Results() {
  const s = useLocation().state as State | null

  if (!s) {
    return (
      <div className="card">
        <h2>Results</h2>
        <p>Complete the flow on <Link to="/verify">Identity Verification</Link> to see results here.</p>
      </div>
    )
  }

  const dec = s.decisionResult
  const conf = dec && typeof (dec as { confidence?: number }).confidence === 'number' ? (dec as { confidence: number }).confidence : null
  const decision = dec && typeof (dec as { decision?: string }).decision === 'string' ? (dec as { decision: string }).decision : null

  return (
    <>
      <div className="card">
        <h2>Identity</h2>
        <div className="kv"><strong>ID</strong> {s.identityId ?? '—'}</div>
        {s.identity && <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(s.identity, null, 2)}</pre>}
      </div>

      <div className="results-grid">
        <div className="card">
          <h2>OCR</h2>
          {s.ocrResult ? (
            <>
              <div className="kv"><strong>ocr_score</strong> {(s.ocrResult as { ocr_score?: number }).ocr_score ?? '—'}</div>
              <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(s.ocrResult, null, 2)}</pre>
            </>
          ) : <p>No OCR result.</p>}
          {s.ocrValid && <pre className="pre" style={{ marginTop: '0.5rem' }}>Validate: {JSON.stringify(s.ocrValid, null, 2)}</pre>}
        </div>

        <div className="card">
          <h2>Face</h2>
          {s.faceResult ? (
            <>
              <div className="kv"><strong>face_detected</strong> {String((s.faceResult as { face_detected?: boolean }).face_detected ?? '—')}</div>
              {Array.isArray(s.faceEmbedding) && s.faceEmbedding.length > 0 && (
                <div className="kv"><strong>embedding</strong> {arrPreview(s.faceEmbedding)}</div>
              )}
              <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(s.faceResult, null, 2)}</pre>
            </>
          ) : <p>No face result.</p>}
        </div>
      </div>

      <div className="card">
        <h2>Liveness</h2>
        {s.livenessResult ? (
          <>
            <div className="kv"><strong>liveness_score</strong> {(s.livenessResult as { liveness_score?: number }).liveness_score ?? '—'}</div>
            <div className="kv"><strong>is_live</strong> {String((s.livenessResult as { is_live?: boolean }).is_live ?? '—')}</div>
            <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(s.livenessResult, null, 2)}</pre>
          </>
        ) : <p>No liveness result.</p>}
      </div>

      <div className="card">
        <h2>Decision</h2>
        <div className="kv"><strong>confidence</strong> {conf != null ? conf : '—'}</div>
        <div className="kv"><strong>decision</strong> {decision ?? '—'}</div>
        {dec && (dec as { rules_version?: string }).rules_version && (
          <div className="kv"><strong>rules_version</strong> {(dec as { rules_version: string }).rules_version}</div>
        )}
        {dec && <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(dec, null, 2)}</pre>}
      </div>

      <p><Link to="/verify">← Back to Identity Verification</Link></p>
    </>
  )
}
