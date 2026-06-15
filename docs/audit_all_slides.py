from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

for label, path in [
    ("FINAL", Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_final.pptx")),
    ("SOURCE", Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx (1).pptx")),
    ("BACKUP", Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx")),
]:
    if not path.exists():
        print(f"\n=== {label}: MISSING {path} ===")
        continue
    prs = Presentation(str(path))
    print(f"\n=== {label}: {path.name} — {len(prs.slides)} slides ===")
    for i, slide in enumerate(prs.slides, 1):
        lines = []
        for sh in slide.shapes:
            if sh.has_text_frame:
                t = sh.text_frame.text.strip().replace("\n", " | ")
                if t and not (t.isdigit() and len(t) <= 2):
                    lines.append(t[:90])
        title = lines[0] if lines else "(empty / diagram only)"
        extra = f" (+{len(lines)-1} text)" if len(lines) > 1 else ""
        print(f"  {i:2d}. {title}{extra}")
