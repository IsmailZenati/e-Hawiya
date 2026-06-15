"""
Patch only slide 11 (Architecture & Technologies) in the backup deck.
"""
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx")
SLIDE_INDEX = 10  # slide 11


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


def set_text(shape, text: str, *, bold: bool | None = None, size: int | None = None, color: RGBColor | None = None):
    if not shape or not shape.has_text_frame:
        return
    tf = shape.text_frame
    tf.word_wrap = True
    lines = text.split("\n")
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


def remove_shape_if_exists(slide, name: str):
    sh = find_shape(slide, name)
    if sh is not None:
        sp = sh._element
        sp.getparent().remove(sp)


def patch_slide11(slide):
    navy = RGBColor(0x0F, 0x3B, 0x63)
    slate = RGBColor(0x1E, 0x29, 0x3B)
    muted = RGBColor(0x64, 0x74, 0x8B)

    # Title + subtitle (add subtitle textbox below title)
    set_text(find_shape(slide, "TextBox 2"), "Architecture & Technologies", bold=True, size=28, color=navy)

    subtitle = find_shape(slide, "ArchSubtitle")
    if subtitle is None:
        subtitle = slide.shapes.add_textbox(Inches(1.1), Inches(1.05), Inches(8.0), Inches(0.35))
        subtitle.name = "ArchSubtitle"
    set_text(subtitle, "Runtime microservices · mono-repo · Docker Compose", size=13, color=muted)

    # --- Left diagram labels (runtime only, top → bottom / outer → inner) ---
    set_text(find_shape(slide, "TextBox 5"), "Client", bold=True, size=14, color=navy)
    set_text(find_shape(slide, "TextBox 6"), "React SPA (citizen & staff)", size=12, color=slate)

    set_text(find_shape(slide, "TextBox 7"), "Gateway & domain", bold=True, size=14, color=navy)
    set_text(find_shape(slide, "TextBox 8"), "NestJS API Gateway · Identity Service", size=12, color=slate)

    set_text(find_shape(slide, "TextBox 9"), "AI microservices", bold=True, size=14, color=navy)
    set_text(find_shape(slide, "TextBox 10"), "OCR · Face (ArcFace) · Liveness · Decision", size=12, color=slate)

    # --- Right column: runtime stack (2×2) + data row + dev tools ---
    set_text(find_shape(slide, "TextBox 12"), "Frontend", bold=True, size=16, color=navy)
    set_text(find_shape(slide, "TextBox 13"), "React · TypeScript · Vite", size=13, color=slate)

    set_text(find_shape(slide, "TextBox 15"), "API Gateway", bold=True, size=16, color=navy)
    set_text(find_shape(slide, "TextBox 16"), "NestJS — JWT, RBAC, AI proxy", size=13, color=slate)

    set_text(find_shape(slide, "TextBox 18"), "Identity Service", bold=True, size=16, color=navy)
    set_text(
        find_shape(slide, "TextBox 19"),
        "Dossiers, artifacts, audit, face-match orchestration",
        size=13,
        color=slate,
    )

    set_text(find_shape(slide, "TextBox 21"), "AI Services (FastAPI)", bold=True, size=16, color=navy)
    set_text(
        find_shape(slide, "TextBox 22"),
        "OCR :8003 · Face :8004 · Liveness :8005 · Decision :8000",
        size=13,
        color=slate,
    )

    set_text(find_shape(slide, "TextBox 24"), "Data & deployment", bold=True, size=16, color=navy)
    set_text(
        find_shape(slide, "TextBox 25"),
        "MongoDB · artifact storage · audit logs · Docker",
        size=13,
        color=slate,
    )

    # Dev tools — row 3 right column (aligned with Data & deployment row)
    dev_left = 14259240  # same column as API Gateway / AI Services boxes
    dev_top = 7548480
    dev = find_shape(slide, "ArchDevTools")
    if dev is None:
        dev = slide.shapes.add_textbox(dev_left, dev_top, Inches(3.2), Inches(1.2))
        dev.name = "ArchDevTools"
    else:
        dev.left = dev_left
        dev.top = dev_top
        dev.width = Inches(3.2)
        dev.height = Inches(1.2)
    set_text(
        dev,
        "Development tools\nGit · Docker · Cursor IDE\n(AI-assisted coding — not deployed)",
        size=12,
        color=slate,
    )
    for i, p in enumerate(dev.text_frame.paragraphs):
        if i == 0:
            p.font.bold = True
            p.font.color.rgb = navy
            p.font.size = Pt(14)

    # Speaker notes (oral French paragraph — not on slide)
    notes = slide.notes_slide.notes_text_frame
    notes.text = (
        "Architecture déployée : React → API Gateway NestJS → Identity Service + microservices IA "
        "(OCR, Face, Liveness, Decision Engine) → MongoDB. Docker Compose pour le déploiement. "
        "Cursor est l'IDE assistée utilisée pour le développement — ce n'est pas un composant runtime."
    )


def main():
    if not PPT.exists():
        raise SystemExit(f"File not found: {PPT}")

    prs = Presentation(str(PPT))
    if len(prs.slides) <= SLIDE_INDEX:
        raise SystemExit("Slide 11 not found")

    patch_slide11(prs.slides[SLIDE_INDEX])
    prs.save(str(PPT))
    print(f"Updated slide 11 only: {PPT}")


if __name__ == "__main__":
    main()
