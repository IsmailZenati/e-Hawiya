"""
Clean up slides 13–14 (Functional & Non-Functional Requirements).
- Remove FR/NFR overlap (audit → NFR only; JWT/RBAC → NFR only)
- Merge redundant FR items; shorten all copy
- Merge NFR where sensible; drop 7th slot content
"""
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Pt
from pptx.dml.color import RGBColor

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx")
SLIDE_FR = 12   # slide 13
SLIDE_NFR = 13  # slide 14

NAVY = RGBColor(0x0F, 0x3B, 0x63)
SLATE = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x94, 0xA3, 0xB8)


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


def set_pair(slide, title_box: str, body_box: str, title: str, body: str):
    t_sh = find_shape(slide, title_box)
    b_sh = find_shape(slide, body_box)
    if t_sh:
        set_text(t_sh, title, bold=True, size=15, color=NAVY)
    if b_sh:
        set_text(b_sh, body, size=13, color=SLATE)


def set_text(shape, text: str, *, bold: bool | None = None, size: int | None = None, color: RGBColor | None = None):
    if not shape or not shape.has_text_frame:
        return
    tf = shape.text_frame
    tf.word_wrap = True
    lines = [ln for ln in text.split("\n") if ln is not None]
    if not lines:
        lines = [""]
    tf.paragraphs[0].text = lines[0]
    for line in lines[1:]:
        tf.add_paragraph().text = line
    while len(tf.paragraphs) > len(lines):
        el = tf.paragraphs[-1]._p
        el.getparent().remove(el)
    for p in tf.paragraphs:
        if bold is not None:
            p.font.bold = bold
        if size is not None:
            p.font.size = Pt(size)
        if color is not None:
            p.font.color.rgb = color
        for r in p.runs:
            if bold is not None:
                r.font.bold = bold
            if size is not None:
                r.font.size = Pt(size)
            if color is not None:
                r.font.color.rgb = color


def clear_slot(slide, title_box: str, body_box: str):
    set_pair(slide, title_box, body_box, "", "")


def patch_functional(slide):
  # Subtitle — one line
    set_text(find_shape(slide, "TextBox 3"), "Capabilities the system must provide", size=14, color=MUTED)

    # 6 blocks: short title + one concise line (merged related items)
    pairs = [
        ("TextBox 5", "TextBox 6", "Onboarding", "Create request · verify phone (OTP)"),
        ("TextBox 8", "TextBox 9", "Capture", "Upload ID document, selfie & liveness video"),
        ("TextBox 11", "TextBox 12", "OCR", "Extract & validate identity fields"),
        ("TextBox 14", "TextBox 15", "Biometrics", "Face match (ID vs selfie) + liveness check"),
        ("TextBox 17", "TextBox 18", "Decision", "Weighted score → auto-approve / review / reject"),
        ("TextBox 19", "TextBox 20", "Operator review", "Staff reviews cases & updates status"),
    ]
    for title_box, body_box, title, body in pairs:
        set_pair(slide, title_box, body_box, title, body)


def patch_non_functional(slide):
    set_text(
        find_shape(slide, "TextBox 3"),
        "How well the system must perform (quality attributes)",
        size=14,
        color=MUTED,
    )

    # 5 active items — merge scalability+reliability; security+privacy; hide 6–7
    nfr = [
        ("TextBox 12", "TextBox 13", "Security & privacy", "JWT · RBAC · bcrypt · secure artifact storage"),
        ("TextBox 22", "TextBox 23", "Performance", "Gateway < 2 s · AI pipeline < 10 s (targets)"),
        ("TextBox 32", "TextBox 33", "Scalability & reliability", "Docker microservices · graceful AI fallback"),
        ("TextBox 42", "TextBox 43", "Traceability", "Audit log for every verification action"),
        ("TextBox 52", "TextBox 53", "Maintainability", "Mono-repo · separated NestJS / FastAPI services"),
    ]
    for title_box, body_box, title, body in nfr:
        set_pair(slide, title_box, body_box, title, body)

    # Hide slots 6–7 (merged into the 5 items above)
    clear_slot(slide, "TextBox 62", "TextBox 63")
    sh72 = find_shape(slide, "TextBox 72")
    if sh72:
        set_text(sh72, "")
    for name in ("TextBox 61", "TextBox 71"):
        sh = find_shape(slide, name)
        if sh:
            set_text(sh, "")

    # Remove stray compliance body if added by prior patch
    for sh in slide.shapes:
        if sh.name.startswith("Compliance") or sh.name == "ComplianceBody":
            sp = sh._element
            sp.getparent().remove(sp)


def main():
    if not PPT.exists():
        raise SystemExit(f"Not found: {PPT}")

    prs = Presentation(str(PPT))
    patch_functional(prs.slides[SLIDE_FR])
    patch_non_functional(prs.slides[SLIDE_NFR])
    prs.save(str(PPT))
    print(f"Updated slides 13–14: {PPT}")


if __name__ == "__main__":
    main()
