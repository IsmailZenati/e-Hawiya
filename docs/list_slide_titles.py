from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

p = Presentation(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx")

for i, s in enumerate(p.slides, 1):
    texts = []

    def w(shapes):
        for x in shapes:
            if x.has_text_frame and x.text_frame.text.strip():
                texts.append(x.text_frame.text.split("\n")[0][:55])
            if x.shape_type == MSO_SHAPE_TYPE.GROUP:
                w(x.shapes)

    w(s.shapes)
    print(f"{i:2d}: {texts[0] if texts else '(diagram / video)'}")
