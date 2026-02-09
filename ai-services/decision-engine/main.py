from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
import json
import os
from enum import Enum
import requests
from numpy import dot
from numpy.linalg import norm

app = FastAPI(
    title="Decision Engine Service",
    description="AI decision engine for identity verification",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Decision enum
class Decision(str, Enum):
    AUTO_APPROVED = "AUTO_APPROVED"
    AUTO_REJECTED = "AUTO_REJECTED"
    MANUAL_REVIEW = "MANUAL_REVIEW"

# Request/Response Models
class EvaluateRequest(BaseModel):
    ocr_score: float = Field(..., ge=0.0, le=1.0, description="OCR confidence score (0.0 to 1.0)")
    face_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="Face recognition score (0.0 to 1.0)")
    liveness_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="Liveness detection score (0.0 to 1.0)")
    # New fields for real AI integration
    face_embedding: Optional[List[float]] = Field(None, description="User face embedding from ArcFace")
    stored_face_embedding: Optional[List[float]] = Field(None, description="Stored face embedding template")
    liveness_result: Optional[Dict[str, Any]] = Field(None, description="Liveness result from service (if already computed)")
    liveness_file: Optional[str] = Field(None, description="Path to liveness image/video file (if liveness_result not provided)")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")

class EvaluateResponse(BaseModel):
    confidence: float = Field(..., ge=0.0, le=1.0, description="Overall confidence score")
    decision: Decision = Field(..., description="Decision: AUTO_APPROVED, AUTO_REJECTED, or MANUAL_REVIEW")
    rules_version: str = Field(..., description="Rules version used for evaluation")
    ocr_score: float = Field(..., description="OCR score used")
    face_score: float = Field(..., description="Face score used")
    liveness_score: float = Field(..., description="Liveness score used")
    liveness_result: Optional[Dict[str, Any]] = Field(None, description="Full liveness result if available")

class RulesResponse(BaseModel):
    rules_version: str
    weights: Dict[str, float]
    thresholds: Dict[str, float]

class UpdateRulesRequest(BaseModel):
    weights: Optional[Dict[str, float]] = None
    thresholds: Optional[Dict[str, float]] = None

# Rules file path
RULES_FILE = "rules.json"

def load_rules() -> Dict[str, Any]:
    """Load rules from JSON file"""
    if not os.path.exists(RULES_FILE):
        # Create default rules if file doesn't exist
        default_rules = {
            "rules_version": "v1.0",
            "weights": {
                "ocr": 0.3,
                "face": 0.4,
                "liveness": 0.3
            },
            "thresholds": {
                "approve": 0.85,
                "reject": 0.50
            }
        }
        save_rules(default_rules)
        return default_rules
    
    with open(RULES_FILE, 'r') as f:
        return json.load(f)

def save_rules(rules: Dict[str, Any]) -> None:
    """Save rules to JSON file"""
    with open(RULES_FILE, 'w') as f:
        json.dump(rules, f, indent=2)

def bump_version(version: str) -> str:
    """Bump version string (simple increment)"""
    # Extract version number
    if version.startswith('v'):
        try:
            parts = version[1:].split('.')
            if len(parts) >= 1:
                # Increment patch version
                major = parts[0] if len(parts) > 0 else '1'
                minor = parts[1] if len(parts) > 1 else '0'
                patch = int(parts[2]) + 1 if len(parts) > 2 else 1
                return f"v{major}.{minor}.{patch}"
        except:
            pass
    return f"{version}.1"

def compare_embeddings(embedA: List[float], embedB: List[float]) -> float:
    """
    Compare two face embeddings using cosine similarity.
    
    Returns a score between -1.0 and 1.0 (typically 0.0 to 1.0 for normalized embeddings).
    """
    try:
        # Convert to numpy arrays
        arrA = [float(x) for x in embedA]
        arrB = [float(x) for x in embedB]
        
        # Ensure same length (pad with zeros if needed)
        max_len = max(len(arrA), len(arrB))
        arrA = arrA + [0.0] * (max_len - len(arrA))
        arrB = arrB + [0.0] * (max_len - len(arrB))
        
        # Compute cosine similarity
        dot_product = dot(arrA, arrB)
        normA = norm(arrA)
        normB = norm(arrB)
        
        if normA == 0.0 or normB == 0.0:
            return 0.0
        
        similarity = float(dot_product / (normA * normB))
        # Clamp to [0, 1] range (assuming normalized embeddings)
        return max(0.0, min(1.0, similarity))
    except Exception as e:
        # Log error in production
        print(f"Error comparing embeddings: {e}")
        return 0.0

def get_liveness(file_path: str) -> Dict[str, Any]:
    """
    Call Liveness Service to get liveness detection result.
    
    Returns a dict with 'liveness_score' and optionally 'is_live' and other fields.
    Falls back to stub if service is unavailable.
    """
    liveness_service_url = os.getenv("LIVENESS_SERVICE_URL", "http://localhost:8005")
    url = f"{liveness_service_url}/liveness/verify"
    
    try:
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Liveness file not found: {file_path}")
        
        with open(file_path, "rb") as f:
            files = {"file": f}
            resp = requests.post(url, files=files, timeout=30)
            resp.raise_for_status()
            return resp.json()
    except Exception as e:
        # Log error in production
        print(f"Error calling liveness service: {e}")
        # Fallback to stub
        return {
            "liveness_score": 0.5,
            "is_live": False,
            "error": str(e)
        }

def evaluate_identity(
    ocr_score: float,
    face_score: Optional[float] = None,
    liveness_score: Optional[float] = None,
    face_embedding: Optional[List[float]] = None,
    stored_face_embedding: Optional[List[float]] = None,
    liveness_result: Optional[Dict[str, Any]] = None,
    liveness_file: Optional[str] = None,
    weights: Optional[Dict[str, float]] = None
) -> Dict[str, Any]:
    """
    Evaluate identity verification with real AI outputs.
    
    Computes face_score from embeddings if provided, and liveness_score from service if needed.
    Returns a dict with all scores and computed confidence.
    """
    if weights is None:
        weights = {"ocr": 0.3, "face": 0.4, "liveness": 0.3}
    
    # Compute face_score from embeddings if provided
    computed_face_score = face_score
    if computed_face_score is None and face_embedding and stored_face_embedding:
        computed_face_score = compare_embeddings(face_embedding, stored_face_embedding)
    
    # Use placeholder if still no face_score
    if computed_face_score is None:
        computed_face_score = 0.5  # Neutral placeholder
    
    # Get liveness_score from result or service
    computed_liveness_score = liveness_score
    computed_liveness_result = liveness_result
    
    if computed_liveness_score is None:
        if computed_liveness_result and "liveness_score" in computed_liveness_result:
            computed_liveness_score = float(computed_liveness_result["liveness_score"])
        elif liveness_file:
            # Call liveness service
            computed_liveness_result = get_liveness(liveness_file)
            computed_liveness_score = computed_liveness_result.get("liveness_score", 0.5)
        else:
            # Placeholder if no liveness data
            computed_liveness_score = 0.5
    
    # Compute weighted confidence
    confidence = (
        ocr_score * weights.get("ocr", 0.3) +
        computed_face_score * weights.get("face", 0.4) +
        computed_liveness_score * weights.get("liveness", 0.3)
    )
    confidence = min(1.0, max(0.0, confidence))  # Clamp between 0 and 1
    
    return {
        "confidence": confidence,
        "ocr_score": ocr_score,
        "face_score": computed_face_score,
        "liveness_score": computed_liveness_score,
        "liveness_result": computed_liveness_result
    }

def calculate_confidence(
    ocr_score: float,
    face_score: Optional[float],
    liveness_score: Optional[float],
    weights: Dict[str, float]
) -> float:
    """
    Calculate weighted confidence score (legacy function for backward compatibility).
    
    This function is kept for backward compatibility. New code should use evaluate_identity().
    """
    confidence = 0.0
    
    # OCR score (always required)
    confidence += ocr_score * weights.get("ocr", 0.3)
    
    # Face score (optional)
    if face_score is not None:
        confidence += face_score * weights.get("face", 0.4)
    else:
        # Placeholder: assume neutral score if not provided
        placeholder_face_score = 0.5
        confidence += placeholder_face_score * weights.get("face", 0.4)
    
    # Liveness score (optional)
    if liveness_score is not None:
        confidence += liveness_score * weights.get("liveness", 0.3)
    else:
        # Placeholder: assume neutral score if not provided
        placeholder_liveness_score = 0.5
        confidence += placeholder_liveness_score * weights.get("liveness", 0.3)
    
    return min(1.0, max(0.0, confidence))  # Clamp between 0 and 1

def make_decision(
    confidence: float,
    thresholds: Dict[str, float]
) -> Decision:
    """
    Make decision based on confidence score and thresholds
    
    - if confidence >= approve → AUTO_APPROVED
    - if confidence <= reject → AUTO_REJECTED
    - else → MANUAL_REVIEW
    """
    approve_threshold = thresholds.get("approve", 0.85)
    reject_threshold = thresholds.get("reject", 0.50)
    
    if confidence >= approve_threshold:
        return Decision.AUTO_APPROVED
    elif confidence <= reject_threshold:
        return Decision.AUTO_REJECTED
    else:
        return Decision.MANUAL_REVIEW

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"status": "ok", "service": "decision-engine"}

@app.post("/evaluate", response_model=EvaluateResponse)
async def evaluate(request: EvaluateRequest):
    """
    Evaluate identity verification scores and return decision.
    
    Supports both legacy format (scores directly) and new format (embeddings, file paths).
    - If face_embedding and stored_face_embedding are provided, computes face_score from them.
    - If liveness_result is provided, uses it; otherwise calls liveness service if liveness_file is provided.
    - Falls back to provided face_score/liveness_score if embeddings/files are not available.
    """
    # Load current rules
    rules = load_rules()
    weights = rules["weights"]
    thresholds = rules["thresholds"]
    rules_version = rules["rules_version"]
    
    # Evaluate identity with real AI outputs
    eval_result = evaluate_identity(
        ocr_score=request.ocr_score,
        face_score=request.face_score,
        liveness_score=request.liveness_score,
        face_embedding=request.face_embedding,
        stored_face_embedding=request.stored_face_embedding,
        liveness_result=request.liveness_result,
        liveness_file=request.liveness_file,
        weights=weights
    )
    
    confidence = eval_result["confidence"]
    
    # Make decision
    decision = make_decision(confidence, thresholds)
    
    return EvaluateResponse(
        confidence=confidence,
        decision=decision,
        rules_version=rules_version,
        ocr_score=eval_result["ocr_score"],
        face_score=eval_result["face_score"],
        liveness_score=eval_result["liveness_score"],
        liveness_result=eval_result.get("liveness_result")
    )

@app.get("/rules", response_model=RulesResponse)
async def get_rules():
    """Get current rules configuration"""
    rules = load_rules()
    return RulesResponse(
        rules_version=rules["rules_version"],
        weights=rules["weights"],
        thresholds=rules["thresholds"]
    )

@app.post("/rules", response_model=RulesResponse)
async def update_rules(request: UpdateRulesRequest):
    """
    Update rules configuration and bump version
    
    Updates weights and/or thresholds, then increments rules_version
    """
    rules = load_rules()
    
    # Update weights if provided
    if request.weights is not None:
        # Validate weights sum to 1.0 (approximately)
        total = sum(request.weights.values())
        if abs(total - 1.0) > 0.01:  # Allow small floating point errors
            raise HTTPException(
                status_code=400,
                detail=f"Weights must sum to 1.0, got {total}"
            )
        rules["weights"] = request.weights
    
    # Update thresholds if provided
    if request.thresholds is not None:
        # Validate thresholds
        approve = request.thresholds.get("approve", rules["thresholds"]["approve"])
        reject = request.thresholds.get("reject", rules["thresholds"]["reject"])
        if approve <= reject:
            raise HTTPException(
                status_code=400,
                detail="Approve threshold must be greater than reject threshold"
            )
        rules["thresholds"] = request.thresholds
    
    # Bump version
    rules["rules_version"] = bump_version(rules["rules_version"])
    
    # Save updated rules
    save_rules(rules)
    
    return RulesResponse(
        rules_version=rules["rules_version"],
        weights=rules["weights"],
        thresholds=rules["thresholds"]
    )

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
