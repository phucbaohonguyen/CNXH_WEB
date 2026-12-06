import os
import json
from pathlib import Path

try:
    import gdown
except ImportError:
    gdown = None

DRIVE_URL = "https://drive.google.com/drive/folders/1xHHfrFjHyJ2gOVoz4RmjFSA3FGQtCiof"

def main():
    Path("source_docs").mkdir(parents=True, exist_ok=True)
    status = {"drive_success": False, "drive_error": None, "downloaded_files": [], "local_files": []}

    if gdown is not None:
        for attempt in range(1, 3):
            try:
                print(f"Attempt {attempt}: Downloading Google Drive folder into source_docs/...")
                files = gdown.download_folder(
                    DRIVE_URL,
                    output="source_docs",
                    quiet=False,
                    use_cookies=False,
                )
                status["drive_success"] = True
                if files:
                    status["downloaded_files"] = [str(f) for f in files]
                break
            except Exception as e:
                status["drive_error"] = str(e)
                print(f"Attempt {attempt} failed: {e}")
    else:
        status["drive_error"] = "gdown not installed"

    # Inventory source_docs and root
    exts = {".pdf", ".docx", ".doc", ".txt", ".md"}
    seen = {}

    for root_dir, _, filenames in os.walk("source_docs"):
        for fn in filenames:
            p = Path(root_dir) / fn
            if p.suffix.lower() in exts:
                st = p.stat()
                key = (fn.lower(), st.st_size)
                seen[key] = {"name": fn, "path": str(p), "size": st.st_size, "origin": "source_docs"}

    for p in Path(".").iterdir():
        if p.is_file() and p.suffix.lower() in exts:
            st = p.stat()
            key = (p.name.lower(), st.st_size)
            if key in seen:
                seen[key]["duplicate_in_root"] = str(p)
            else:
                seen[key] = {"name": p.name, "path": str(p), "size": st.st_size, "origin": "root"}

    status["inventory"] = sorted(seen.values(), key=lambda x: (x["origin"], x["name"]))
    Path("scripts/ingest").mkdir(parents=True, exist_ok=True)
    Path("scripts/ingest/source_inventory.json").write_text(
        json.dumps(status, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"Drive success: {status['drive_success']}, Total unique files: {len(status['inventory'])}")
    for item in status["inventory"]:
        print(f"  [{item['origin']}] {item['path']} ({item['size']} bytes)")

if __name__ == "__main__":
    main()
