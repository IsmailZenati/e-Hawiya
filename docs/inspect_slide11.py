from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx"
prs = Presentation(path)
slide = prs.slides[10]


def walk(shapes, d=0):
    for sh in shapes:
        if sh.has_text_frame:
            t = sh.text_frame.text.replace("\n", " | ")
            indent = "  " * d
            print(f"{indent}[{sh.name}] top={sh.top} left={sh.left} | {t}")
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            walk(sh.shapes, d + 1)


walk(slide.shapes)
