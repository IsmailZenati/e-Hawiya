from pathlib import Path
from pptx import Presentation

path = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx (1).pptx")
prs = Presentation(str(path))

for idx in [12, 13, 14]:
    slide = prs.slides[idx]
    print(f"\n--- slide {idx+1} ---")
    for sh in slide.shapes:
        if sh.has_text_frame and sh.name.startswith("TextBox"):
            print(f"  {sh.name}: top={sh.top//914400}in left={sh.left//914400}in w={sh.width//914400}in h={sh.height//914400}in | {sh.text[:50]}")
