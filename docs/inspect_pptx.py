"""Inspect presentation structure, layouts, images, and text."""
from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx (1).pptx")
prs = Presentation(str(path))

print(f"Slides: {len(prs.slides)}")
print(f"Slide size: {prs.slide_width/914400:.1f} x {prs.slide_height/914400:.1f} in")
print(f"Layouts: {len(prs.slide_layouts)}")
for i, ly in enumerate(prs.slide_layouts):
    print(f"  layout[{i}]: {ly.name}")

for i, slide in enumerate(prs.slides, 1):
    texts, pics, groups, other = [], [], [], []
    for sh in slide.shapes:
        if sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
            pics.append(sh.name)
        elif sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            groups.append(sh.name)
        elif sh.has_text_frame and sh.text_frame.text.strip():
            t = sh.text_frame.text.strip().replace("\n", " | ")[:100]
            texts.append(f"{sh.name}: {t}")
        else:
            other.append(sh.name)
    print(f"\n--- SLIDE {i} ---")
    if texts:
        print("  TEXT:")
        for t in texts[:8]:
            print(f"    {t}")
        if len(texts) > 8:
            print(f"    ... +{len(texts)-8} more")
    if pics:
        print(f"  PICTURES: {pics}")
    if groups:
        print(f"  GROUPS: {groups[:5]}")
    notes = slide.notes_slide.notes_text_frame.text.strip() if slide.has_notes_slide else ""
    if notes:
        print(f"  NOTES: {notes[:120]}...")
