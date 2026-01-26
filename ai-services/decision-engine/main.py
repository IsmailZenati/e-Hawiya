from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
import json
import os
from enum import Enum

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
    metadata: Optional[Dict[str, Any]] = Field(None, description="Additional metadata")

class EvaluateResponse(BaseModel):
    confidence: float = Field(..., ge=0.0, le=1.0, description="Overall confidence score")
    decision: Decision = Field(..., description="Decision: AUTO_APPROVED, AUTO_REJECTED, or MANUAL_REVIEW")
    rules_version: str = Field(..., description="Rules version used for evaluation")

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

def calculate_confidence(
    ocr_score: float,
    face_score: Optional[float],
    liveness_score: Optional[float],
    weights: Dict[str, float]
) -> float:
    """
    Calculate weighted confidence score
    
    TODO: Call Face Service (ArcFace) to get face_score if not provided
    TODO: Call Liveness Service (FaceTec 3D) to get liveness_score if not provided
    For now, using placeholder values if scores are None
    """
    confidence = 0.0
    
    # OCR score (always required)
    confidence += ocr_score * weights.get("ocr", 0.3)
    
    # Face score (optional)
    if face_score is not None:
        confidence += face_score * weights.get("face", 0.4)
    else:
        # TODO: Call Face Service (ArcFace) to get face_score
        # Placeholder: assume neutral score if not provided
        placeholder_face_score = 0.5
        confidence += placeholder_face_score * weights.get("face", 0.4)
    
    # Liveness score (optional)
    if liveness_score is not None:
        confidence += liveness_score * weights.get("liveness", 0.3)
    else:
        # TODO: Call Liveness Service (FaceTec 3D) to get liveness_score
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
    Evaluate identity verification scores and return decision
    
    TODO: Integrate with Face Service (ArcFace) for face_score
    TODO: Integrate with Liveness Service (FaceTec 3D) for liveness_score
    """
    # Load current rules
    rules = load_rules()
    weights = rules["weights"]
    thresholds = rules["thresholds"]
    rules_version = rules["rules_version"]
    
    # Calculate confidence score
    confidence = calculate_confidence(
        ocr_score=request.ocr_score,
        face_score=request.face_score,
        liveness_score=request.liveness_score,
        weights=weights
    )
    
    # Make decision
    decision = make_decision(confidence, thresholds)
    
    return EvaluateResponse(
        confidence=confidence,
        decision=decision,
        rules_version=rules_version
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
