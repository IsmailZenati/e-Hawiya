from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = Path(r"C:\Users\Ismail Zenati\Desktop\Pfe Project\docs\Ehawiya_presentation_final.pptx")
prs = Presentation(str(path))
print(f"Slides: {len(prs.slides)}\n")

for i, slide in enumerate(prs.slides, 1):
    titles = []
    pics = 0
    for sh in slide.shapes:
        if sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
            pics += 1
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            pics += 1  # diagram groups
        if sh.has_text_frame:
            t = sh.text_frame.text.strip().split("\n")[0][:70]
            if t and len(t) > 2 and not t.isdigit():
                titles.append(t)
    notes = slide.notes_slide.notes_text_frame.text.strip()[:80] if slide.has_notes_slide else ""
    print(f"Slide {i}: {titles[0] if titles else '(no title)'}")
    print(f"  shapes w/graphics: {pics} | notes: {'yes' if notes else 'no'}")
    if len(titles) > 1:
        print(f"  + {len(titles)-1} more text blocks")
