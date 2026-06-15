"""
Update the original E-Hawiya presentation:
- Shorter, accurate bullet text
- Light theme (replace dark navy backgrounds)
"""
from __future__ import annotations

import copy
import re
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.oxml.ns import qn
from pptx.util import Pt

SRC = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation.pptx.pptx")
OUT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised.pptx")
OUT_REPO = Path(__file__).resolve().parent / "Ehawiya_presentation_revised.pptx"

# Dark → light (fills / backgrounds)
FILL_COLOR_MAP = {
    "171B21": "F8FAFC",
    "202733": "F8FAFC",
    "082545": "F1F5F9",
    "3F4652": "E2E8F0",
    "585F6B": "E2E8F0",
}

# Light text on dark → readable on light bg
TEXT_COLOR_MAP = {
    "D6E5EF": "1E293B",
    "76B9FF": "0F3B63",
}

# Card / panel fills
PANEL_FILL_MAP = {
    "D6E5EF": "F1F5F9",
}


def iter_shapes(shapes):
    for sh in shapes:
        yield sh
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from iter_shapes(sh.shapes)


def set_text_preserve_style(shape, new_text: str):
    if not shape.has_text_frame:
        return
    tf = shape.text_frame
    lines = [ln for ln in new_text.split("\n") if ln is not None]
    if not lines:
        return
    tf.paragraphs[0].text = lines[0]
    for line in lines[1:]:
        tf.add_paragraph().text = line
    # Remove leftover paragraphs from longer original text
    while len(tf.paragraphs) > len(lines):
        p_el = tf.paragraphs[-1]._p
        p_el.getparent().remove(p_el)


def replace_in_shape_by_contains(slide_idx: int, contains: str, new_text: str, prs: Presentation) -> bool:
    slide = prs.slides[slide_idx - 1]
    for sh in iter_shapes(slide.shapes):
        if not sh.has_text_frame:
            continue
        if contains.lower() in sh.text_frame.text.lower():
            set_text_preserve_style(sh, new_text)
            return True
    return False


def replace_srgb_in_element(el, color_map: dict[str, str], tag_filter=None):
    for srgb in el.iter(qn("a:srgbClr")):
        if tag_filter is not None:
            parent_tags = [p.tag.split("}")[-1] for p in srgb.iterancestors()]
            if tag_filter not in parent_tags:
                continue
        val = (srgb.get("val") or "").upper()
        if val in color_map:
            srgb.set("val", color_map[val])


def apply_light_theme(prs: Presentation):
    for slide in prs.slides:
        # Slide background → off-white
        try:
            fill = slide.background.fill
            fill.solid()
            fill.fore_color.rgb = RGBColor(0xF8, 0xFA, 0xFC)
        except Exception:
            pass

        root = slide._element
        replace_srgb_in_element(root, FILL_COLOR_MAP, tag_filter="spPr")
        replace_srgb_in_element(root, FILL_COLOR_MAP, tag_filter="bgPr")
        replace_srgb_in_element(root, PANEL_FILL_MAP, tag_filter="spPr")
        replace_srgb_in_element(root, TEXT_COLOR_MAP, tag_filter="rPr")

        # Any remaining dark fills on shapes
        for sh in iter_shapes(slide.shapes):
            try:
                if sh.fill.type is not None:
                    rgb = sh.fill.fore_color.rgb
                    if rgb:
                        hexv = f"{rgb[0]:02X}{rgb[1]:02X}{rgb[2]:02X}"
                        if hexv in FILL_COLOR_MAP:
                            sh.fill.solid()
                            new = FILL_COLOR_MAP[hexv]
                            sh.fill.fore_color.rgb = RGBColor(
                                int(new[0:2], 16), int(new[2:4], 16), int(new[4:6], 16)
                            )
            except Exception:
                pass


def apply_content_updates(prs: Presentation):
    """Match slides by index (1-based) and substring in text box."""
    updates: list[tuple[int, str, str]] = [
        # Slide 3 — CNI
        (3, "Acts as the central", "Central IT authority for Tunisia's public sector"),
        (
            3,
            "operates data centers",
            "Data centers & government platform hosting",
        ),
        (3, "ensures secure communication", "Cybersecurity for state systems"),
        (3, "builds and maintains", "E-government digital public services"),
        # Slide 4 — Context
        (4, "Identity fraud is accelerating", "Growing fraud & forged documents"),
        (4, "Organizations require fully", "Need for fully remote onboarding"),
        (4, "Regulatory frameworks demand", "Auditable, compliant identity processes"),
        # Slide 5 — Preliminary
        (
            5,
            "A structured feasibility study",
            "Feasibility study before design: workflow, legal constraints, AI evaluation",
        ),
        (5, "Mapped existing onboarding", "Mapped manual verification bottlenecks"),
        (5, "Reviewed applicable data", "Data protection & national ID standards"),
        (5, "Evaluated document reading", "OCR accuracy on Tunisian ID formats"),
        (5, "Assessed face recognition", "Face match & liveness benchmarks"),
        # Slide 6 — Problem
        (
            6,
            "How can we design",
            "Secure, accurate, scalable identity verification — deployable in practice?",
        ),
        (6, "Verification must resist", "Resist fraud, deepfakes & impersonation"),
        (6, "AI models must maintain", "High precision across real conditions"),
        (6, "The system must integrate", "Integrable without excessive cost"),
        # Slide 7 — Existing
        (
            7,
            "Current identity verification",
            "Manual, fragmented workflow — slow and hard to audit",
        ),
        (
            7,
            "This linear, agent-dependent",
            "Delays · inconsistency · poor scalability",
        ),
        # Slide 8 — Critique
        (8, "Every verification step requires", "Heavy manual dependency"),
        (8, "Average turnaround spans", "Processing takes hours to days"),
        (8, "Decisions vary by agent", "Inconsistent outcomes"),
        (8, "Audit trails are incomplete", "Weak traceability"),
        (8, "The system cannot absorb", "Limited scalability"),
        # Slide 9 — Solution
        (
            9,
            "E-Hawiya is a modular",
            "AI-assisted verification platform — unified automated pipeline",
        ),
        (9, "Extracts and validates", "OCR — extract & validate ID data"),
        (9, "Matches selfie to document", "Face — document vs selfie"),
        (9, "Prevents spoofing via", "Liveness — anti-spoof video"),
        (9, "Aggregates signals and delivers", "Decision engine — weighted score"),
        # Slide 10 — Methodology (expert priority)
        (
            10,
            "E-Hawiya was built using",
            "Iterative & incremental approach (Agile-inspired) — validate early, reduce risk",
        ),
        (10, "Requirements gathering", "Analyse — needs, stakeholders, legal review"),
        (10, "System architecture, data models", "Design — architecture, APIs, UX"),
        (10, "Modular service development", "Build — microservices + Docker CI"),
        (10, "End-to-end validation", "Test — integration & security checks"),
        (10, "Feedback-driven refinement", "Review — refine each cycle"),
        # Slide 11 — Architecture (accurate stack + Cursor)
        (11, "React web app and mobile SDK", "React SPA — citizen & staff portals"),
        (11, "Centralized routing, JWT", "NestJS gateway — auth, RBAC, AI proxy"),
        (
            11,
            "Decoupled microservices handling users",
            "Identity service — dossiers, files, audit, face-match",
        ),
        (11, "Isolated OCR, face matching", "AI services — OCR, Face, Liveness, Decision"),
        (
            11,
            "Immutable audit logs with mongoDB",
            "MongoDB · Docker · Cursor-assisted development",
        ),
        (11, "Frontend, API gateway, MongoDB", "React · Gateway · MongoDB · Audit"),
        (11, "User, verification, audit", "Identity service · API Gateway"),
        (11, "OCR, face compare, liveness", "OCR · Face (ArcFace) · Liveness · Decision"),
        # Slide 12 — Requirements analysis
        (
            12,
            "The requirements gathering phase",
            "Three dimensions: business, technical, security",
        ),
        (12, "Streamlined verification workflows", "Faster verification for CNI"),
        (12, "Scalable, maintainable architecture", "Modular microservices"),
        (12, "Fraud resistance, auditability", "Secure & fully traceable"),
        # Slide 13 — Functional (user capabilities)
        (
            13,
            "The platform is built around",
            "End-to-end digital verification lifecycle",
        ),
        (13, "Secure Authentication", "Citizen registration & login"),
        (13, "JWT-based access control", "Phone OTP verification"),
        (13, "Session Management", "Multi-step verification journey"),
        (13, "Full lifecycle tracking", "Progress saved per application"),
        (13, "Identity documents, selfie", "Upload CIN/passport, selfie, liveness video"),
        (13, "Automated text extraction", "OCR extraction & field validation"),
        (13, "Biometric matching and anti-spoofing", "Face scoring & liveness check"),
        (
            13,
            "Final verification decision with full history",
            "Auto decision + operator review + audit trail",
        ),
        # Slide 14 — Non-functional (quality only, 6 items — shorten bodies)
        (
            14,
            "Beyond features, the platform must meet",
            "Six quality attributes for production readiness",
        ),
        (14, "End-to-end encryption, role-based", "RBAC · encrypted transit · least privilege"),
        (14, "Low-latency response times", "Responsive under normal load"),
        (14, "Horizontal scaling to handle", "Services scale independently"),
        (14, "High availability with graceful", "Graceful degradation if AI unavailable"),
        (14, "Complete audit logs for every", "Full activity audit trail"),
        (14, "Modular codebase enabling", "Mono-repo · independent services"),
        (14, "Architecture aligned with applicable", "Compliance-ready design"),
        # Slide 15 — Design
        (
            15,
            "The design phase translated",
            "From requirements to implementable architecture",
        ),
        (15, "Core entities, relationships", "Domain model — Identity, artifacts, scores"),
        (15, "Clear contracts between", "REST APIs between services"),
        (15, "End-to-end process flow", "Verification workflow to final status"),
        (15, "Validation logic isolated", "UI / gateway / domain / AI separation"),
        # Slide 16 — Diagrams
        (
            16,
            "Four diagram types were produced",
            "Structure, behaviour & deployment views",
        ),
        (16, "Entities, attributes, and relationships", "Domain entities & links"),
        (16, "Step-by-step message flow", "Service interaction flow"),
        (16, "User roles and their interactions", "Actors vs platform features"),
        (16, "Infrastructure layout and inter", "Docker containers & ports"),
        # Slides 17–20 — minimal speaker cues
        (
            17,
            "The domain model defines",
            "Core entities: Identity, artifacts, scores, audit",
        ),
        (
            18,
            "The sequence diagram presents",
            "Flow: upload → OCR → face → liveness → decision",
        ),
        (
            19,
            "The use case diagram summarizes",
            "Citizen · Operator · Admin · Auditor",
        ),
        (
            20,
            "The deployment/container diagram illustrates",
            "Frontend :8080 · Gateway :3000 · AI :8000–8005",
        ),
        # Slide 21 — Demo
        (
            21,
            "The live demonstration walks",
            "Live walkthrough of the full journey",
        ),
        (21, "User registers and logs in", "Login & identity creation"),
        (21, "A new verification session", "Document capture & OCR"),
        (21, "Identity document, selfie", "Selfie + liveness video"),
        (21, "OCR, face matching, and liveness", "Automatic AI analysis"),
        (21, "Verification result displayed", "Decision + operator / audit view"),
        # Slide 24 — Conclusion
        (
            24,
            "The project has successfully delivered",
            "Core architecture & full verification flow delivered",
        ),
        (
            24,
            "At the current stage, development is focused",
            "Next: tuning, hardening, production prep",
        ),
        (
            24,
            "Overall, E-Hawiya demonstrates clear value",
            "Faster · consistent · auditable verification for CNI",
        ),
        (24, "Automated pipeline reduces processing", "Faster processing"),
        (24, "Decisions driven by objective AI", "Consistent AI-driven decisions"),
        (24, "Every action logged and auditable", "Full audit trail"),
        (24, "Liveness detection and biometric", "Stronger fraud resistance"),
    ]

    missing = []
    for slide_idx, needle, new_text in updates:
        if not replace_in_shape_by_contains(slide_idx, needle, new_text, prs):
            missing.append((slide_idx, needle[:40]))
    if missing:
        print("Warning: some text blocks not found:")
        for m in missing[:8]:
            print(" ", m)
        if len(missing) > 8:
            print(f"  ... and {len(missing) - 8} more")


def add_architecture_speaker_notes(prs: Presentation):
    slide = prs.slides[10]  # slide 11
    notes = slide.notes_slide.notes_text_frame
    notes.text = (
        "Vue d'ensemble : plateforme microservices Docker. React pour les parcours citoyen et staff. "
        "API Gateway pour l'authentification et le proxy IA. Service Identité pour le cycle de vie des dossiers, "
        "les pièces jointes et l'audit. Modules OCR, reconnaissance faciale, vivacité et moteur de décision. "
        "MongoDB pour la persistance. Développement assisté avec Cursor."
    )


def main():
    if not SRC.exists():
        raise SystemExit(f"Source not found: {SRC}")

    prs = Presentation(str(SRC))
    apply_content_updates(prs)
    apply_light_theme(prs)
    add_architecture_speaker_notes(prs)

    prs.save(str(OUT))
    prs.save(str(OUT_REPO))
    print(f"Saved:\n  {OUT}\n  {OUT_REPO}")


if __name__ == "__main__":
    main()
