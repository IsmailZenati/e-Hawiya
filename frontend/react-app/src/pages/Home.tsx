import { Link } from 'react-router-dom'

export function Home() {
  return (
    <>
      <div className="card">
        <h2>e-Hawiya – Digital Identity</h2>
        <p>Create an identity, run OCR, face, and liveness checks, then get a decision. Stub services for now.</p>
      </div>
      <div className="card">
        <h2>Quick start</h2>
        <p>
          Go to <Link to="/verify">Identity Verification</Link> to create an identity, upload document and face
          images, run liveness, and submit to the Decision Engine. Results appear on the <Link to="/results">Results</Link> page.
        </p>
      </div>
      <div className="card">
        <h2>Services (stubs)</h2>
        <p>Identity (3001), OCR (8003), Face (8004), Liveness (8005), Decision Engine (8000). Ensure they are running locally.</p>
      </div>
    </>
  )
}
