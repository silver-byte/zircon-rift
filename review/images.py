"""Decode the complete, untouched browser captures and check the racing image caps."""
from pathlib import Path
import sys

from PIL import Image, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = False
for capture in sorted(Path(sys.argv[1]).iterdir()):
    with Image.open(capture) as image:
        image.verify()
    with Image.open(capture) as image:
        image.load()
        width, height = image.size
        size = capture.stat().st_size
        assert image.format in ('JPEG', 'PNG'), capture
        assert min(width, height) >= 480 and max(width, height) <= 1280, capture
        assert size <= 256 * 1024, capture
        print(f'{capture.name}  {width}×{height}  {size:,} bytes  {image.format}')
