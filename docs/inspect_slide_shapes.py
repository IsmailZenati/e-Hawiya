from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx (1).pptx")
prs = Presentation(str(path))

def walk(shapes, prefix=""):
    for sh in shapes:
        info = f"{prefix}{sh.name} type={sh.shape_type}"
        if sh.has_text_frame:
            info += f" text={repr(sh.text_frame.text[:80])}"
        print(info)
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            walk(sh.shapes, prefix + "  ")

for idx in [2, 21, 22, 11]:
    print(f"\n===== SLIDE {idx+1} =====")
    walk(prs.slides[idx].shapes)
