"""
Script kiểm tra chuẩn Chrome Web Store và đóng gói file .zip sạch sẽ để upload lên Store.
Cách chạy: python scripts/build_zip.py
"""

import json
import os
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"

# Chỉ đưa các file/thư mục runtime cần thiết vào gói Extension Store
INCLUDE_FILES = [
    "manifest.json",
    "background.js",
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "icons/icon128.png",
    "shared/banks.js",
    "shared/utils.js",
    "popup/popup.html",
    "popup/popup.css",
    "popup/popup.js",
    "options/options.html",
    "options/options.css",
    "options/options.js",
]


def validate_store_readiness():
    manifest_path = ROOT / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    assert manifest.get("manifest_version") == 3, "Manifest phải là version 3"
    desc = manifest.get("description", "")
    assert 0 < len(desc) <= 132, f"Description vượt quá 132 ký tự ({len(desc)})"

    # Kiểm tra toàn bộ file trong INCLUDE_FILES đều tồn tại
    for rel in INCLUDE_FILES:
        p = ROOT / rel
        if not p.is_file():
            raise FileNotFoundError(f"Thiếu file bắt buộc: {rel}")

    # Quét tĩnh các vi phạm chính sách MV3 phổ biến (eval, remote script)
    for rel in INCLUDE_FILES:
        if rel.endswith((".js", ".html")):
            content = (ROOT / rel).read_text(encoding="utf-8")
            if re.search(r"\beval\s*\(|\bnew\s+Function\s*\(", content):
                raise ValueError(f"Phát hiện eval/new Function bị cấm trên Store trong {rel}")
            if rel.endswith(".html") and re.search(r"<script[^>]+src=['\"]https?://", content, re.I):
                raise ValueError(f"Phát hiện remote script bị cấm trong {rel}")

    return manifest


def build_zip():
    manifest = validate_store_readiness()
    version = manifest["version"]
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    zip_name = f"QuickQR-Bank-v{version}.zip"
    zip_path = DIST_DIR / zip_name

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for rel in INCLUDE_FILES:
            full_path = ROOT / rel
            # Chuẩn hóa dấu gạch chéo xuôi '/' trong gói ZIP
            zf.write(full_path, arcname=rel.replace(os.sep, "/"))

    print(f"[OK] Validation passed (description={len(manifest['description'])}/132 chars)")
    print(f"[OK] Created Store package: {zip_path} ({zip_path.stat().st_size} bytes)")
    with zipfile.ZipFile(zip_path, "r") as zf:
        print("[OK] Package contents:")
        for info in zf.infolist():
            print(f"   - {info.filename} ({info.file_size} B)")


if __name__ == "__main__":
    build_zip()
