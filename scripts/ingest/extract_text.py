import json
import re
import unicodedata
from pathlib import Path

import fitz  # PyMuPDF

try:
    import docx
except ImportError:
    docx = None

try:
    from pptx import Presentation
except ImportError:
    Presentation = None


def safe_slug(name: str) -> str:
    nfkd = unicodedata.normalize("NFKD", name)
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
    ascii_str = ascii_str.replace("đ", "d").replace("Đ", "D")
    slug = re.sub(r"[^a-zA-Z0-9._-]+", "_", ascii_str).strip("_")
    return slug[:80]


def detect_mcq_stats(text: str) -> dict:
    cau_matches = re.findall(r"(?im)^\s*(?:Câu|Question)\s+\d+[\.:)]?", text)
    numbered_matches = re.findall(r"(?m)^\s*\d{1,3}[\.:)]\s+\S+", text)
    option_a = re.findall(r"(?m)^\s*[Aa][\.:)]\s+", text)
    option_b = re.findall(r"(?m)^\s*[Bb][\.:)]\s+", text)
    option_c = re.findall(r"(?m)^\s*[Cc][\.:)]\s+", text)
    option_d = re.findall(r"(?m)^\s*[Dd][\.:)]\s+", text)
    inline_abcd = re.findall(r"(?m)\bA\.\s+.+\bB\.\s+", text)
    answer_key_hits = re.findall(r"(?i)(?:đáp án|answer|key|chọn)\s*[:\-]?\s*[A-D]\b", text)
    return {
        "cau_headers": len(cau_matches),
        "numbered_lines": len(numbered_matches),
        "option_a_lines": len(option_a),
        "option_b_lines": len(option_b),
        "option_c_lines": len(option_c),
        "option_d_lines": len(option_d),
        "inline_abcd": len(inline_abcd),
        "answer_key_hits": len(answer_key_hits),
    }


def extract_pdf(path: Path, out_txt: Path) -> dict:
    doc = fitz.open(path)
    pages_text = []
    empty_pages = []
    low_text_pages = []
    total_chars = 0
    for idx, page in enumerate(doc, start=1):
        txt = (page.get_text("text") or "").strip()
        chars = len(txt)
        total_chars += chars
        if chars == 0:
            empty_pages.append(idx)
        elif chars < 30:
            low_text_pages.append(idx)
        pages_text.append(f"=== PAGE {idx} ===\n{txt}\n")

    full_text = "\n".join(pages_text)
    out_txt.write_text(full_text, encoding="utf-8")
    page_count = len(doc)
    doc.close()

    mcq = detect_mcq_stats(full_text)
    return {
        "pages": page_count,
        "total_chars": total_chars,
        "avg_chars_per_page": round(total_chars / page_count, 1) if page_count else 0,
        "empty_pages_count": len(empty_pages),
        "low_text_pages_count": len(low_text_pages),
        "readable": (page_count - len(empty_pages)) > 0 and total_chars > 100,
        "mcq_stats": mcq,
    }


def run_style_markers(paragraph) -> str:
    """Annotate highlighted/colored/bold runs inside docx paragraphs so answer cues aren't lost."""
    pieces = []
    for r in paragraph.runs:
        t = r.text
        if not t:
            continue
        color = None
        try:
            if r.font.color and r.font.color.rgb:
                color = str(r.font.color.rgb)
        except Exception:
            pass
        hl = None
        try:
            if r.font.highlight_color:
                hl = str(r.font.highlight_color)
        except Exception:
            pass
        tags = []
        if r.bold:
            tags.append("B")
        if r.underline:
            tags.append("U")
        if color and color not in ("000000", "auto", "None"):
            tags.append(f"C:{color}")
        if hl:
            tags.append(f"HL:{hl}")
        if tags:
            pieces.append(f"[{','.join(tags)}]{t}[/]")
        else:
            pieces.append(t)
    return "".join(pieces)


def extract_docx(path: Path, out_txt: Path) -> dict:
    if docx is None:
        return {"error": "python-docx not installed", "readable": False}
    d = docx.Document(str(path))
    parts = []
    styled_parts = []
    for p in d.paragraphs:
        if p.text.strip():
            parts.append(p.text)
            styled_parts.append(run_style_markers(p))
    for ti, table in enumerate(d.tables):
        parts.append(f"--- TABLE {ti+1} ---")
        styled_parts.append(f"--- TABLE {ti+1} ---")
        for row in table.rows:
            row_txt = " | ".join(cell.text.strip().replace("\n", " ") for cell in row.cells)
            parts.append(row_txt)
            styled_parts.append(row_txt)
    full_text = "\n".join(parts)
    out_txt.write_text(full_text, encoding="utf-8")
    out_styled = out_txt.with_name(out_txt.stem + "_styled.txt")
    out_styled.write_text("\n".join(styled_parts), encoding="utf-8")
    return {
        "pages": None,
        "total_chars": len(full_text),
        "readable": len(full_text) > 50,
        "styled_txt": str(out_styled),
        "mcq_stats": detect_mcq_stats(full_text),
    }


def extract_pptx(path: Path, out_txt: Path) -> dict:
    if Presentation is None:
        return {"error": "python-pptx not installed", "readable": False}
    prs = Presentation(str(path))
    slides_txt = []
    for idx, slide in enumerate(prs.slides, start=1):
        items = []
        for shape in slide.shapes:
            if shape.has_text_frame:
                items.append(shape.text_frame.text)
        slides_txt.append(f"=== SLIDE {idx} ===\n" + "\n".join(items))
    full_text = "\n".join(slides_txt)
    out_txt.write_text(full_text, encoding="utf-8")
    return {
        "pages": len(prs.slides),
        "total_chars": len(full_text),
        "readable": len(full_text) > 50,
        "mcq_stats": detect_mcq_stats(full_text),
    }


def main():
    inv_path = Path("scripts/ingest/source_inventory.json")
    inv = json.loads(inv_path.read_text(encoding="utf-8"))
    out_dir = Path("scripts/ingest/extracted")
    out_dir.mkdir(parents=True, exist_ok=True)

    manifest = {"files": [], "summary": {}}
    seen_sizes = set()

    for item in inv["inventory"]:
        src = Path(item["path"])
        # Skip Niên Giám Thống Kê multi-hundred-page statistical yearbooks from full text dump
        if "NGTK-" in src.name:
            manifest["files"].append({
                "source_name": item["name"],
                "source_path": item["path"],
                "origin": item["origin"],
                "size_bytes": item["size"],
                "skipped_reason": "statistical_yearbook_reference",
                "readable": False,
            })
            continue

        # Deduplicate identical textbook between root and source_docs
        if ("GIÁO TRÌNH" in src.name.upper() or "GIAO TRINH" in safe_slug(src.name).upper()) and item["size"] in seen_sizes:
            manifest["files"].append({
                "source_name": item["name"],
                "source_path": item["path"],
                "origin": item["origin"],
                "size_bytes": item["size"],
                "skipped_reason": "duplicate_by_size",
                "readable": False,
            })
            continue
        seen_sizes.add(item["size"])

        slug = safe_slug(src.stem) + ".txt"
        out_txt = out_dir / slug
        ext = src.suffix.lower()
        if ext == ".pdf":
            info = extract_pdf(src, out_txt)
        elif ext == ".docx":
            info = extract_docx(src, out_txt)
        elif ext == ".pptx":
            info = extract_pptx(src, out_txt)
        elif ext in {".txt", ".md"}:
            txt = src.read_text(encoding="utf-8", errors="replace")
            out_txt.write_text(txt, encoding="utf-8")
            info = {"pages": None, "total_chars": len(txt), "readable": len(txt) > 20, "mcq_stats": detect_mcq_stats(txt)}
        else:
            info = {"readable": False, "skipped": True}

        manifest["files"].append({
            "source_name": item["name"],
            "source_path": item["path"],
            "origin": item["origin"],
            "size_bytes": item["size"],
            "extracted_txt": str(out_txt),
            **info,
        })

    manifest["summary"] = {
        "total_files": len(manifest["files"]),
        "readable_files": sum(1 for f in manifest["files"] if f.get("readable")),
        "mcq_files": [
            f["source_name"]
            for f in manifest["files"]
            if (f.get("mcq_stats", {}).get("option_a_lines", 0) > 2
                or f.get("mcq_stats", {}).get("cau_headers", 0) > 2
                or f.get("mcq_stats", {}).get("inline_abcd", 0) > 2)
        ],
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print("Readable files:", manifest["summary"]["readable_files"], "/", manifest["summary"]["total_files"])
    print("MCQ files detected:", manifest["summary"]["mcq_files"])
    for f in manifest["files"]:
        if f.get("readable") or f.get("mcq_stats"):
            print(f" - {f['source_name']}: chars={f.get('total_chars')}, readable={f.get('readable')}, mcq={f.get('mcq_stats')}")


if __name__ == "__main__":
    main()
