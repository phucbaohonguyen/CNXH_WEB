import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path


def norm_cmp(s: str) -> str:
    s = unicodedata.normalize("NFC", s).lower()
    s = re.sub(r"[^\w\s]", "", s)
    return re.sub(r"\s+", " ", s).strip()


def tokenize_vi(s: str) -> set[str]:
    stop = {
        "của", "và", "là", "các", "những", "trong", "cho", "về", "với", "từ", "đến",
        "một", "nào", "sau", "đây", "khi", "theo", "được", "không", "có", "nhất",
        "gì", "sao", "nêu", "chọn", "câu", "đúng", "sai", "trên", "dưới", "này",
        "đó", "tại", "bởi", "như", "hoặc", "hay", "nhưng", "mà", "thì", "để",
        "tất", "cả", "đều", "phương", "án", "nhận", "định", "quan", "điểm",
    }
    words = re.findall(r"[a-zA-ZÀ-ỹ0-9]{2,}", s.lower())
    return {w for w in words if w not in stop}


def clean_lms_explanation(raw_exp: str | None) -> str:
    if not raw_exp:
        return ""
    exp = raw_exp.strip()
    # Strip boilerplate AI wrappers if present in the student-compiled LMS doc
    exp = re.sub(
        r"^-?\s*Dựa trên nội dung giáo trình Chủ nghĩa xã hội khoa học[^:]*:\s*(?:=>\s*)?(?:Đáp án đúng:\s*[A-D]\.[^.]*\.)?\s*",
        "",
        exp,
        flags=re.IGNORECASE,
    )
    exp = re.sub(r"^=>\s*Đáp án đúng:\s*", "Đáp án đúng: ", exp)
    return exp.strip()


# Domain keyword bank for highlighting key terms in quiz cards (only terms present in question/options are kept)
DOMAIN_KEYWORDS = [
    "giai cấp công nhân",
    "sứ mệnh lịch sử",
    "đại công nghiệp",
    "giá trị thặng dư",
    "chủ nghĩa duy vật lịch sử",
    "chủ nghĩa xã hội không tưởng",
    "Tuyên ngôn của Đảng Cộng sản",
    "Đảng Cộng sản",
    "điều kiện khách quan",
    "nhân tố chủ quan",
    "địa vị kinh tế",
    "trí tuệ hóa",
    "trung lưu hóa",
    "thời kỳ quá độ",
    "quá độ trực tiếp",
    "quá độ gián tiếp",
    "bỏ qua chế độ tư bản chủ nghĩa",
    "kinh tế nhiều thành phần",
    "hình thái kinh tế - xã hội",
    "công hữu",
    "dân chủ xã hội chủ nghĩa",
    "dân chủ tư sản",
    "dân chủ chủ nô",
    "dân chủ nguyên thủy",
    "nhà nước xã hội chủ nghĩa",
    "nửa nhà nước",
    "nhà nước pháp quyền",
    "tam quyền phân lập",
    "thống nhất",
    "tập trung dân chủ",
    "dân chủ trực tiếp",
    "dân chủ gián tiếp",
    "cơ cấu xã hội - giai cấp",
    "cơ cấu kinh tế",
    "liên minh giai cấp",
    "giai cấp nông dân",
    "đội ngũ trí thức",
    "đội ngũ doanh nhân",
    "nội dung kinh tế",
    "dân tộc",
    "ý thức tự giác tộc người",
    "phương thức sinh hoạt kinh tế",
    "cương lĩnh dân tộc",
    "quyền bình đẳng",
    "quyền tự quyết",
    "liên hiệp công nhân",
    "tôn giáo",
    "tín ngưỡng",
    "mê tín dị đoan",
    "vận động quần chúng",
    "gia đình",
    "huyết thống",
    "hôn nhân tiến bộ",
    "tái sản xuất ra con người",
    "tâm sinh lý",
    "gia đình hạt nhân",
    "bình đẳng giới",
    "lôgíc và lịch sử",
    "công nghiệp hóa, hiện đại hóa",
    "Cương lĩnh",
    "C. Mác",
    "Ph. Ăngghen",
    "V.I. Lênin",
    "Hồ Chí Minh",
]


def extract_keywords(q_text: str, opts: dict, source_kws: list[str]) -> list[str]:
    blob = (q_text + " " + " ".join(opts.values())).lower()
    kws = []
    for k in source_kws:
        k_clean = k.strip()
        if k_clean and k_clean.lower() in blob and k_clean not in kws:
            kws.append(k_clean)
    for dk in DOMAIN_KEYWORDS:
        if dk.lower() in blob and not any(dk.lower() in existing.lower() for existing in kws):
            kws.append(dk)
        if len(kws) >= 4:
            break
    if len(kws) < 2:
        # Fallback to significant multi-char tokens in the question
        tokens = [w for w in re.findall(r"[A-Za-zÀ-ỹ]{4,}", q_text) if w.lower() not in {"những", "trong", "không", "phương", "chương", "trình", "người"}]
        for t in tokens:
            if t.lower() not in [x.lower() for x in kws]:
                kws.append(t)
            if len(kws) >= 3:
                break
    return kws[:5]


def generate_trap_hint(q_text: str, opts: dict, ans: str | None) -> str | None:
    ql = q_text.lower()
    if ans and opts.get(ans, "").lower().startswith("tất cả"):
        return "Phương án tổng hợp 'Tất cả đều đúng' — kiểm tra nhanh cả 3 ý A, B, C để tránh sót vế."
    if "không" in ql and ("ngoại trừ" in ql or "không phải" in ql or "không đúng" in ql or "không thuộc" in ql):
        return "Câu hỏi phủ định ('không phải' / 'không thuộc') — đọc kỹ để tránh chọn nhầm phương án đúng."
    if "nghĩa rộng" in ql or "nghĩa hẹp" in ql:
        return "Phân biệt rõ nghĩa rộng (quốc gia dân tộc / cả CN Mác-Lênin) với nghĩa hẹp (tộc người / bộ phận thứ 3)."
    if "khách quan" in ql and "quan trọng nhất" in ql:
        return "Chú ý: điều kiện KHÁCH QUAN quan trọng nhất là địa vị kinh tế; nhân tố CHỦ QUAN quan trọng nhất là Đảng Cộng sản."
    if "chủ quan" in ql and "quan trọng nhất" in ql:
        return "Phân biệt nhân tố chủ quan quan trọng nhất (Đảng Cộng sản) với điều kiện khách quan quan trọng nhất (địa vị kinh tế)."
    if "đặc thù" in ql and "gia đình" in ql:
        return "Phân biệt chức năng ĐẶC THÙ (tái sản xuất ra con người) với chức năng THƯỜNG XUYÊN (tâm sinh lý, tình cảm)."
    if "thường xuyên" in ql and "gia đình" in ql:
        return "Phân biệt chức năng THƯỜNG XUYÊN (tâm sinh lý, tình cảm) với chức năng ĐẶC THÙ (tái sản xuất con người)."
    if "quan trọng hàng đầu" in ql and "cơ cấu" in ql:
        return "Trong các loại hình cơ cấu xã hội, cơ cấu xã hội - giai cấp luôn giữ vị trí quan trọng hàng đầu."
    if "quyết định nhất" in ql and "liên minh" in ql:
        return "Trong 3 nội dung liên minh, nội dung KINH TẾ là cơ bản và quyết định nhất."
    if "tâm quyền" in ql or "pháp quyền" in ql or "thống nhất" in ql:
        return "Nhà nước pháp quyền XHCN Việt Nam tổ chức quyền lực THỐNG NHẤT có phân công, phối hợp, kiểm soát — không theo 'tam quyền phân lập'."
    if "bỏ qua" in ql and "tư bản" in ql:
        return "'Bỏ qua chế độ TBCN' là bỏ qua vị trí thống trị của QHSX và KTTT TBCN, KHÔNG bỏ qua thành tựu KHCN và quản lý."
    return None


def match_theory_section(q_text: str, opts: dict, ch_obj: dict) -> dict:
    q_tokens = tokenize_vi(q_text + " " + " ".join(opts.values()))
    best_sec = ch_obj["sections"][0]
    best_score = -1
    for sec in ch_obj["sections"]:
        sec_blob = " ".join([
            sec["title"],
            sec["summary"],
            " ".join(sec["bulletPoints"]),
            " ".join(sec["keyTerms"]),
            " ".join(sec["content"]),
        ])
        sec_tokens = tokenize_vi(sec_blob)
        overlap = len(q_tokens & sec_tokens)
        # Boost exact keyTerm matches
        for kt in sec["keyTerms"]:
            if kt.lower() in (q_text + " " + " ".join(opts.values())).lower():
                overlap += 4
        if overlap > best_score:
            best_score = overlap
            best_sec = sec
    return best_sec


def find_sys_node_for_section(sys_ch: dict, sec_id: str) -> str:
    root = sys_ch["logicTree"]
    # Prefer argument node matching sec_id, then pillar
    for p in root.get("children", []):
        for a in p.get("children", []):
            if a.get("relatedSectionId") == sec_id:
                return a["id"]
        if p.get("relatedSectionId") == sec_id:
            return p["id"]
    return root.get("children", [root])[0]["id"]


def find_graph_nodes(ch_num: int, sec_id: str, q_text: str, opts: dict, g_nodes: list[dict]) -> list[str]:
    ch_nodes = [n for n in g_nodes if n["chapterNumber"] == ch_num]
    blob = (q_text + " " + " ".join(opts.values())).lower()
    scored = []
    q_tokens = tokenize_vi(blob)
    for n in ch_nodes:
        s = 0
        if n.get("theorySectionId") == sec_id:
            s += 5
        n_tokens = tokenize_vi(n["label"] + " " + n["summary"])
        s += len(q_tokens & n_tokens)
        if n["type"] == "chapter":
            s += 1
        scored.append((s, n["importance"], n["id"]))
    scored.sort(reverse=True)
    return [nid for _, _, nid in scored[:3]]


def main():
    raw = json.loads(Path("scripts/ingest/extracted/raw_quizzes.json").read_text(encoding="utf-8"))
    theory = json.loads(Path("src/data/theory.json").read_text(encoding="utf-8"))
    sys_data = json.loads(Path("src/data/systematization.json").read_text(encoding="utf-8"))
    graph_data = json.loads(Path("src/data/graph.json").read_text(encoding="utf-8"))

    theory_by_num = {c["number"]: c for c in theory["chapters"]}
    sys_by_num = {c["chapterNumber"]: c for c in sys_data["chapters"]}
    g_nodes = graph_data["nodes"]
    g_node_map = {n["id"]: n for n in g_nodes}

    # Combine all 3 sources in order: LMS (rich explanations) -> 150-PDF -> 450-PDF, deduplicating exact matches
    all_raw = raw["qlms"] + raw["q150"] + raw["q450"]
    seen_exact = set()
    deduped = []
    skipped_duplicates = []

    for q in all_raw:
        key = (norm_cmp(q["question"]), tuple(norm_cmp(q["options"][k]) for k in ("A", "B", "C", "D")))
        if key in seen_exact:
            skipped_duplicates.append(f"{q['sourceFile']} (Ch.{q['sourceChapter']} Câu {q['sourceIndex']})")
            continue
        seen_exact.add(key)
        deduped.append(q)

    # Sort deterministically by chapterNumber, then source priority (LMS -> 150-PDF -> 450-PDF), then sourceIndex
    src_order = {"Bài KTTN Số 1 (LMS).docx": 1, "Bài KTTN Số 2 (LMS).docx": 1, "Bài KTTN Số 3 (LMS).docx": 1, "Tuyển Tập - 150 Câu Hỏi Ngân Hàng Đề.pdf": 2, "Ngân Hàng Câu Hỏi Trắc Nghiệm 450 Câu (Năm 2024).pdf": 3}
    deduped.sort(key=lambda x: (x["sourceChapter"], src_order.get(x["sourceFile"], 9), x["sourceIndex"]))

    questions_out = []
    per_ch_idx = {i: 0 for i in range(1, 8)}

    for q in deduped:
        ch_num = q["sourceChapter"]
        ch_obj = theory_by_num[ch_num]
        sys_ch = sys_by_num[ch_num]
        per_ch_idx[ch_num] += 1
        idx_in_ch = per_ch_idx[ch_num]
        qid = f"q-c{ch_num}-{idx_in_ch:03d}"

        sec = match_theory_section(q["question"], q["options"], ch_obj)
        sys_nid = find_sys_node_for_section(sys_ch, sec["id"])
        g_nids = find_graph_nodes(ch_num, sec["id"], q["question"], q["options"], g_nodes)

        ans = q["correctAnswer"]
        status = q["answerStatus"]
        cleaned_src_exp = clean_lms_explanation(q.get("sourceExplanation"))

        if status == "verified" and ans in ("A", "B", "C", "D"):
            if cleaned_src_exp and len(cleaned_src_exp) > 25:
                explanation = f"{cleaned_src_exp} (Đối chiếu Mục {sec['code']} — {sec['title']})."
            else:
                ans_text = q["options"][ans]
                explanation = (
                    f"Đáp án đúng là {ans} ({ans_text}). "
                    f"Theo nội dung Mục {sec['code']} ({sec['title']}): {sec['summary']}"
                )
        else:
            explanation = (
                f"Câu hỏi cần đối chiếu lại đáp án do lỗi đánh nhãn phương án trong tài liệu nguồn ({q.get('answerNote')}). "
                f"Tham khảo kiến thức tại Mục {sec['code']} ({sec['title']}): {sec['summary']}"
            )

        kws = extract_keywords(q["question"], q["options"], q.get("sourceKeywords", []))
        trap = generate_trap_hint(q["question"], q["options"], ans)

        item = {
            "id": qid,
            "chapterId": ch_obj["id"],
            "chapterNumber": ch_num,
            "indexInChapter": idx_in_ch,
            "sourceFile": q["sourceFile"],
            "question": q["question"],
            "options": q["options"],
            "correctAnswer": ans,
            "answerStatus": status,
            "explanation": explanation,
            "keywords": kws,
            "relatedTheorySectionId": sec["id"],
            "relatedSystematizationNodeId": sys_nid,
            "relatedGraphNodeIds": g_nids,
        }
        if q.get("answerNote"):
            item["answerNote"] = q["answerNote"]
        if trap:
            item["trapHint"] = trap

        questions_out.append(item)

        # Back-populate relatedQuizIds onto matched graph nodes
        for gnid in g_nids:
            if gnid in g_node_map and qid not in g_node_map[gnid]["relatedQuizIds"]:
                g_node_map[gnid]["relatedQuizIds"].append(qid)

    # Build QuizChapterSummary list
    ch_summaries = []
    for ch_num in range(1, 8):
        ch_obj = theory_by_num[ch_num]
        ch_qs = [x for x in questions_out if x["chapterNumber"] == ch_num]
        ver = sum(1 for x in ch_qs if x["answerStatus"] == "verified")
        ch_summaries.append({
            "chapterId": ch_obj["id"],
            "chapterNumber": ch_num,
            "title": ch_obj["title"],
            "questionCount": len(ch_qs),
            "verifiedCount": ver,
            "unverifiedCount": len(ch_qs) - ver,
        })

    quiz_data = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "chapters": ch_summaries,
        "questions": questions_out,
    }
    Path("src/data/quizzes.json").write_text(json.dumps(quiz_data, indent=2, ensure_ascii=False), encoding="utf-8")
    Path("src/data/graph.json").write_text(json.dumps(graph_data, indent=2, ensure_ascii=False), encoding="utf-8")

    # Save audit summary for parse_report.md
    audit = {
        "total_questions": len(questions_out),
        "verified": sum(1 for x in questions_out if x["answerStatus"] == "verified"),
        "missing": sum(1 for x in questions_out if x["answerStatus"] == "missing"),
        "ambiguous": sum(1 for x in questions_out if x["answerStatus"] == "ambiguous"),
        "ambiguous_items": [
            {"id": x["id"], "chapter": x["chapterNumber"], "sourceFile": x["sourceFile"], "note": x.get("answerNote")}
            for x in questions_out
            if x["answerStatus"] != "verified"
        ],
        "skipped_duplicates": skipped_duplicates,
        "excluded_true_false": raw.get("excluded_tf", []),
        "chapters": ch_summaries,
    }
    Path("scripts/ingest/extracted/quiz_audit.json").write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Generated quizzes.json: {audit['total_questions']} questions (verified={audit['verified']}, ambiguous={audit['ambiguous']}, missing={audit['missing']})")
    for c in ch_summaries:
        print(f"  Ch.{c['chapterNumber']}: {c['questionCount']} total ({c['verifiedCount']} verified, {c['unverifiedCount']} unverified)")


if __name__ == "__main__":
    main()
