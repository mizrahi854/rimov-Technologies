"""Text and layout of a PDF as JSON, for the agreement e2e test. Usage: python3 -I pdf_text.py file.pdf"""
import json
import sys

import pymupdf

doc = pymupdf.open(sys.argv[1])
pages = []
for i, page in enumerate(doc):
    blocks = [{"y0": b[1], "y1": b[3], "text": b[4]} for b in page.get_text("blocks")]
    pages.append({"page": i + 1, "height": page.rect.height, "text": page.get_text(), "blocks": blocks})
print(json.dumps(pages, ensure_ascii=False))
