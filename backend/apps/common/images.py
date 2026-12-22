from io import BytesIO
from pathlib import Path
from django.core.files.base import ContentFile
from PIL import Image, ImageOps


def optimize_image_to_webp(uploaded_file, max_width: int = 1600, quality: int = 82) -> ContentFile:
    """Resize large uploads and convert to WebP to save single-VPS disk and bandwidth."""
    uploaded_file.seek(0)
    with Image.open(uploaded_file) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        if img.width > max_width:
            ratio = max_width / float(img.width)
            new_height = max(1, int(img.height * ratio))
            img = img.resize((max_width, new_height), Image.Resampling.LANCZOS)

        buffer = BytesIO()
        img.save(buffer, format="WEBP", quality=quality, method=6)
        stem = Path(getattr(uploaded_file, "name", "image")).stem
        return ContentFile(buffer.getvalue(), name=f"{stem}.webp")
