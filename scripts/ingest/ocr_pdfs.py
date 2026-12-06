import argparse
import json
import time
from pathlib import Path

import pypdfium2 as pdfium
from rapidocr_onnxruntime import RapidOCR

CHAPTER_SLIDES = [
    ("chuong-1", "CHUONG I - NHAP MON CNXHKH.pdf"),
    ("chuong-2", "CHUONG II - SMLS CUA GCCN.pdf"),
    ("chuong-3", "CHUONG III - CNXH VA THOI KY QUA DO LEN CNXH O VN.pdf"),
    ("chuong-4", "CHUONG IV - DAN CHU XHCN VA NHA NUOC XHCN.pptx.pdf"),
    ("chuong-5", "CHUONG V - CO CAU XH-GC VA LIEN MINH GC, TANG LOP TRONG TKQĐ LEN CNXH.pdf"),
    ("chuong-6", "CHUONG VI - VAN DE DAN TOC VA TON GIAO TRONG TKQĐ LEN CNXH.pdf"),
    ("chuong-7", "CHUONG VII - VAN DE GIA DINH TRONG TKQĐ LEN CNXH.pdf"),
]


def ocr_pdf_pages(ocr: RapidOCR, pdf_path: Path, page_indices: list[int], scale: float = 1.6) -> list[dict]:
    pdf = pdfium.PdfDocument(str(pdf_path))
    results = []
    for idx in page_indices:
        if idx < 0 or idx >= len(pdf):
            continue
        page = pdf[idx]
        bitmap = page.render(scale=scale)
        np_img = bitmap.to_numpy()
        res, _ = ocr(np_img)
        lines = [item[1].strip() for item in (res or []) if len(item) >= 2 and item[1].strip()]
        results.append({"page": idx + 1, "text": "\n".join(lines), "line_count": len(lines)})
    pdf.close()
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true", help="Test OCR on 2 sample pages")
    parser.add_argument("--chapters", nargs="*", help="Specific chapter IDs like chuong-1 chuong-5")
    parser.add_argument("--textbook-toc", action="store_true", help="Also OCR textbook TOC pages 1-8 and key chapter heads")
    args = parser.parse_args()

    ocr = RapidOCR()
    out_dir = Path("scripts/ingest/extracted")
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.test:
        samples = [
            (Path("CHUONG I - NHAP MON CNXHKH.pdf"), [1, 4]),
            (Path("CHUONG V - CO CAU XH-GC VA LIEN MINH GC, TANG LOP TRONG TKQĐ LEN CNXH.pdf"), [2]),
        ]
        for p, pages in samples:
            t0 = time.time()
            res = ocr_pdf_pages(ocr, p, pages, scale=1.6)
            dt = time.time() - t0
            print(f"TEST {p.name} pages={[x+1 for x in pages]} took {dt:.1f}s")
            for r in res:
                sample_lines = r["text"].splitlines()[:6]
                print(f"  Page {r['page']} ({r['line_count']} lines): {sample_lines}")
        return

    stats = []
    target_chapters = set(args.chapters) if args.chapters else {c for c, _ in CHAPTER_SLIDES}
    for cid, fname in CHAPTER_SLIDES:
        if cid not in target_chapters:
            continue
        p = Path(fname)
        if not p.exists():
            alt = Path("source_docs/SP1035 - CNXHKH/Slide Bài Giảng (Thầy Re)") / fname
            p = alt if alt.exists() else p
        pdf = pdfium.PdfDocument(str(p))
        n_pages = len(pdf)
        pdf.close()

        t0 = time.time()
        pages_res = ocr_pdf_pages(ocr, p, list(range(n_pages)), scale=1.5)
        dt = time.time() - t0
        out_txt = out_dir / f"ocr_{cid}.txt"
        content = "\n\n".join(f"=== PAGE {r['page']} ===\n{r['text']}" for r in pages_res)
        out_txt.write_text(content, encoding="utf-8")
        total_chars = sum(len(r["text"]) for r in pages_res)
        non_empty = sum(1 for r in pages_res if r["line_count"] > 0)
        entry = {
            "chapterId": cid,
            "source_file": fname,
            "pages": n_pages,
            "non_empty_pages": non_empty,
            "total_chars": total_chars,
            "elapsed_sec": round(dt, 1),
            "output_file": str(out_txt),
        }
        stats.append(entry)
        print(f"OCR {cid}: {non_empty}/{n_pages} pages, {total_chars} chars in {dt:.1f}s -> {out_txt}")

    if args.textbook_toc:
        tb = Path("2. GIÁO TRÌNH CHỦ NGHĨA XÃ HỘI KHOA HỌC (K-2021).pdf")
        if tb.exists():
            # OCR pages 1-10 (TOC/intro)
            pages_res = ocr_pdf_pages(ocr, tb, list(range(0, 10)), scale=1.5)
            out_tb = out_dir / "ocr_textbook_toc.txt"
            out_tb.write_text("\n\n".join(f"=== PAGE {r['page']} ===\n{r['text']}" for r in pages_res), encoding="utf-8")
            print(f"OCR textbook TOC (pages 1-10): {sum(len(r['text']) for r in pages_res)} chars -> {out_tb}")

    (out_dir / "ocr_manifest.json").write_text(json.dumps(stats, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
