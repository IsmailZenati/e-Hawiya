from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx"
prs = Presentation(path)


def walk(shapes):
    for sh in shapes:
        if sh.has_text_frame:
            t = sh.text_frame.text.strip()
            if t:
                yield sh.name, t
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from walk(sh.shapes)


for i, slide in enumerate(prs.slides, 1):
    print(f"\n=== SLIDE {i} ===")
    for name, t in walk(slide.shapes):
        short = t.replace("\n", " | ")
        if len(short) > 110:
            short = short[:110] + "…"
        print(f"  [{name}] {short}")
