import json
import re
import unicodedata
from pathlib import Path

import docx
import fitz

PDF_450 = Path("source_docs/SP1035 - CNXHKH/Trắc Nghiệm + Ôn Tập/Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf")
PDF_150 = Path("source_docs/SP1035 - CNXHKH/Trắc Nghiệm + Ôn Tập/Tuyển Tập - 150 Câu Hỏi Ngân Hàng Đề.pdf")
LMS_FILES = [
    ("Bài KTTN Số 1 (LMS).docx", [1, 2]),
    ("Bài KTTN Số 2 (LMS).docx", [3, 4, 5]),
    ("Bài KTTN Số 3 (LMS).docx", [6, 7]),
]


def norm_ws(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def norm_cmp(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    s = re.sub(r"[^\w\s]", "", s)
    return re.sub(r"\s+", " ", s).strip()


def parse_450_pdf() -> tuple[list[dict], list[dict]]:
    doc = fitz.open(PDF_450)
    pages_lines = []
    for pno, page in enumerate(doc, 1):
        lines = [l.rstrip() for l in page.get_text("text").splitlines()]
        cleaned = []
        for idx, l in enumerate(lines):
            ls = l.strip()
            if (idx == 0 or idx == len(lines) - 1) and ls == str(pno):
                continue
            # Fix inline "động Câu 29:" edge case
            l = re.sub(r"\s+(Câu\s+\d+\s*[:\.])", r"\n\1", l)
            cleaned.append(l)
        pages_lines.extend(cleaned)
    doc.close()

    full_text = "\n".join(pages_lines)
    chap_splits = list(re.finditer(r"(?m)^\s*CHƯƠNG\s+([1-7])\b.*$", full_text))
    questions = []
    excluded_tf = []

    for i, m in enumerate(chap_splits):
        ch_num = int(m.group(1))
        start = m.end()
        end = chap_splits[i + 1].start() if i + 1 < len(chap_splits) else len(full_text)
        chunk = full_text[start:end]

        key_match = re.search(rf"(?m)^\s*ĐÁP ÁN CHƯƠNG\s+{ch_num}\b", chunk)
        if key_match:
            body = chunk[: key_match.start()]
            key_text = chunk[key_match.end() :]
        else:
            body = chunk
            key_text = ""

        key_map = {}
        for km in re.finditer(r"Câu\s+(\d+)\s*\n\s*([A-D])\b", key_text):
            key_map[int(km.group(1))] = km.group(2)

        q_matches = list(re.finditer(r"(?m)^\s*Câu\s+(\d+)\s*[:\.]\s*", body))
        for qi, qm in enumerate(q_matches):
            q_num = int(qm.group(1))
            q_start = qm.end()
            q_end = q_matches[qi + 1].start() if qi + 1 < len(q_matches) else len(body)
            block = body[q_start:q_end].strip()

            opt_matches = list(re.finditer(r"(?m)^\s*([A-Da-d])\s*[\.:]\s*(?!Mác\b)", block))
            first_a = next((idx for idx, om in enumerate(opt_matches) if om.group(1).upper() == "A"), None)
            if first_a is not None and len(opt_matches) > 4:
                opt_matches = opt_matches[first_a:]
            if len(opt_matches) == 2:
                # Binary True/False (Đúng / Sai) question in source PDF
                excluded_tf.append({
                    "sourceFile": PDF_450.name,
                    "sourceChapter": ch_num,
                    "sourceIndex": q_num,
                    "question": norm_ws(block[: opt_matches[0].start()]),
                    "reason": "Câu hỏi Đúng/Sai (2 phương án), không tương thích định dạng trắc nghiệm 4 phương án A/B/C/D.",
                })
                continue

            if len(opt_matches) != 4:
                print(f"[WARN 450-PDF] Ch{ch_num} Q{q_num}: found {len(opt_matches)} options")
                continue

            first_opt_pos = opt_matches[0].start()
            q_text = norm_ws(block[:first_opt_pos])
            raw_letters = [om.group(1).upper() for om in opt_matches]
            opt_values = []
            for oi, om in enumerate(opt_matches):
                o_start = om.end()
                o_end = opt_matches[oi + 1].start() if oi + 1 < len(opt_matches) else len(block)
                opt_values.append(norm_ws(block[o_start:o_end]))

            ans = key_map.get(q_num)
            if sorted(raw_letters) == ["A", "B", "C", "D"]:
                # Map options by their printed letter (handles out-of-order A, C, B, D cleanly)
                opt_map = dict(zip(raw_letters, opt_values))
                questions.append({
                    "sourceFile": PDF_450.name,
                    "sourceChapter": ch_num,
                    "sourceIndex": q_num,
                    "question": q_text,
                    "options": {k: opt_map[k] for k in ("A", "B", "C", "D")},
                    "correctAnswer": ans,
                    "answerStatus": "verified" if ans in ("A", "B", "C", "D") else "missing",
                    "answerNote": None if ans in ("A", "B", "C", "D") else f"Không tìm thấy đáp án cho Câu {q_num} trong bảng ĐÁP ÁN CHƯƠNG {ch_num}.",
                    "sourceExplanation": None,
                    "sourceKeywords": [],
                })
            else:
                # Source PDF has duplicate option letter typo (e.g. A, B, A, C)
                questions.append({
                    "sourceFile": PDF_450.name,
                    "sourceChapter": ch_num,
                    "sourceIndex": q_num,
                    "question": q_text,
                    "options": dict(zip(["A", "B", "C", "D"], opt_values)),
                    "correctAnswer": None,
                    "answerStatus": "ambiguous",
                    "answerNote": f"File nguồn đánh nhãn lặp phương án ({', '.join(raw_letters)}) trong khi bảng đáp án ghi '{ans}'. Cần đối chiếu trực tiếp với giáo trình.",
                    "sourceExplanation": None,
                    "sourceKeywords": [],
                })
    return questions, excluded_tf


def parse_150_pdf() -> list[dict]:
    doc = fitz.open(PDF_150)
    lines_info = []
    for pno, page in enumerate(doc, 1):
        d = page.get_text("dict")
        for b in d.get("blocks", []):
            for l in b.get("lines", []):
                spans = l.get("spans", [])
                txt = "".join(s["text"] for s in spans).strip()
                if not txt:
                    continue
                non_space_spans = [s for s in spans if s["text"].strip()]
                bold_chars = sum(len(s["text"].strip()) for s in non_space_spans if ("Bold" in s.get("font", "") or (s.get("flags", 0) & 16)))
                total_chars = sum(len(s["text"].strip()) for s in non_space_spans)
                is_bold = total_chars > 0 and (bold_chars / total_chars) >= 0.5
                lines_info.append({"page": pno, "text": txt, "bold": is_bold})
    doc.close()

    questions = []
    cur_ch = 0
    cur_q = None
    cur_opt = None

    def flush_q():
        nonlocal cur_q
        if not cur_q:
            return
        q_text = norm_ws(" ".join(cur_q["q_lines"]))
        opts = {k: norm_ws(" ".join(cur_q["opts"][k])) for k in ("A", "B", "C", "D")}
        bold_opts = [k for k in ("A", "B", "C", "D") if cur_q["opt_bold"][k]]
        if len(bold_opts) == 1:
            ans = bold_opts[0]
            status = "verified"
            note = None
        elif len(bold_opts) == 0:
            ans = None
            status = "missing"
            note = f"Không có phương án in đậm trong {PDF_150.name}."
        else:
            ans = None
            status = "ambiguous"
            note = f"Có {len(bold_opts)} phương án in đậm ({', '.join(bold_opts)}) trong {PDF_150.name}."

        questions.append({
            "sourceFile": PDF_150.name,
            "sourceChapter": cur_q["ch"],
            "sourceIndex": cur_q["idx"],
            "question": q_text,
            "options": opts,
            "correctAnswer": ans,
            "answerStatus": status,
            "answerNote": note,
            "sourceExplanation": None,
            "sourceKeywords": [],
        })
        cur_q = None

    for item in lines_info:
        t = item["text"]
        cm = re.match(r"^CHƯƠNG\s+([1-7])\b", t)
        if cm:
            flush_q()
            cur_ch = int(cm.group(1))
            cur_opt = None
            continue
        qm = re.match(r"^Câu\s+(\d+)\s*[:\.]\s*(.*)$", t)
        if qm:
            flush_q()
            cur_q = {
                "ch": cur_ch,
                "idx": int(qm.group(1)),
                "q_lines": [qm.group(2)] if qm.group(2) else [],
                "opts": {k: [] for k in ("A", "B", "C", "D")},
                "opt_bold": {k: False for k in ("A", "B", "C", "D")},
            }
            cur_opt = None
            continue
        if cur_q is None:
            continue
        om = re.match(r"^([A-D])\s*[\.:]\s*(.*)$", t)
        if om:
            cur_opt = om.group(1)
            if om.group(2):
                cur_q["opts"][cur_opt].append(om.group(2))
            if item["bold"]:
                cur_q["opt_bold"][cur_opt] = True
        else:
            if cur_opt is None:
                cur_q["q_lines"].append(t)
            else:
                cur_q["opts"][cur_opt].append(t)
                if item["bold"]:
                    cur_q["opt_bold"][cur_opt] = True

    flush_q()
    return questions


def infer_lms_chapter(q_text: str, opts: dict, allowed_chapters: list[int]) -> int:
    if len(allowed_chapters) == 1:
        return allowed_chapters[0]
    q_low = q_text.lower()
    blob = (q_text + " " + " ".join(opts.values())).lower()
    # High-specificity topic overrides based on exact textbook chapter scope
    if 5 in allowed_chapters and ("cơ cấu xã hội" in q_low or "liên minh giai cấp" in q_low or "liên minh giữa giai cấp" in q_low):
        return 5
    if 3 in allowed_chapters and ("kinh tế thị trường định hướng xã hội chủ nghĩa" in q_low or "thời kỳ quá độ" in q_low and "cơ cấu" not in q_low and "dân chủ" not in q_low and "nhà nước" not in q_low):
        return 3
    scores = {ch: 0 for ch in allowed_chapters}
    kw_map = {
        1: ["không tưởng", "tuyên ngôn", "phương pháp luận", "đối tượng nghiên cứu", "tiền đề", "phát kiến", "chủ nghĩa xã hội khoa học", "c.mác", "ăngghen", "xanh ximông", "phuriê", "ô-oen", "owen"],
        2: ["giai cấp công nhân", "sứ mệnh lịch sử", "đại công nghiệp", "đảng cộng sản", "gccn", "bóc lột", "giá trị thặng dư", "trung lưu", "lao động"],
        3: ["thời kỳ quá độ", "quá độ", "bỏ qua chế độ", "chủ nghĩa xã hội", "đặc trưng", "hình thái kinh tế", "phương hướng xây dựng", "cương lĩnh xây dựng", "kinh tế thị trường"],
        4: ["dân chủ", "nhà nước", "pháp quyền", "quyền lực nhà nước", "công xã pari", "tam quyền phân lập", "lập pháp", "hành pháp", "tư pháp", "quốc hội", "bầu cử"],
        5: ["cơ cấu xã hội", "liên minh giai cấp", "tầng lớp", "nông dân", "trí thức", "doanh nhân", "thanh niên", "phụ nữ", "công - nông - trí"],
        6: ["dân tộc", "tôn giáo", "tín ngưỡng", "mê tín", "cương lĩnh dân tộc", "tự quyết", "liên hiệp công nhân", "54 dân tộc", "công giáo", "phật giáo"],
        7: ["gia đình", "hôn nhân", "vợ chồng", "con cái", "sinh đẻ", "tái sản xuất", "bình đẳng giới", "chức năng gia đình"],
    }
    for ch in allowed_chapters:
        for kw in kw_map.get(ch, []):
            if kw in q_low:
                scores[ch] += 2
            if kw in blob:
                scores[ch] += 1
    return max(allowed_chapters, key=lambda c: (scores[c], -c))


def parse_lms_docx() -> list[dict]:
    base = Path("source_docs/SP1035 - CNXHKH/Trắc Nghiệm + Ôn Tập")
    questions = []
    for fname, allowed_chs in LMS_FILES:
        doc = docx.Document(str(base / fname))
        cur_q = None
        in_explain = False

        def flush_lms():
            nonlocal cur_q
            if not cur_q:
                return
            q_text = norm_ws(" ".join(cur_q["q_lines"]))
            opts = {k: norm_ws(" ".join(cur_q["opts"][k])) for k in ("A", "B", "C", "D")}
            reds = [k for k in ("A", "B", "C", "D") if cur_q["opt_red"][k]]
            if len(reds) == 1:
                ans = reds[0]
                status = "verified"
                note = None
            elif len(reds) == 0:
                ans = None
                status = "missing"
                note = f"Không có phương án tô màu đỏ trong {fname}."
            else:
                ans = None
                status = "ambiguous"
                note = f"Nhiều hơn một phương án tô màu đỏ ({', '.join(reds)}) trong {fname}."

            ch = infer_lms_chapter(q_text, opts, allowed_chs)
            kws = []
            for h in cur_q["highlights"]:
                h_clean = norm_ws(h).strip(".,;:?!")
                if h_clean and h_clean not in kws and len(h_clean) >= 2:
                    kws.append(h_clean)

            questions.append({
                "sourceFile": fname,
                "sourceChapter": ch,
                "sourceIndex": cur_q["idx"],
                "question": q_text,
                "options": opts,
                "correctAnswer": ans,
                "answerStatus": status,
                "answerNote": note,
                "sourceExplanation": norm_ws(" ".join(cur_q["explain"])) if cur_q["explain"] else None,
                "sourceKeywords": kws[:5],
            })
            cur_q = None

        for p in doc.paragraphs:
            t = p.text.strip()
            if not t:
                continue
            qm = re.match(r"^Câu\s+(\d+)\s*[:\.]\s*(.*)$", t)
            if qm:
                flush_lms()
                in_explain = False
                cur_q = {
                    "idx": int(qm.group(1)),
                    "q_lines": [qm.group(2)] if qm.group(2) else [],
                    "opts": {k: [] for k in ("A", "B", "C", "D")},
                    "opt_red": {k: False for k in ("A", "B", "C", "D")},
                    "explain": [],
                    "highlights": [],
                }
                for r in p.runs:
                    try:
                        if r.font.highlight_color and r.text.strip():
                            cur_q["highlights"].append(r.text.strip())
                    except Exception:
                        pass
                continue

            if cur_q is None:
                continue

            if re.match(r"^Giải\s*[Tt]hích\s*[:\.]?\s*", t):
                in_explain = True
                rest = re.sub(r"^Giải\s*[Tt]hích\s*[:\.]?\s*", "", t).strip()
                if rest:
                    cur_q["explain"].append(rest)
                continue

            if in_explain:
                cur_q["explain"].append(t)
                continue

            om = re.match(r"^([A-D])\s*[\.:]\s*(.*)$", t)
            if om:
                letter = om.group(1)
                if om.group(2):
                    cur_q["opts"][letter].append(om.group(2))
                for r in p.runs:
                    try:
                        if r.font.color and r.font.color.rgb and str(r.font.color.rgb).upper() in ("FF0000", "C00000"):
                            cur_q["opt_red"][letter] = True
                    except Exception:
                        pass
            else:
                if not any(cur_q["opts"].values()):
                    cur_q["q_lines"].append(t)
                    for r in p.runs:
                        try:
                            if r.font.highlight_color and r.text.strip():
                                cur_q["highlights"].append(r.text.strip())
                        except Exception:
                            pass
        flush_lms()
    return questions


def main():
    q450, excluded_tf = parse_450_pdf()
    q150 = parse_150_pdf()
    qlms = parse_lms_docx()

    print(f"Parsed counts -> 450-PDF: {len(q450)} (+{len(excluded_tf)} excluded T/F), 150-PDF: {len(q150)}, LMS: {len(qlms)}, TOTAL: {len(q450)+len(q150)+len(qlms)}")
    for label, arr in [("450-PDF", q450), ("150-PDF", q150), ("LMS", qlms)]:
        by_status = {}
        by_ch = {}
        for q in arr:
            by_status[q["answerStatus"]] = by_status.get(q["answerStatus"], 0) + 1
            by_ch[q["sourceChapter"]] = by_ch.get(q["sourceChapter"], 0) + 1
        print(f"  {label}: status={by_status}, by_chapter={dict(sorted(by_ch.items()))}")

    # Check exact (question + all 4 options) duplicates across all sources
    seen = set()
    dups = 0
    for q in q450 + q150 + qlms:
        key = (norm_cmp(q["question"]), tuple(norm_cmp(q["options"][k]) for k in ("A", "B", "C", "D")))
        if key in seen:
            dups += 1
        else:
            seen.add(key)
    print(f"Exact (question + options) duplicates: {dups}")

    out = Path("scripts/ingest/extracted/raw_quizzes.json")
    out.write_text(
        json.dumps({"q450": q450, "q150": q150, "qlms": qlms, "excluded_tf": excluded_tf}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
