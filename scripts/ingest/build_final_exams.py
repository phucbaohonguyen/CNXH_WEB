# -*- coding: utf-8 -*-
"""Gom 4 đề thi cuối kỳ SP1035, đối soát chéo với src/data/*.json và xuất src/data/finalExams.json."""

import json
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from final_exams.exam_1714 import EXAM_1714
from final_exams.exam_2115 import EXAM_2115
from final_exams.exam_2214 import EXAM_2214
from final_exams.exam_2218 import EXAM_2218

AI_FILLER_PATTERNS = [
    r"như một minh chứng",
    r"đóng vai trò vô cùng quan trọng",
    r"có thể thấy rằng",
    r"trong bức tranh toàn cảnh",
    r"không thể phủ nhận rằng",
    r"là chìa khóa vàng",
    r"đánh dấu một bước ngoặt lịch sử vĩ đại",
]


def norm(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    text = re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()
    return text


def collect_sys_ids(node: dict, out: set[str]):
    out.add(node["id"])
    for ch in node.get("children", []):
        collect_sys_ids(ch, out)


def main():
    root = Path(__file__).resolve().parents[2]
    theory = json.loads((root / "src/data/theory.json").read_text(encoding="utf-8"))
    systematization = json.loads((root / "src/data/systematization.json").read_text(encoding="utf-8"))
    quizzes = json.loads((root / "src/data/quizzes.json").read_text(encoding="utf-8"))

    valid_chapters = {c["id"] for c in theory["chapters"]}
    valid_sections = {s["id"] for c in theory["chapters"] for s in c["sections"]}
    valid_sys_nodes: set[str] = set()
    for ch in systematization["chapters"]:
        collect_sys_ids(ch["logicTree"], valid_sys_nodes)

    # Index quiz bank by normalized question stem for cross-checking answer keys
    quiz_index: dict[str, list[dict]] = {}
    for q in quizzes["questions"]:
        key = norm(q["question"])
        quiz_index.setdefault(key, []).append(q)

    raw_exams = [EXAM_1714, EXAM_2218, EXAM_2115, EXAM_2214]
    final_exams = []
    errors: list[str] = []
    cross_matches = 0
    cross_conflicts: list[str] = []
    filler_hits: list[str] = []

    for exam in raw_exams:
        qs_out = []
        if len(exam["questions"]) != exam["questionCount"]:
            errors.append(f"{exam['id']}: expected {exam['questionCount']} questions, got {len(exam['questions'])}")

        seen_nums = set()
        for q in exam["questions"]:
            num = q["number"]
            if num in seen_nums:
                errors.append(f"{exam['id']}: duplicate question number {num}")
            seen_nums.add(num)

            qid = f"{exam['id']}-q{num:02d}"
            opts = q["options"]
            if set(opts.keys()) != {"A", "B", "C", "D"} or any(not str(v).strip() for v in opts.values()):
                errors.append(f"{qid}: invalid options A/B/C/D")
            if q["correctAnswer"] not in {"A", "B", "C", "D"}:
                errors.append(f"{qid}: invalid correctAnswer {q['correctAnswer']}")
            if q["chapterId"] not in valid_chapters:
                errors.append(f"{qid}: invalid chapterId {q['chapterId']}")
            if q.get("relatedTheorySectionId") not in valid_sections:
                errors.append(f"{qid}: dangling relatedTheorySectionId {q.get('relatedTheorySectionId')}")
            if q.get("relatedSystematizationNodeId") not in valid_sys_nodes:
                errors.append(f"{qid}: dangling relatedSystematizationNodeId {q.get('relatedSystematizationNodeId')}")
            if not q.get("explanation") or len(q["explanation"].strip()) < 35:
                errors.append(f"{qid}: explanation too short")
            for pat in AI_FILLER_PATTERNS:
                if re.search(pat, q["explanation"], flags=re.IGNORECASE):
                    filler_hits.append(f"{qid}: matched '{pat}'")

            # Cross-check against SP1035 quiz bank if exact normalized stem exists
            nstem = norm(q["question"])
            if nstem in quiz_index:
                expected_text = norm(opts[q["correctAnswer"]])
                for bq in quiz_index[nstem]:
                    if bq["answerStatus"] == "verified" and bq["correctAnswer"]:
                        bank_text = norm(bq["options"][bq["correctAnswer"]])
                        cross_matches += 1
                        if bank_text != expected_text:
                            cross_conflicts.append(
                                f"{qid} vs {bq['id']}: exam='{opts[q['correctAnswer']]}' | bank='{bq['options'][bq['correctAnswer']]}'"
                            )

            item = {
                "id": qid,
                "examId": exam["id"],
                "number": num,
                "points": 0.25,
                "chapterId": q["chapterId"],
                "chapterNumber": q["chapterNumber"],
                "question": q["question"],
                "options": opts,
                "correctAnswer": q["correctAnswer"],
                "answerSource": q["answerSource"],
                "explanation": q["explanation"],
                "keywords": q.get("keywords", []),
                "relatedTheorySectionId": q["relatedTheorySectionId"],
                "relatedSystematizationNodeId": q["relatedSystematizationNodeId"],
            }
            if q.get("loCode"):
                item["loCode"] = q["loCode"]
            if q.get("trapHint"):
                item["trapHint"] = q["trapHint"]
            qs_out.append(item)

        final_exams.append({
            "id": exam["id"],
            "code": exam["code"],
            "title": exam["title"],
            "semester": exam["semester"],
            "examDate": exam["examDate"],
            "school": exam["school"],
            "courseCode": exam["courseCode"],
            "durationMinutes": exam["durationMinutes"],
            "questionCount": exam["questionCount"],
            "hasOfficialKey": exam["hasOfficialKey"],
            "answerSourceNote": exam["answerSourceNote"],
            "questions": qs_out,
        })

    out_payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "exams": final_exams,
    }
    out_path = root / "src/data/finalExams.json"
    out_path.write_text(json.dumps(out_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Exams: {len(final_exams)}, Total questions: {sum(len(e['questions']) for e in final_exams)}")
    print(f"Validation errors: {len(errors)}")
    for err in errors:
        print("  ERR:", err)
    print(f"AI-filler hits: {len(filler_hits)}")
    for fh in filler_hits:
        print("  FILLER:", fh)
    print(f"Cross-bank exact stem matches checked: {cross_matches}")
    print(f"Cross-bank differences to inspect: {len(cross_conflicts)}")
    for cf in cross_conflicts:
        print("  DIFF:", cf)

    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
