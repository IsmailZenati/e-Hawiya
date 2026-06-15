"""
Generate revised E-Hawiya presentation (short bullets, accurate architecture).
Output: docs/Ehawiya_presentation_revised.pptx
"""
from pathlib import Path

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

OUT = Path(__file__).resolve().parent / "Ehawiya_presentation_revised.pptx"

NAVY = RGBColor(15, 59, 99)
SLATE = RGBColor(51, 65, 85)
WHITE = RGBColor(255, 255, 255)


def set_title(slide, title: str, subtitle: str | None = None):
    slide.shapes.title.text = title
    if subtitle and slide.placeholders[1]:
        slide.placeholders[1].text = subtitle
    for p in slide.shapes.title.text_frame.paragraphs:
        p.font.size = Pt(32)
        p.font.bold = True
        p.font.color.rgb = NAVY


def add_bullets(slide, items: list[str], left=0.7, top=1.6, width=8.8, height=5.0, size=20):
    box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = box.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = item
        p.level = 0
        p.font.size = Pt(size)
        p.font.color.rgb = SLATE
        p.space_after = Pt(10)


def add_section_slide(prs, title: str, bullets: list[str], subtitle: str | None = None):
    layout = prs.slide_layouts[1]  # Title and Content
    slide = prs.slides.add_slide(layout)
    set_title(slide, title, subtitle)
    add_bullets(slide, bullets)
    return slide


def main():
    prs = Presentation()
    prs.slide_width = Inches(10)
    prs.slide_height = Inches(7.5)

    # 1 — Title
    s = prs.slides.add_slide(prs.slide_layouts[0])
    set_title(s, "E-Hawiya", "Secure Digital Identity Verification Platform")
    s.placeholders[1].text = "End-of-Studies Project · CNI · 2026"

    # 2 — Summary
    add_section_slide(
        prs,
        "Summary",
        [
            "Context & problem",
            "Existing system critique",
            "Proposed solution & methodology",
            "Architecture & technologies",
            "Requirements & design",
            "Demonstration & conclusion",
        ],
    )

    # 3 — CNI
    add_section_slide(
        prs,
        "Host Organization — CNI",
        [
            "National IT authority for Tunisia's public sector",
            "Standards, governance, digital transformation",
            "Infrastructure & hosting for government platforms",
            "Cybersecurity & e-government services",
        ],
    )

    # 4 — Context
    add_section_slide(
        prs,
        "Why Digital Identity Verification?",
        [
            "Rising identity fraud & document forgery",
            "Need for remote, digital onboarding",
            "Regulatory demand for auditable processes",
        ],
    )

    # 5 — Preliminary study
    add_section_slide(
        prs,
        "Preliminary Study",
        [
            "Workflow mapping — manual bottlenecks",
            "Legal & privacy constraints",
            "OCR feasibility on Tunisian ID documents",
            "Biometric AI — face match & liveness",
        ],
    )

    # 6 — Problem
    add_section_slide(
        prs,
        "Problem Statement",
        [
            "How to verify identity securely, accurately, and at scale?",
            "Resist fraud & impersonation",
            "Keep high precision across real conditions",
            "Stay deployable on existing infrastructure",
        ],
    )

    # 7 — Existing
    add_section_slide(
        prs,
        "Existing System",
        [
            "Linear flow: submit → agent review → third-party → decide",
            "Heavy manual dependency",
            "Slow, inconsistent, weak audit trail",
        ],
        subtitle="Submit Docs → Agent Review → Third-Party → Decide",
    )

    # 8 — Critique
    add_section_slide(
        prs,
        "Critique of Existing System",
        [
            "Manual bottlenecks",
            "Hours-to-days processing",
            "Inconsistent decisions",
            "Poor traceability",
            "Limited scalability",
        ],
    )

    # 9 — Solution
    add_section_slide(
        prs,
        "Proposed Solution — E-Hawiya",
        [
            "Modular, AI-assisted verification platform",
            "OCR — extract & validate ID data",
            "Face comparison — document vs selfie",
            "Liveness — anti-spoof video check",
            "Decision engine — weighted scoring",
            "Operator review + audit trail",
        ],
        subtitle="Automated · Auditable · Scalable",
    )

    # 10 — Methodology (expert asked for this clearly)
    add_section_slide(
        prs,
        "Development Methodology",
        [
            "Iterative & incremental (Agile-inspired)",
            "Cycles: analyse → design → build → test → review",
            "Early prototypes to validate AI services",
            "Continuous integration via Docker",
            "Feedback from supervisor & operator scenarios",
        ],
        subtitle="Not a single waterfall delivery — validated step by step",
    )

    # 11 — Architecture (accurate + French summary in notes)
    slide = add_section_slide(
        prs,
        "Architecture & Technologies",
        [
            "React SPA — citizen & staff portals",
            "API Gateway (NestJS) — auth, JWT, RBAC, AI proxy",
            "Identity Service — dossiers, fichiers, audit, face-match",
            "AI: OCR · Face (ArcFace) · Liveness · Decision Engine",
            "MongoDB + stockage fichiers",
            "Stack: TypeScript, Python/FastAPI, Docker",
            "IDE assistée: Cursor (accélération dev & revue code)",
        ],
        subtitle="Microservices — mono-repo e-Hawiya",
    )
    notes = slide.notes_slide.notes_text_frame
    notes.text = (
        "Vue d'ensemble : plateforme microservices Docker. React pour les parcours citoyen et staff. "
        "API Gateway pour l'authentification et le proxy IA. Service Identité pour le cycle de vie des dossiers, "
        "les pièces jointes et l'audit. Modules OCR, reconnaissance faciale, vivacité et moteur de décision. "
        "MongoDB pour la persistance."
    )

    # 12 — Requirements analysis
    add_section_slide(
        prs,
        "Requirements Analysis",
        [
            "Business — faster, consistent verification for CNI",
            "Technical — modular services, clear APIs",
            "Security — fraud resistance & full traceability",
        ],
    )

    # 13 — Functional (user capabilities, not implementation)
    add_section_slide(
        prs,
        "Functional Requirements",
        [
            "Citizen completes digital verification (CIN / passport)",
            "Phone OTP validation",
            "Upload ID, selfie, liveness video",
            "Automatic OCR extraction & field validation",
            "Automatic biometric & liveness scoring",
            "Automatic decision + manual review path",
            "Operator reviews cases & updates status",
            "Admin / auditor manages users & audit logs",
        ],
    )

    # 14 — Non-functional (quality attributes only)
    add_section_slide(
        prs,
        "Non-Functional Requirements",
        [
            "Security — RBAC, encrypted transit, least privilege",
            "Performance — responsive UI & AI under normal load",
            "Scalability — services scale independently",
            "Availability — graceful degradation if AI unavailable",
            "Auditability — immutable activity logs",
            "Maintainability — separated microservices & mono-repo",
        ],
    )

    # 15 — Design
    add_section_slide(
        prs,
        "Design",
        [
            "Domain model — Identity, artifacts, scores, status",
            "REST APIs between services",
            "End-to-end verification workflow",
            "Separation: UI / gateway / domain / AI",
        ],
    )

    # 16 — Diagrams
    add_section_slide(
        prs,
        "Main Diagrams",
        [
            "Use case — actors & platform interactions",
            "Class / domain — entities & relationships",
            "Sequence — OCR → face → liveness → decision",
            "Deployment — Docker containers & ports",
        ],
        subtitle="You present the visuals — bullets are your talking points",
    )

    # 17-20 — Diagram placeholders (minimal text)
    for title, bullets in [
        ("Class Diagram", ["Identity, User, Artifacts, Scores, AuditLog", "Supports traceability & review"]),
        ("Sequence Diagram", ["User → Frontend → Gateway / Identity / AI", "Orchestrated verification pipeline"]),
        ("Use Case Diagram", ["Citizen · Operator · Admin · Auditor", "Aligned with RBAC roles"]),
        ("Deployment Diagram", ["Frontend :8080 · Gateway :3000 · Identity :3001", "AI :8000–8005 · MongoDB :27017"]),
    ]:
        add_section_slide(prs, title, bullets)

    # 21 — Demo
    add_section_slide(
        prs,
        "Demonstration",
        [
            "1 — Register / login",
            "2 — Create identity & upload documents",
            "3 — Selfie + liveness capture",
            "4 — Automatic AI analysis",
            "5 — Decision + operator / audit view",
        ],
    )

    # 22 — Progress
    add_section_slide(
        prs,
        "Current Progress",
        [
            "Core architecture deployed (Docker)",
            "Full verification flow implemented",
            "AI services integrated (real models)",
            "Staff portal: review, audit, admin",
            "Next: hardening, tuning thresholds, production prep",
        ],
    )

    # 23 — Conclusion
    add_section_slide(
        prs,
        "Conclusion",
        [
            "E-Hawiya replaces fragmented manual checks",
            "Faster · more consistent · fully auditable",
            "Strong foundation for trusted digital onboarding at CNI",
        ],
        subtitle="Thank you — questions?",
    )

    prs.save(OUT)
    print(f"Saved: {OUT}")


if __name__ == "__main__":
    main()
