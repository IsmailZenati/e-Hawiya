from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

paths = [
    r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx",
    r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised.pptx.pptx",
]


def walk(shapes, d=0):
    for sh in shapes:
        if sh.has_text_frame:
            t = sh.text_frame.text.strip()
            if t and not (t.isdigit() and len(t) <= 2):
                print(f"  [{sh.name}] {t.replace(chr(10), ' | ')}")
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            walk(sh.shapes, d + 1)


for path in paths:
    try:
        prs = Presentation(path)
    except Exception as e:
        print(path, e)
        continue
    print("FILE:", path)
    for si in [13, 14]:
        print(f"--- slide {si} ---")
        walk(prs.slides[si - 1].shapes)
    print()
