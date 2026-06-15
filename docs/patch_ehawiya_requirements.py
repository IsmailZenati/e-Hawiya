"""
Patch FR / NFR / Progress / Risks slides in the user's revised deck.
Aligns with actual e-Hawiya implementation (honest NFR targets).
"""
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised.pptx.pptx")
BACKUP = PPT.with_name("Ehawiya_presentation_revised_backup.pptx")


def find_shape(slide, name: str):
    def walk(shapes):
        for sh in shapes:
            if sh.name == name:
                return sh
            if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
                found = walk(sh.shapes)
                if found:
                    return found
        return None

    return walk(slide.shapes)


def set_text(shape, text: str, font_size: int | None = None):
    if not shape or not shape.has_text_frame:
        return
    tf = shape.text_frame
    lines = text.split("\n")
    tf.paragraphs[0].text = lines[0]
    for line in lines[1:]:
        tf.add_paragraph().text = line
    while len(tf.paragraphs) > len(lines):
        el = tf.paragraphs[-1]._p
        el.getparent().remove(el)
    if font_size:
        for p in tf.paragraphs:
            for r in p.runs:
                r.font.size = Pt(font_size)


def add_content_slide_block(slide, title: str, body: str, top_in: float, left_in: float = 0.9, width_in: float = 8.2):
    title_box = slide.shapes.add_textbox(Inches(left_in), Inches(top_in), Inches(width_in), Inches(0.45))
    set_text(title_box, title, 22)
    for p in title_box.text_frame.paragraphs:
        for r in p.runs:
            r.font.bold = True
            r.font.color.rgb = RGBColor(0x0F, 0x3B, 0x63)

    body_box = slide.shapes.add_textbox(Inches(left_in), Inches(top_in + 0.5), Inches(width_in), Inches(2.8))
    set_text(body_box, body, 16)
    for p in body_box.text_frame.paragraphs:
        for r in p.runs:
            r.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)


def patch_functional(slide):
    set_text(find_shape(slide, "TextBox 3"), "What the system must do (requirements — not implementation details):")
    pairs = [
        ("TextBox 5", "TextBox 6", "Verification request", "The citizen shall create a digital identity verification request."),
        ("TextBox 8", "TextBox 9", "Phone verification", "The system shall verify phone ownership using OTP."),
        ("TextBox 11", "TextBox 12", "Document upload", "The system shall accept ID document, selfie and liveness video."),
        ("TextBox 14", "TextBox 15", "OCR processing", "The system shall extract and validate identity fields using OCR."),
        ("TextBox 17", "TextBox 18", "Biometric checks", "The system shall compare the selfie to the ID photo and run liveness detection."),
        ("TextBox 19", "TextBox 20", "Decision & governance", "The system shall compute a verification score, allow operator review and record an audit trail."),
    ]
    for title_box, body_box, title, body in pairs:
        set_text(find_shape(slide, title_box), title)
        set_text(find_shape(slide, body_box), body)


def patch_non_functional(slide):
    set_text(find_shape(slide, "TextBox 3"), "Quality attributes — measurable criteria or explicit design targets")
    items = [
        ("TextBox 12", "TextBox 13", "Security", "JWT authentication · RBAC (admin/operator/auditor/user) · bcrypt · API rate limiting"),
        ("TextBox 22", "TextBox 23", "Performance", "Gateway APIs target < 2 s · OCR/AI pipeline target < 10 s per step (design targets)"),
        ("TextBox 32", "TextBox 33", "Scalability", "Microservices scale independently via Docker containers"),
        ("TextBox 42", "TextBox 43", "Reliability", "Graceful degradation when an AI service is unavailable"),
        ("TextBox 52", "TextBox 53", "Traceability", "Immutable audit log for status changes, uploads, scoring & face-match"),
        ("TextBox 62", "TextBox 63", "Maintainability", "Mono-repo · NestJS + FastAPI · separated service boundaries"),
        ("TextBox 72", None, "Compliance & Data Protection", None),
    ]
    for title_box, body_box, title, body in items:
        set_text(find_shape(slide, title_box), title)
        if body_box:
            set_text(find_shape(slide, body_box), body)

    # Item 7 had no body box — add one
    compliance_body = slide.shapes.add_textbox(Inches(3.8), Inches(6.55), Inches(5.5), Inches(0.9))
    set_text(
        compliance_body,
        "GDPR-inspired principles · auditability · secure artifact storage · least-privilege access",
        14,
    )


def patch_progress_slide(slide):
    add_content_slide_block(
        slide,
        "Current Progress",
        (
            "Component completion (prototype stage):\n\n"
            "• Frontend (React) — 85%\n"
            "• API Gateway — 90%\n"
            "• Identity Service — 85%\n"
            "• OCR Service — 75%\n"
            "• Face Match — 70%\n"
            "• Liveness — 65%\n"
            "• Audit module — 80%\n"
            "• Decision Engine — 85%\n\n"
            "End-to-end verification flow is operational in Docker."
        ),
        top_in=1.0,
    )


def patch_risks_slide(slide):
    add_content_slide_block(
        slide,
        "Challenges & Risks",
        (
            "• OCR accuracy on damaged or low-quality ID scans\n"
            "• Face matching under poor lighting (ID photo vs selfie)\n"
            "• Liveness / deepfake resistance — continuous model tuning\n"
            "• Personal data protection & retention policies\n"
            "• Production hardening (TLS, encryption at rest, load testing)"
        ),
        top_in=1.0,
    )


def patch_conclusion(slide):
    set_text(
        find_shape(slide, "TextBox 9"),
        "MVP delivered: full verification pipeline + staff review + audit.\n"
        "Remaining: threshold tuning, performance tests, production security hardening.",
    )


def main():
    if not PPT.exists():
        raise SystemExit(f"Not found: {PPT}")

    import shutil

    shutil.copy2(PPT, BACKUP)
    prs = Presentation(str(PPT))

    patch_functional(prs.slides[12])   # slide 13
    patch_non_functional(prs.slides[13])  # slide 14
    patch_progress_slide(prs.slides[21])  # slide 22
    patch_risks_slide(prs.slides[22])     # slide 23
    patch_conclusion(prs.slides[23])       # slide 24

    prs.save(str(PPT))
    print(f"Patched: {PPT}")
    print(f"Backup:  {BACKUP}")


if __name__ == "__main__":
    main()
