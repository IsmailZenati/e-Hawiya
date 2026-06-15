"""Follow-up fixes after main restructure."""
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx")
NAVY = RGBColor(0x0F, 0x3B, 0x63)
SLATE = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x64, 0x74, 0x8B)


def walk(shapes):
    for sh in shapes:
        yield sh
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from walk(sh.shapes)


def find_contains(slide, needle: str):
    n = needle.lower()
    for sh in walk(slide.shapes):
        if sh.has_text_frame and n in sh.text_frame.text.lower():
            return sh
    return None


def set_text(shape, text, bold=None, size=None, color=None):
    if not shape or not shape.has_text_frame:
        return
    tf = shape.text_frame
    lines = text.split("\n")
    tf.paragraphs[0].text = lines[0]
    for line in lines[1:]:
        tf.add_paragraph().text = line
    while len(tf.paragraphs) > len(lines):
        el = tf.paragraphs[-1]._p
        el.getparent().remove(el)
    for p in tf.paragraphs:
        for r in p.runs:
            if bold is not None:
                r.font.bold = bold
            if size:
                r.font.size = Pt(size)
            if color:
                r.font.color.rgb = color


def main():
    prs = Presentation(str(PPT))

    # Slide 2 — plan synthétique (titres principaux)
    plan_slide = prs.slides[1]
    if not find_contains(plan_slide, "6. Analyse des besoins (BF"):
        box = plan_slide.shapes.add_textbox(Inches(1.0), Inches(1.4), Inches(8.5), Inches(5.2))
    else:
        box = find_contains(plan_slide, "6. Analyse des besoins (BF")
        if box and box.has_text_frame:
            box = box  # reuse
        else:
            box = plan_slide.shapes.add_textbox(Inches(1.0), Inches(1.4), Inches(8.5), Inches(5.2))
    # always write fresh plan block
    if find_contains(plan_slide, "1. Introduction\n"):
        box = find_contains(plan_slide, "1. Introduction")
    else:
        box = plan_slide.shapes.add_textbox(Inches(1.0), Inches(1.4), Inches(8.5), Inches(5.2))
    set_text(
        box,
        "1. Introduction\n"
        "2. Étude préliminaire\n"
        "3. Problématique\n"
        "4. Analyse de l'existant\n"
        "5. Solution proposée\n"
        "6. Analyse des besoins (BF · BNF · Acteurs)\n"
        "7. Conception (diagrammes UML)\n"
        "8. Méthodologie\n"
        "9. Architecture et technologies\n"
        "10. Démonstration\n"
        "11. Perspectives · Conclusion",
        size=18,
        color=SLATE,
    )

    # Slide 5 — remove leftover English pillars
    prob = prs.slides[4]
    for needle in ("Security Without", "Accuracy at Scale", "Operational Feasibility", "Resist fraud", "High precision", "Integrable without"):
        sh = find_contains(prob, needle)
        if sh:
            set_text(sh, "")

    # Slide 11 — acteurs title
    act = prs.slides[10]
    if not find_contains(act, "Acteurs du système"):
        box = act.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(6), Inches(0.6))
        set_text(box, "Acteurs", bold=True, size=28, color=NAVY)

    # Slide 20 — demo (may have lost title in reorder)
    demo = prs.slides[19]
    if not find_contains(demo, "Démonstration"):
        box = demo.shapes.add_textbox(Inches(0.8), Inches(0.5), Inches(8), Inches(0.6))
        set_text(box, "Démonstration", bold=True, size=28, color=NAVY)
    set_text(find_contains(demo, "Live walkthrough"), "Parcours : login → capture → IA → décision → audit", size=13, color=SLATE)

    # Slide 21 — perspectives title
    persp = prs.slides[20]
    if find_contains(persp, "Perspectives d'évolution"):
        pass
    else:
        box = persp.shapes.add_textbox(Inches(0.7), Inches(0.4), Inches(8), Inches(0.6))
        set_text(box, "Perspectives", bold=True, size=28, color=NAVY)

    # Slide 22 — conclusion French
    conc = prs.slides[21]
    set_text(find_contains(conc, "Where We Stand"), "Bilan du stage", bold=True, size=14, color=NAVY)
    set_text(
        find_contains(conc, "Core architecture") or find_contains(conc, "Prototype fonctionnel"),
        "Prototype opérationnel : parcours complet, IA intégrée, portail staff",
        size=12,
        color=SLATE,
    )
    set_text(find_contains(conc, "Platform Value") or find_contains(conc, "Apport pour"), "Valeur pour la CNI", bold=True, size=14, color=NAVY)
    for en, fr in [
        ("Faster processing", "Vérification plus rapide"),
        ("Consistent AI", "Décisions cohérentes"),
        ("Full audit trail", "Traçabilité complète"),
        ("Stronger fraud", "Meilleure résistance à la fraude"),
    ]:
        sh = find_contains(conc, en)
        if sh:
            set_text(sh, fr, size=12, color=SLATE)

    prs.save(str(PPT))
    print("Fix2 applied:", PPT)


if __name__ == "__main__":
    main()
