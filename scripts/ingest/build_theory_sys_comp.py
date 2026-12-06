import json
from datetime import datetime, timezone
from pathlib import Path

from build_theory_data_part1 import get_chapters_1_to_4
from build_theory_data_part2 import get_chapters_5_to_7, get_comparison_matrices


def export_chapter_markdown(ch: dict, sys_ch: dict, out_dir: Path) -> None:
    lines = [
        f"# Chương {ch['roman']}: {ch['title']}",
        "",
        f"## Tóm tắt",
        ch["summary"],
        "",
        "## Mục tiêu chuẩn đầu ra",
    ]
    for obj in ch["objectives"]:
        lines.append(f"- {obj}")
    lines.append("")
    for sec in ch["sections"]:
        lines.append(f"## {sec['code']}. {sec['title']} ({sec['id']})")
        lines.append(sec["summary"])
        lines.append("")
        for p in sec["content"]:
            lines.append(p)
        lines.append("")
        for bp in sec["bulletPoints"]:
            lines.append(f"- {bp}")
        if sec["keyTerms"]:
            lines.append(f"- Khái niệm liên quan: {', '.join(sec['keyTerms'])}")
        lines.append("")

    lines.append("## Khái niệm cốt lõi")
    for kt in ch["keyTerms"]:
        lines.append(f"- **{kt['term']}** ({kt.get('sectionId', '')}): {kt['definition']}")
    lines.append("")

    lines.append("## Mốc lịch sử và văn kiện")
    for ms in sys_ch["milestones"]:
        extra = f" ({ms.get('work', '')})" if ms.get("work") else ""
        lines.append(f"- **{ms['year']}**: {ms['event']}{extra} — {ms['significance']}")
    lines.append("")

    (out_dir / f"{ch['id']}.md").write_text("\n".join(lines), encoding="utf-8")


def main():
    now = datetime.now(timezone.utc).isoformat()
    t14, s14 = get_chapters_1_to_4()
    t57, s57 = get_chapters_5_to_7()

    theory_data = {
        "generatedAt": now,
        "courseTitle": "Chủ nghĩa xã hội khoa học (SP1035)",
        "chapters": t14 + t57,
    }
    sys_data = {
        "generatedAt": now,
        "chapters": s14 + s57,
    }
    comp_data = {
        "generatedAt": now,
        "matrices": get_comparison_matrices(),
    }

    Path("src/data").mkdir(parents=True, exist_ok=True)
    Path("src/data/theory.json").write_text(json.dumps(theory_data, indent=2, ensure_ascii=False), encoding="utf-8")
    Path("src/data/systematization.json").write_text(json.dumps(sys_data, indent=2, ensure_ascii=False), encoding="utf-8")
    Path("src/data/comparisons.json").write_text(json.dumps(comp_data, indent=2, ensure_ascii=False), encoding="utf-8")

    md_dir = Path("scripts/ingest/extracted/chapters_md")
    md_dir.mkdir(parents=True, exist_ok=True)
    for ch, sys_ch in zip(theory_data["chapters"], sys_data["chapters"]):
        export_chapter_markdown(ch, sys_ch, md_dir)

    print(
        f"Generated theory.json ({len(theory_data['chapters'])} chapters, "
        f"{sum(len(c['sections']) for c in theory_data['chapters'])} sections), "
        f"systematization.json ({len(sys_data['chapters'])} chapters), "
        f"comparisons.json ({len(comp_data['matrices'])} matrices), "
        f"and {len(theory_data['chapters'])} markdown files in {md_dir}"
    )


if __name__ == "__main__":
    main()
