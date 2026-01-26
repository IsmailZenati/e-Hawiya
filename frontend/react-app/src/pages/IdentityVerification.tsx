import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  createIdentity,
  ocrExtract,
  ocrValidate,
  faceEmbed,
  faceCompare,
  livenessVerify,
  decisionEvaluate,
  getErrorMessage,
} from '../api'

type Alert = { type: 'success' | 'error' | 'info'; msg: string }

export function IdentityVerification() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState<string | null>(null)
  const [alert, setAlert] = useState<Alert | null>(null)

  // Identity
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dob, setDob] = useState('')
  const [cinNumber, setCinNumber] = useState('')
  const [cinFile, setCinFile] = useState<File | null>(null)
  const [identityId, setIdentityId] = useState<string | null>(null)

  // OCR
  const [ocrResult, setOcrResult] = useState<Record<string, unknown> | null>(null)
  const [ocrValid, setOcrValid] = useState<Record<string, unknown> | null>(null)

  // Face
  const [faceFile, setFaceFile] = useState<File | null>(null)
  const [faceResult, setFaceResult] = useState<Record<string, unknown> | null>(null)
  const [faceEmbedding, setFaceEmbedding] = useState<number[] | null>(null)
  const [faceCompareA, setFaceCompareA] = useState<number[] | null>(null)
  const [faceCompareB, setFaceCompareB] = useState<number[] | null>(null)
  const [faceCompareResult, setFaceCompareResult] = useState<Record<string, unknown> | null>(null)

  // Liveness
  const [livenessFile, setLivenessFile] = useState<File | null>(null)
  const [livenessResult, setLivenessResult] = useState<Record<string, unknown> | null>(null)

  // Decision
  const [decisionResult, setDecisionResult] = useState<Record<string, unknown> | null>(null)

  const clearAlert = () => setAlert(null)
  const handle = async (key: string, fn: () => Promise<unknown>, onOk?: (d: unknown) => void) => {
    setLoading(key)
    setAlert(null)
    try {
      const d = await fn()
      onOk?.(d)
      setAlert({ type: 'success', msg: 'Done.' })
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) })
    } finally {
      setLoading(null)
    }
  }

  const runFullFlow = async () => {
    setLoading('full')
    setAlert(null)
    let lastOcr: Record<string, unknown> | null = null
    let lastFace: Record<string, unknown> | null = null
    let lastLiv: Record<string, unknown> | null = null
    try {
      const idRes = await createIdentity({ firstName, lastName, dob, cinNumber }) as Record<string, unknown>
      const id = (idRes._id ?? idRes.id) as string
      setIdentityId(id)

      let ocr_score = 0.85
      let face_score = 0.85
      let liveness_score = 0.85

      if (cinFile) {
        const o = await ocrExtract(cinFile) as Record<string, unknown>
        lastOcr = o
        setOcrResult(o)
        ocr_score = Number(o.ocr_score) || 0.85
      }
      if (faceFile) {
        const f = await faceEmbed(faceFile) as Record<string, unknown>
        lastFace = f
        setFaceResult(f)
        setFaceEmbedding((f.embedding as number[] | undefined) ?? null)
        face_score = (f.face_detected as boolean) ? 0.9 : 0.3
      }
      if (livenessFile) {
        const l = await livenessVerify(livenessFile) as Record<string, unknown>
        lastLiv = l
        setLivenessResult(l)
        liveness_score = Number(l.liveness_score) ?? 0.85
      }

      const dec = await decisionEvaluate({ ocr_score, face_score, liveness_score }) as Record<string, unknown>
      setDecisionResult(dec)
      setAlert({ type: 'success', msg: 'Full flow completed.' })
      navigate('/results', {
        state: {
          identityId: id,
          identity: idRes,
          ocrResult: lastOcr,
          ocrValid: null,
          faceResult: lastFace,
          faceEmbedding: (lastFace?.embedding as number[] | undefined) ?? null,
          livenessResult: lastLiv,
          decisionResult: dec,
        },
      })
    } catch (e) {
      setAlert({ type: 'error', msg: getErrorMessage(e) })
    } finally {
      setLoading(null)
    }
  }

  return (
    <>
      {alert && (
        <div className={`alert ${alert.type}`} role="alert">
          {alert.msg}
          <button type="button" onClick={clearAlert} style={{ marginLeft: '1rem', padding: '0.2rem 0.5rem' }}>
            Dismiss
          </button>
        </div>
      )}

      {/* 1. Identity */}
      <div className="card">
        <h2>1. Create identity</h2>
        <p>Create an identity first. CIN: 8 digits.</p>
        <div className="form-row">
          <div className="form-group">
            <label>First name</label>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="John" />
          </div>
          <div className="form-group">
            <label>Last name</label>
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe" />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>DOB (YYYY-MM-DD)</label>
            <input value={dob} onChange={(e) => setDob(e.target.value)} placeholder="1990-01-15" />
          </div>
          <div className="form-group">
            <label>CIN (8 digits)</label>
            <input value={cinNumber} onChange={(e) => setCinNumber(e.target.value)} placeholder="12345678" maxLength={8} />
          </div>
        </div>
        <div className="form-group">
          <label>CIN document (front or back) – for OCR</label>
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => setCinFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <button
          disabled={loading !== null || !firstName || !lastName || !dob || !cinNumber}
          onClick={() =>
            handle('identity', () => createIdentity({ firstName, lastName, dob, cinNumber }), (d: unknown) => {
              const r = d as { _id?: string; id?: string }
              setIdentityId(r._id ?? r.id ?? null)
            })
          }
        >
          {loading === 'identity' && <span className="loading" style={{ marginRight: '0.5rem' }} />}
          Create identity
        </button>
        {identityId && <p style={{ marginTop: '0.5rem', color: 'var(--success)' }}>Created: {identityId}</p>}
      </div>

      {/* 2. OCR */}
      <div className="card">
        <h2>2. OCR (extract & validate)</h2>
        <p>Extract from document image; validate fields.</p>
        <div className="form-group">
          <label>Document image</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handle('ocrExtract', () => ocrExtract(f), (d) => setOcrResult(d as Record<string, unknown>))
            }}
          />
        </div>
        <button
          disabled={loading !== null}
          onClick={() =>
            handle('ocrValidate', () => ocrValidate({ firstName, lastName, dob, cinNumber }), (d) =>
              setOcrValid(d as Record<string, unknown>)
            )
          }
        >
          {loading === 'ocrValidate' && <span className="loading" style={{ marginRight: '0.5rem' }} />}
          Validate fields
        </button>
        {ocrResult && <pre className="pre" style={{ marginTop: '0.75rem' }}>{JSON.stringify(ocrResult, null, 2)}</pre>}
        {ocrValid && <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(ocrValid, null, 2)}</pre>}
      </div>

      {/* 3. Face */}
      <div className="card">
        <h2>3. Face (embed)</h2>
        <p>Upload face image for embedding.</p>
        <div className="form-group">
          <label>Face image</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) {
                setFaceFile(f)
                handle('faceEmbed', () => faceEmbed(f), (d) => {
                  const r = d as { embedding?: number[] }
                  setFaceResult(d as Record<string, unknown>)
                  setFaceEmbedding(r.embedding ?? null)
                })
              }
            }}
          />
        </div>
        {faceResult && <pre className="pre" style={{ marginTop: '0.75rem' }}>{JSON.stringify(faceResult, null, 2)}</pre>}

        <h3 style={{ marginTop: '1.25rem', marginBottom: '0.5rem' }}>Face compare (1:1)</h3>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>Upload two face images to compare embeddings.</p>
        <div className="form-row" style={{ marginTop: '0.5rem' }}>
          <div className="form-group">
            <label>Face A</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handle('faceEmbedA', () => faceEmbed(f), (d) => setFaceCompareA((d as { embedding?: number[] }).embedding ?? null))
              }}
            />
          </div>
          <div className="form-group">
            <label>Face B</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handle('faceEmbedB', () => faceEmbed(f), (d) => setFaceCompareB((d as { embedding?: number[] }).embedding ?? null))
              }}
            />
          </div>
        </div>
        <button
          disabled={loading !== null || !faceCompareA?.length || !faceCompareB?.length}
          onClick={() => handle('faceCompare', () => faceCompare(faceCompareA!, faceCompareB!), (d) => setFaceCompareResult(d as Record<string, unknown>))}
        >
          {loading === 'faceCompare' && <span className="loading" style={{ marginRight: '0.5rem' }} />}
          Compare
        </button>
        {faceCompareResult && <pre className="pre" style={{ marginTop: '0.5rem' }}>{JSON.stringify(faceCompareResult, null, 2)}</pre>}
      </div>

      {/* 4. Liveness */}
      <div className="card">
        <h2>4. Liveness</h2>
        <p>Upload face image or video for liveness check.</p>
        <div className="form-group">
          <label>Face image or video</label>
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) {
                setLivenessFile(f)
                handle('liveness', () => livenessVerify(f), (d) => setLivenessResult(d as Record<string, unknown>))
              }
            }}
          />
        </div>
        {livenessResult && <pre className="pre" style={{ marginTop: '0.75rem' }}>{JSON.stringify(livenessResult, null, 2)}</pre>}
      </div>

      {/* 5. Decision */}
      <div className="card">
        <h2>5. Decision Engine</h2>
        <p>Evaluate with OCR, face, and liveness scores.</p>
        <button
          disabled={loading !== null}
          onClick={() =>
            handle(
              'decision',
              () =>
                decisionEvaluate({
                  ocr_score: (ocrResult as { ocr_score?: number })?.ocr_score ?? 0.85,
                  face_score: faceResult ? 0.9 : 0.5,
                  liveness_score: (livenessResult as { liveness_score?: number })?.liveness_score ?? 0.85,
                }),
              (d) => setDecisionResult(d as Record<string, unknown>)
            )
          }
        >
          {loading === 'decision' && <span className="loading" style={{ marginRight: '0.5rem' }} />}
          Evaluate
        </button>
        {decisionResult && <pre className="pre" style={{ marginTop: '0.75rem' }}>{JSON.stringify(decisionResult, null, 2)}</pre>}
      </div>

      {/* Run full flow */}
      <div className="card">
        <h2>Run full flow</h2>
        <p>Create identity → OCR (from CIN file) → Face → Liveness → Decision, then open Results.</p>
        <button
          disabled={loading !== null || !firstName || !lastName || !dob || !cinNumber}
          onClick={runFullFlow}
        >
          {loading === 'full' && <span className="loading" style={{ marginRight: '0.5rem' }} />}
          Run full flow
        </button>
      </div>
    </>
  )
}
