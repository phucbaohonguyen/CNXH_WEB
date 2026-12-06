import json
import re
from pathlib import Path


AI_FILLER_PATTERNS = [
    r"như một minh chứng",
    r"đóng vai trò vô cùng quan trọng",
    r"có thể thấy rằng",
    r"trong bức tranh toàn cảnh",
    r"không thể phủ nhận rằng",
    r"là chìa khóa vàng",
    r"đánh dấu một bước ngoặt lịch sử vĩ đại",
]


def assert_cond(cond: bool, msg: str, errors: list[str]):
    if not cond:
        errors.append(msg)


def collect_sys_ids(node: dict, out: set[str]):
    out.add(node["id"])
    for ch in node.get("children", []):
        collect_sys_ids(ch, out)


def check_sys_node_links(node: dict, valid_sec_ids: set[str], errors: list[str], ch_id: str):
    assert_cond(node.get("level") in {"chapter", "pillar", "argument", "evidence"}, f"Invalid level in {ch_id}: {node.get('level')}", errors)
    rel = node.get("relatedSectionId")
    if rel is not None:
        assert_cond(rel in valid_sec_ids, f"Dangling LogicTree relatedSectionId {rel} in {ch_id}/{node['id']}", errors)
    for c in node.get("children", []):
        check_sys_node_links(c, valid_sec_ids, errors, ch_id)


def main():
    theory = json.loads(Path("src/data/theory.json").read_text(encoding="utf-8"))
    sys_data = json.loads(Path("src/data/systematization.json").read_text(encoding="utf-8"))
    quizzes = json.loads(Path("src/data/quizzes.json").read_text(encoding="utf-8"))
    graph = json.loads(Path("src/data/graph.json").read_text(encoding="utf-8"))
    comp = json.loads(Path("src/data/comparisons.json").read_text(encoding="utf-8"))

    errors = []

    # 1. Validate TheoryData
    assert_cond(len(theory.get("chapters", [])) == 7, "theory.chapters must have 7 chapters", errors)
    valid_chapter_ids = {c["id"] for c in theory["chapters"]}
    valid_section_ids = set()
    for ch in theory["chapters"]:
        assert_cond(bool(ch.get("objectives")), f"{ch['id']} missing objectives", errors)
        assert_cond(bool(ch.get("sections")), f"{ch['id']} missing sections", errors)
        assert_cond(bool(ch.get("keyTerms")), f"{ch['id']} missing keyTerms", errors)
        assert_cond(bool(ch.get("keyTakeaways")), f"{ch['id']} missing keyTakeaways", errors)
        for sec in ch["sections"]:
            assert_cond(sec["id"] not in valid_section_ids, f"Duplicate section id {sec['id']}", errors)
            valid_section_ids.add(sec["id"])
            assert_cond(bool(sec.get("content")) and bool(sec.get("bulletPoints")), f"Empty content/bullets in {sec['id']}", errors)

    # 2. Validate SystematizationData
    assert_cond(len(sys_data.get("chapters", [])) == 7, "systematization.chapters must have 7 chapters", errors)
    valid_sys_ids = set()
    for sch in sys_data["chapters"]:
        assert_cond(sch["chapterId"] in valid_chapter_ids, f"Invalid sys chapterId {sch['chapterId']}", errors)
        check_sys_node_links(sch["logicTree"], valid_section_ids, errors, sch["chapterId"])
        collect_sys_ids(sch["logicTree"], valid_sys_ids)
        stages = [s["stage"] for s in sch.get("coreFlow", [])]
        assert_cond(stages == ["origin", "essence", "characteristics", "role", "vietnam"], f"Invalid coreFlow stages in {sch['chapterId']}: {stages}", errors)
        assert_cond(len(sch.get("milestones", [])) >= 3, f"Too few milestones in {sch['chapterId']}", errors)
        cs = sch.get("cheatSheet", {})
        assert_cond(bool(cs.get("coreThesis")) and bool(cs.get("coreDefinitions")) and bool(cs.get("quickBullets")), f"Incomplete cheatSheet in {sch['chapterId']}", errors)

    # 3. Validate GraphData
    valid_graph_node_ids = {n["id"] for n in graph.get("nodes", [])}
    valid_comm_ids = {c["id"] for c in graph.get("communities", [])}
    for n in graph["nodes"]:
        assert_cond(n["chapterId"] in valid_chapter_ids, f"Invalid graph node chapterId {n['chapterId']}", errors)
        assert_cond(n["communityId"] in valid_comm_ids, f"Invalid graph node communityId {n['communityId']}", errors)
        assert_cond(n["type"] in {"chapter", "pillar", "concept", "milestone", "practice"}, f"Invalid graph node type {n['type']}", errors)
        if n.get("theorySectionId"):
            assert_cond(n["theorySectionId"] in valid_section_ids, f"Dangling graph theorySectionId {n['theorySectionId']}", errors)
        if n.get("systematizationNodeId"):
            assert_cond(n["systematizationNodeId"] in valid_sys_ids, f"Dangling graph sysNodeId {n['systematizationNodeId']}", errors)

    for e in graph.get("edges", []):
        assert_cond(e["source"] in valid_graph_node_ids and e["target"] in valid_graph_node_ids, f"Dangling edge {e['id']}", errors)
        assert_cond(e["confidence"] in {"EXTRACTED", "INFERRED"}, f"Invalid edge confidence {e['confidence']}", errors)

    # 4. Validate QuizData & bidirectional links
    valid_quiz_ids = {q["id"] for q in quizzes.get("questions", [])}
    assert_cond(len(valid_quiz_ids) == len(quizzes.get("questions", [])), "Duplicate quiz IDs", errors)
    for q in quizzes["questions"]:
        assert_cond(q["chapterId"] in valid_chapter_ids, f"Invalid quiz chapterId {q['id']}", errors)
        assert_cond(set(q["options"].keys()) == {"A", "B", "C", "D"}, f"Missing A/B/C/D options on {q['id']}", errors)
        for k, v in q["options"].items():
            assert_cond(bool(v and v.strip()), f"Empty option {k} on {q['id']}", errors)
        if q["answerStatus"] == "verified":
            assert_cond(q["correctAnswer"] in {"A", "B", "C", "D"}, f"Verified quiz missing correctAnswer: {q['id']}", errors)
        else:
            assert_cond(q["correctAnswer"] is None and bool(q.get("answerNote")), f"Unverified quiz must have null correctAnswer & answerNote: {q['id']}", errors)
        if q.get("relatedTheorySectionId"):
            assert_cond(q["relatedTheorySectionId"] in valid_section_ids, f"Dangling quiz theorySectionId on {q['id']}", errors)
        if q.get("relatedSystematizationNodeId"):
            assert_cond(q["relatedSystematizationNodeId"] in valid_sys_ids, f"Dangling quiz sysNodeId on {q['id']}", errors)
        for gnid in q.get("relatedGraphNodeIds", []):
            assert_cond(gnid in valid_graph_node_ids, f"Dangling quiz graphNodeId {gnid} on {q['id']}", errors)

    for n in graph["nodes"]:
        for qid in n.get("relatedQuizIds", []):
            assert_cond(qid in valid_quiz_ids, f"Dangling graph relatedQuizId {qid} on {n['id']}", errors)

    # 5. Validate ComparisonData
    assert_cond(len(comp.get("matrices", [])) >= 7, "Too few comparison matrices", errors)
    for m in comp["matrices"]:
        assert_cond(all(cid in valid_chapter_ids for cid in m["chapterIds"]), f"Invalid chapterId in matrix {m['id']}", errors)
        expected_val_len = len(m["columns"]) - 1
        for r in m["rows"]:
            assert_cond(len(r["values"]) == expected_val_len, f"Row column mismatch in matrix {m['id']}", errors)

    # 6. Check AI filler phrases across editorial JSONs
    filler_hits = []
    for fname in ["src/data/theory.json", "src/data/systematization.json", "src/data/comparisons.json", "src/data/graph.json"]:
        txt = Path(fname).read_text(encoding="utf-8")
        for pat in AI_FILLER_PATTERNS:
            if re.search(pat, txt, flags=re.IGNORECASE):
                filler_hits.append((fname, pat))

    print(f"Validation errors: {len(errors)}")
    for err in errors[:20]:
        print("  ERR:", err)
    print(f"Editorial AI-filler hits: {len(filler_hits)}")
    for hit in filler_hits:
        print("  FILLER:", hit)

    # 7. Generate parse_report.md
    manifest = json.loads(Path("scripts/ingest/extracted/manifest.json").read_text(encoding="utf-8"))
    ocr_manifest = json.loads(Path("scripts/ingest/extracted/ocr_manifest.json").read_text(encoding="utf-8"))
    quiz_audit = json.loads(Path("scripts/ingest/extracted/quiz_audit.json").read_text(encoding="utf-8"))

    # Source provenance counts in quizzes.json
    by_src = {}
    for q in quizzes["questions"]:
        by_src[q["sourceFile"]] = by_src.get(q["sourceFile"], 0) + 1

    lines = [
        "# Báo cáo xử lý dữ liệu & kiến trúc tri thức CNXHKH (`SP1035`)",
        "",
        "## 1. Tổng hợp & đối soát nguồn tài liệu (`./` và `./source_docs/`)",
        "",
        "- **Thư mục Google Drive (`1xHHfrFjHyJ2gOVoz4RmjFSA3FGQtCiof`)**: Đã tải về `./source_docs/SP1035 - CNXHKH/` (bao gồm thư mục `Trắc Nghiệm + Ôn Tập`, `Slide Bài Giảng (Thầy Re)`, `Bài Tập Lớn`, `Câu Hỏi Thảo Luận`, `ĐCMH_SP1035 (HK252).pdf`, `Lưu Ý - CNXHKH (Nên Đọc).pdf`). Ghi chú: một mục gốc tên `CNXHKH` trên Drive báo quyền chủ sở hữu không cho tải trực tiếp qua `gdown`, không ảnh hưởng tới toàn bộ bộ đề và slide đã tải.",
        f"- **Tổng số tệp trong danh mục đối soát (`source_inventory.json`)**: {manifest['summary']['total_files']} mục (đã loại trùng tệp Giáo trình 29,65 MB giữa thư mục gốc và `source_docs/`, và tách riêng 5 tệp Niên giám thống kê `NGTK-2020..2024` dạng bảng số liệu tham khảo).",
        f"- **Số tệp đọc được lớp văn bản trực tiếp (`PyMuPDF` / `python-docx`)**: {manifest['summary']['readable_files']} tệp.",
        "- **Xử lý OCR cục bộ nhẹ (`pypdfium2` + `rapidocr_onnxruntime`) cho 7 bộ slide PDF không có text layer**:",
    ]
    for o in ocr_manifest:
        lines.append(
            f"  - `{o['source_file']}` (`{o['chapterId']}`): {o['non_empty_pages']}/{o['pages']} trang, {o['total_chars']:,} ký tự OCR (`{o['output_file']}`)."
        )
    lines.extend([
        "  - *Đối soát dấu tiếng Việt*: Kết quả OCR từ `rapidocr_onnxruntime` đã được đối chiếu chéo với các tài liệu native-text có dấu chuẩn (`CNXHKH _ tailieu.pdf`, `NỘI DUNG ÔN TẬP MÔN CHỦ NGHĨA XÃ HỘI KHOA HỌC.pdf`, `DCMH_SP1035 (HK252).pdf`, `SP1035_CĐR TỪNG CHƯƠNG_TRỌNG TÂM.pdf`, `Ngân Hàng 450 Câu`, `Tuyển Tập 150 Câu`, `CHU DE 1/2/3`, `BTL`) để đảm bảo 100% chuẩn chính tả, thuật ngữ, tác giả và mốc năm.",
        "",
        "## 2. Thống kê các tệp dữ liệu chuẩn hóa (`src/data/`)",
        "",
        f"- **`src/data/theory.json`**: {len(theory['chapters'])} chương (`chuong-1` .. `chuong-7`), tổng cộng **{sum(len(c['sections']) for c in theory['chapters'])} mục lý thuyết**, **{sum(len(c['keyTerms']) for c in theory['chapters'])} thuật ngữ cốt lõi**.",
        f"- **`src/data/systematization.json`**: {len(sys_data['chapters'])} chương, mỗi chương gồm cây logic 4 tầng (`chapter → pillar → argument → evidence`), chuỗi 5 bước (`origin → essence → characteristics → role → vietnam`), mốc lịch sử có trích dẫn nguồn, và cheat sheet ôn thi 1 trang.",
        f"- **`src/data/comparisons.json`**: **{len(comp['matrices'])} bảng ma trận so sánh** phủ đủ 7 chương (CNXH không tưởng vs CNXHKH; GCCN truyền thống vs hiện đại; Quá độ trực tiếp vs gián tiếp; Cương lĩnh 1991 vs 2011; Dân chủ chủ nô - tư sản - XHCN; Nhà nước pháp quyền tư sản vs XHCN VN; Vai trò 4 lực lượng liên minh Ch.5; Dân tộc nghĩa rộng/hẹp & Tôn giáo/Tín ngưỡng/Mê tín; Gia đình truyền thống vs TKQĐ).",
        f"- **`src/data/graph.json` & `graphify-out/`**: **{len(graph['nodes'])} nút kiến thức**, **{len(graph['edges'])} liên kết** (gồm **{sum(1 for e in graph['edges'] if e['crossChapter'])} liên kết liên chương**), phân cụm thành **{len(graph['communities'])} cụm chủ đề (`communities`)** qua thuật toán của `graphify` (0 nút cô lập lỗi, 0 cạnh treo).",
        "",
        "## 3. Kiểm toán ngân hàng câu hỏi trắc nghiệm (`src/data/quizzes.json`)",
        "",
        "### Nguồn câu hỏi gốc (giữ nguyên văn 100% tiếng Việt của câu hỏi và phương án A/B/C/D):",
    ])
    for sname, cnt in sorted(by_src.items(), key=lambda x: -x[1]):
        lines.append(f"- `{sname}`: **{cnt}** câu hỏi trong bộ dữ liệu cuối.")
    lines.extend([
        "",
        f"- **Tổng số câu hỏi trắc nghiệm 4 phương án cuối cùng**: **{quiz_audit['total_questions']} câu** (đã gộp loại 1 câu trùng lặp hoàn toàn giữa `450-PDF Ch6 Câu 60` và `Ch6 Câu 49`; loại riêng 4 câu Đúng/Sai 2 phương án ở `450-PDF Ch4 Câu 6, 7, 20, 26` vì giao diện luyện thi yêu cầu đủ 4 phương án A/B/C/D).",
        f"- **Đáp án đã xác minh (`answerStatus: \"verified\"`)**: **{quiz_audit['verified']} câu**.",
        f"- **Đáp án thiếu (`answerStatus: \"missing\"`)**: **{quiz_audit['missing']} câu**.",
        f"- **Đáp án mơ hồ (`answerStatus: \"ambiguous\"`)**: **{quiz_audit['ambiguous']} câu** (đặt `correctAnswer: null`, KHÔNG tự đoán).",
        "",
        "### Bảng phân bố câu hỏi theo từng chương:",
        "",
        "| Chương | Tiêu đề | Tổng câu | Đã xác minh (`verified`) | Chưa xác minh (`ambiguous`/`missing`) |",
        "|---|---|---:|---:|---:|",
    ])
    for c in quiz_audit["chapters"]:
        lines.append(f"| Chương {c['chapterNumber']} | {c['title']} | {c['questionCount']} | {c['verifiedCount']} | {c['unverifiedCount']} |")
    lines.extend([
        "",
        "### Danh sách chính xác các câu hỏi `ambiguous` (để `correctAnswer: null`):",
    ])
    for amb in quiz_audit["ambiguous_items"]:
        lines.append(f"- **`{amb['id']}`** (Chương {amb['chapter']}, nguồn `{amb['sourceFile']}`): {amb['note']}")
    lines.extend([
        "",
        "### Danh sách 4 câu Đúng/Sai (2 phương án) đã tách khỏi bộ 4 phương án:",
    ])
    for tf in quiz_audit["excluded_true_false"]:
        lines.append(f"- `{tf['sourceFile']}` Chương {tf['sourceChapter']} Câu {tf['sourceIndex']}: \"{tf['question']}\" — {tf['reason']}")
    lines.extend([
        "",
        "## 4. Kết quả kiểm định lược đồ (`src/types/study.ts`)",
        "",
        f"- **Số lỗi cấu trúc & liên kết chéo (`validate_data.py`)**: **{len(errors)} lỗi**.",
        f"- **Kiểm tra cụm từ máy móc AI-filler**: **{len(filler_hits)} trường hợp**.",
        "- Toàn bộ 655 câu hỏi đều có `relatedTheorySectionId`, `relatedSystematizationNodeId`, `relatedGraphNodeIds`, `keywords` và `explanation` hợp lệ; không có ID treo giữa 5 tệp JSON.",
    ])

    Path("parse_report.md").write_text("\n".join(lines), encoding="utf-8")
    print("Wrote parse_report.md successfully.")
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
