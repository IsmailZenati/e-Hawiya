"""Full audit of every shape on every slide."""
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

path = r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx"
prs = Presentation(path)


def walk(shapes, depth=0):
    for sh in shapes:
        info = {"name": sh.name, "depth": depth}
        if sh.has_text_frame:
            t = sh.text_frame.text.strip()
            if t:
                info["text"] = t.replace("\n", " | ")[:120]
                info["top"] = sh.top
                info["left"] = sh.left
                info["w"] = sh.width
                info["h"] = sh.height
                yield info
        if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from walk(sh.shapes, depth + 1)


for i, slide in enumerate(prs.slides, 1):
    items = list(walk(slide.shapes))
    if not items:
        print(f"\n=== SLIDE {i}: (no text) ===")
        continue
    print(f"\n=== SLIDE {i} ({len(items)} text shapes) ===")
    for it in items:
        print(f"  d{it['depth']} [{it['name']}] y={it.get('top',0)//914400}in x={it.get('left',0)//914400}in | {it.get('text','')}")
