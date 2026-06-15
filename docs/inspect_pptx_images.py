import re
import zipfile
from pathlib import Path

p = Path(r"C:\Users\Ismail Zenati\Downloads\presentation_E-Hawiya.pptx")
with zipfile.ZipFile(p) as z:
    for i in range(1, 25):
        name = f"ppt/slides/slide{i}.xml"
        if name not in z.namelist():
            continue
        xml = z.read(name).decode("utf-8", errors="ignore")
        pics = len(re.findall(r"pic:pic", xml))
        rel = f"ppt/slides/_rels/slide{i}.xml.rels"
        media = 0
        if rel in z.namelist():
            relxml = z.read(rel).decode("utf-8", errors="ignore")
            media = sum(1 for t in re.findall(r'Target="([^"]+)"', relxml) if "media" in t)
        print(f"Slide {i}: pictures={pics}, media_refs={media}")
