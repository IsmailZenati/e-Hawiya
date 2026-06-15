from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

prs = Presentation(str(Path(__file__).parent / "Ehawiya_presentation_final.pptx"))
slide = prs.slides[1]

def walk(shapes, d=0):
    for sh in shapes:
        if sh.has_text_frame and sh.text_frame.text.strip():
            print(f"{'  '*d}{sh.name}: {repr(sh.text_frame.text.strip()[:60])}")
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            walk(sh.shapes, d+1)

walk(slide.shapes)
