"""Full slide-by-slide dump for review."""
from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = Path(r"C:\Users\Ismail Zenati\Downloads\presentation_E-Hawiya.pptx.pptx")
if not path.exists():
    raise SystemExit(f"Not found: {path}")

prs = Presentation(str(path))
print(f"FILE: {path.name}")
print(f"SLIDES: {len(prs.slides)}")
print(f"SIZE: {prs.slide_width/914400:.1f} x {prs.slide_height/914400:.1f} in\n")

for i, slide in enumerate(prs.slides, 1):
    texts, pics, groups = [], 0, 0
    for sh in slide.shapes:
        if sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
            pics += 1
        elif sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            groups += 1
        if sh.has_text_frame:
            t = sh.text_frame.text.strip()
            if t:
                texts.append(t)
    notes = ""
    if slide.has_notes_slide:
        notes = slide.notes_slide.notes_text_frame.text.strip()

    print("=" * 70)
    print(f"SLIDE {i}")
    print(f"  Pictures: {pics} | Groups: {groups}")
    print("-" * 70)
    for j, t in enumerate(texts, 1):
        print(f"  [{j}] {t}")
        print()
    if notes:
        print("  NOTES:")
        print(f"  {notes[:500]}")
        if len(notes) > 500:
            print("  ...")
    print()
