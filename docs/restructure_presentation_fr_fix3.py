from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE_TYPE

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx")
NAVY = RGBColor(0x0F, 0x3B, 0x63)


def add_title(slide, text: str):
    # Remove prior auto-title if any
    for sh in list(slide.shapes):
        if sh.name in ("SlideTitle", "SlideTitleFix"):
            sp = sh._element
            sp.getparent().remove(sp)
    box = slide.shapes.add_textbox(Inches(0.75), Inches(0.45), Inches(10), Inches(0.65))
    box.name = "SlideTitleFix"
    tf = box.text_frame
    tf.text = text
    tf.paragraphs[0].font.bold = True
    tf.paragraphs[0].font.size = Pt(28)
    tf.paragraphs[0].font.color.rgb = NAVY


def main():
    prs = Presentation(str(PPT))
    add_title(prs.slides[10], "Acteurs")
    add_title(prs.slides[19], "Démonstration")
    add_title(prs.slides[20], "Perspectives d'évolution")
    prs.save(str(PPT))
    print("Titles fixed on slides 11, 20, 21")


if __name__ == "__main__":
    main()
