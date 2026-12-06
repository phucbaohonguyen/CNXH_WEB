import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from graphify.analyze import god_nodes, suggest_questions, surprising_connections
from graphify.build import build_from_json
from graphify.cluster import cluster, score_all
from graphify.diagnostics import diagnose_extraction
from graphify.detect import detect
from graphify.export import to_json
from graphify.report import generate


def slugify(s: str) -> str:
    nfkd = unicodedata.normalize("NFKD", s)
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
    ascii_str = ascii_str.replace("đ", "d").replace("Đ", "d").lower()
    return re.sub(r"[^a-z0-9]+", "_", ascii_str).strip("_")[:48]


def build_semantic_extraction(theory: dict, sys_data: dict) -> tuple[dict, dict, list[dict]]:
    """Build deterministic, source-grounded graphify extraction + metadata map."""
    md_root = Path("scripts/ingest/extracted/chapters_md").resolve()
    nodes = []
    edges = []
    meta = {}  # node_id -> metadata for src/data/graph.json

    def add_node(
        nid: str,
        label: str,
        ch_id: str,
        ch_num: int,
        ntype: str,
        summary: str,
        theory_sec_id: str | None = None,
        sys_node_id: str | None = None,
        importance_hint: int = 50,
    ):
        src_file = str((md_root / f"{ch_id}.md").resolve())
        file_type = "document" if ntype == "chapter" else ("rationale" if ntype in ("pillar", "practice") else "concept")
        nodes.append({
            "id": nid,
            "label": label,
            "file_type": file_type,
            "source_file": src_file,
            "source_location": theory_sec_id or ch_id,
            "_origin": "semantic",
        })
        meta[nid] = {
            "id": nid,
            "label": label,
            "chapterId": ch_id,
            "chapterNumber": ch_num,
            "type": ntype,
            "summary": summary,
            "theorySectionId": theory_sec_id,
            "systematizationNodeId": sys_node_id,
            "importance_hint": importance_hint,
        }

    edge_seen = set()

    def add_edge(src: str, tgt: str, relation: str, label_vi: str, confidence: str = "EXTRACTED", score: float = 1.0):
        if src == tgt or src not in meta or tgt not in meta:
            return
        pair = tuple(sorted((src, tgt))) + (relation,)
        if pair in edge_seen:
            return
        edge_seen.add(pair)
        ch_src = meta[src]["chapterId"]
        edges.append({
            "source": src,
            "target": tgt,
            "relation": relation,
            "label_vi": label_vi,
            "confidence": confidence,
            "confidence_score": score if confidence == "EXTRACTED" else min(score, 0.9),
            "source_file": str((md_root / f"{ch_src}.md").resolve()),
            "weight": 1.0 if confidence == "EXTRACTED" else 0.8,
            "_origin": "semantic",
        })

    # 1. Build per-chapter core nodes from theory + systematization
    for ch, sys_ch in zip(theory["chapters"], sys_data["chapters"]):
        ch_id = ch["id"]
        ch_num = ch["number"]
        ch_node_id = f"ch_{ch_num}"
        first_sec = ch["sections"][0]["id"] if ch["sections"] else None
        add_node(
            ch_node_id,
            f"Ch.{ch['roman']}: {ch['shortTitle']}",
            ch_id,
            ch_num,
            "chapter",
            ch["summary"],
            theory_sec_id=first_sec,
            sys_node_id=sys_ch["logicTree"]["id"],
            importance_hint=95,
        )

        # Pillars from logicTree
        for idx_p, pillar in enumerate(sys_ch["logicTree"].get("children", []), start=1):
            p_id = f"c{ch_num}_pillar_{idx_p}"
            add_node(
                p_id,
                re.sub(r"^\d+\.\s*", "", pillar["label"]),
                ch_id,
                ch_num,
                "pillar",
                pillar.get("summary") or ch["summary"],
                theory_sec_id=pillar.get("relatedSectionId") or first_sec,
                sys_node_id=pillar["id"],
                importance_hint=80,
            )
            add_edge(ch_node_id, p_id, "contains", "bao gồm trụ cột", "EXTRACTED", 1.0)

        # Core concepts from keyTerms (top 3-4 per chapter)
        for idx_k, kt in enumerate(ch["keyTerms"], start=1):
            k_id = f"c{ch_num}_concept_{idx_k}"
            sec_id = kt.get("sectionId") or first_sec
            # Find matching systematization argument node if possible
            sys_match = sys_ch["logicTree"]["id"]
            for p in sys_ch["logicTree"].get("children", []):
                if p.get("relatedSectionId") == sec_id:
                    sys_match = p["id"]
                for a in p.get("children", []):
                    if a.get("relatedSectionId") == sec_id:
                        sys_match = a["id"]
                        break
            add_node(
                k_id,
                kt["term"],
                ch_id,
                ch_num,
                "concept",
                kt["definition"],
                theory_sec_id=sec_id,
                sys_node_id=sys_match,
                importance_hint=72,
            )
            # Connect to first matching pillar or chapter
            linked_p = None
            for idx_p, pillar in enumerate(sys_ch["logicTree"].get("children", []), start=1):
                if pillar.get("relatedSectionId") == sec_id or any(
                    a.get("relatedSectionId") == sec_id for a in pillar.get("children", [])
                ):
                    linked_p = f"c{ch_num}_pillar_{idx_p}"
                    break
            add_edge(linked_p or ch_node_id, k_id, "defines", "xác định khái niệm", "EXTRACTED", 1.0)

        # Top 2 key milestones per chapter
        for idx_m, ms in enumerate(sys_ch["milestones"][:2], start=1):
            m_id = f"c{ch_num}_milestone_{idx_m}"
            short_lbl = f"{ms['year']}: {ms['event'][:46].rstrip()}"
            if len(ms["event"]) > 46:
                short_lbl += "..."
            add_node(
                m_id,
                short_lbl,
                ch_id,
                ch_num,
                "milestone",
                f"{ms['event']}. {ms['significance']}",
                theory_sec_id=first_sec,
                sys_node_id=sys_ch["logicTree"]["id"],
                importance_hint=65,
            )
            add_edge(ch_node_id, m_id, "cites", "gắn với mốc lịch sử", "EXTRACTED", 1.0)
            # Link milestone to first pillar of its chapter as well
            if f"c{ch_num}_pillar_1" in meta:
                add_edge(f"c{ch_num}_pillar_1", m_id, "references", "dẫn chứng lịch sử", "EXTRACTED", 1.0)

        # Chain concepts in the same chapter to their neighboring concept / chapter hub where appropriate
        ch_concept_ids = [f"c{ch_num}_concept_{idx_k}" for idx_k in range(1, len(ch["keyTerms"]) + 1)]
        for c_a, c_b in zip(ch_concept_ids, ch_concept_ids[1:]):
            add_edge(c_a, c_b, "conceptually_related_to", "liên hệ khái niệm cùng chương", "EXTRACTED", 1.0)

        # Vietnam practice node per chapter (last section)
        last_sec = ch["sections"][-1]
        vn_step = next((s for s in sys_ch["coreFlow"] if s["stage"] == "vietnam"), None)
        p_vn_id = f"c{ch_num}_practice_vn"
        add_node(
            p_vn_id,
            f"Thực tiễn VN (Ch.{ch['roman']}): {last_sec['title'][:40]}",
            ch_id,
            ch_num,
            "practice",
            vn_step["title"] + " — " + "; ".join(vn_step["points"][:2]) if vn_step else last_sec["summary"],
            theory_sec_id=last_sec["id"],
            sys_node_id=sys_ch["logicTree"].get("children", [{}])[-1].get("id", sys_ch["logicTree"]["id"]),
            importance_hint=75,
        )
        last_pillar = f"c{ch_num}_pillar_{len(sys_ch['logicTree'].get('children', []))}"
        add_edge(last_pillar if last_pillar in meta else ch_node_id, p_vn_id, "implements", "vận dụng thực tiễn Việt Nam", "EXTRACTED", 1.0)
        if ch_concept_ids:
            add_edge(ch_concept_ids[-1], p_vn_id, "implements", "cụ thể hóa tại Việt Nam", "EXTRACTED", 1.0)

    # 2. Cross-chapter theoretical & historical bridges (verified from CNXHKH curriculum)
    cross_links = [
        ("c1_concept_3", "c2_pillar_1", "conceptually_related_to", "luận chứng sứ mệnh GCCN", "EXTRACTED", 1.0),
        ("c1_concept_4", "c2_concept_1", "cites", "khẳng định GCCN sản phẩm đại công nghiệp", "EXTRACTED", 1.0),
        ("c1_milestone_2", "c3_pillar_1", "conceptually_related_to", "mở đường xây dựng CNXH hiện thực", "EXTRACTED", 1.0),
        ("c2_concept_1", "c3_pillar_1", "conceptually_related_to", "chủ thể cách mạng XHCN", "EXTRACTED", 1.0),
        ("c2_concept_3", "c4_concept_2", "conceptually_related_to", "giữ vai trò lãnh đạo dân chủ XHCN", "EXTRACTED", 1.0),
        ("c2_concept_5", "c1_practice_vn", "conceptually_related_to", "kết hợp phong trào yêu nước tại VN", "INFERRED", 0.85),
        ("c3_concept_1", "c1_concept_1", "conceptually_related_to", "cụ thể hóa quy luật hình thái KT-XH", "EXTRACTED", 1.0),
        ("c3_concept_3", "c3_practice_vn", "implements", "định hướng con đường quá độ VN", "EXTRACTED", 1.0),
        ("c3_concept_4", "c4_concept_4", "conceptually_related_to", "bao gồm đặc trưng Nhà nước pháp quyền XHCN", "EXTRACTED", 1.0),
        ("c3_concept_4", "c6_pillar_1", "conceptually_related_to", "bảo đảm bình đẳng, đoàn kết dân tộc", "EXTRACTED", 1.0),
        ("c4_concept_2", "c4_concept_3", "conceptually_related_to", "nền tảng xây dựng Nhà nước XHCN", "EXTRACTED", 1.0),
        ("c4_concept_3", "c5_pillar_2", "cites", "chuyên chính vô sản là hình thức liên minh đặc biệt", "EXTRACTED", 1.0),
        ("c4_concept_4", "c4_practice_vn", "implements", "thực thi quyền làm chủ nhân dân VN", "EXTRACTED", 1.0),
        ("c5_concept_1", "c3_pillar_2", "conceptually_related_to", "biến đổi theo kinh tế nhiều thành phần TKQĐ", "EXTRACTED", 1.0),
        ("c5_concept_3", "c2_concept_4", "semantically_similar_to", "gắn trí thức hóa với phát triển kinh tế tri thức", "INFERRED", 0.85),
        ("c5_practice_vn", "c6_practice_vn", "conceptually_related_to", "củng cố khối đại đoàn kết toàn dân tộc", "INFERRED", 0.85),
        ("c6_concept_3", "c2_pillar_1", "conceptually_related_to", "gắn giải phóng dân tộc với giải phóng giai cấp", "EXTRACTED", 1.0),
        ("c6_concept_4", "c6_practice_vn", "implements", "thực hiện chính sách tôn giáo tại VN", "EXTRACTED", 1.0),
        ("c7_pillar_2", "c2_concept_1", "conceptually_related_to", "xóa bỏ tư hữu TLSX giải phóng phụ nữ", "EXTRACTED", 1.0),
        ("c7_concept_4", "c4_practice_vn", "conceptually_related_to", "thể chế hóa bằng pháp luật Nhà nước XHCN", "INFERRED", 0.85),
        ("c7_practice_vn", "c5_practice_vn", "semantically_similar_to", "xây dựng tế bào xã hội lành mạnh trong CNH-HĐH", "INFERRED", 0.75),
        ("ch_1", "ch_2", "conceptually_related_to", "đặt cơ sở lý luận cho SMLS GCCN", "EXTRACTED", 1.0),
        ("ch_2", "ch_3", "conceptually_related_to", "chuyển biến sang CNXH và TKQĐ", "EXTRACTED", 1.0),
        ("ch_3", "ch_4", "conceptually_related_to", "xây dựng chế độ chính trị và nhà nước mới", "EXTRACTED", 1.0),
        ("ch_3", "ch_5", "conceptually_related_to", "chuyển biến cơ cấu xã hội trong TKQĐ", "EXTRACTED", 1.0),
        ("ch_4", "ch_6", "conceptually_related_to", "bảo đảm quyền bình đẳng dân tộc, tôn giáo bằng pháp luật", "INFERRED", 0.85),
        ("ch_5", "ch_7", "conceptually_related_to", "tác động tới biến đổi gia đình trong TKQĐ", "INFERRED", 0.85),
    ]
    for src, tgt, rel, lbl, conf, sc in cross_links:
        add_edge(src, tgt, rel, lbl, conf, sc)

    extraction = {
        "nodes": nodes,
        "edges": edges,
        "hyperedges": [],
        "input_tokens": 0,
        "output_tokens": 0,
    }
    return extraction, meta, edges


def main():
    theory = json.loads(Path("src/data/theory.json").read_text(encoding="utf-8"))
    sys_data = json.loads(Path("src/data/systematization.json").read_text(encoding="utf-8"))

    md_root = Path("scripts/ingest/extracted/chapters_md").resolve()
    detection = detect(md_root)
    extraction, meta, raw_edges = build_semantic_extraction(theory, sys_data)

    Path("graphify-out").mkdir(parents=True, exist_ok=True)
    diag = diagnose_extraction(extraction, directed=False, root=md_root)
    print("Graphify diagnostics:", diag)

    G = build_from_json(extraction, root=md_root, directed=False)
    communities = cluster(G)
    cohesion = score_all(G, communities)
    gods = god_nodes(G, top_n=10)
    surprises = surprising_connections(G, communities, top_n=8)

    # Name each community in clean academic Vietnamese based on its dominant chapter(s)
    ch_names = {c["number"]: c["shortTitle"] for c in theory["chapters"]}
    labels = {}
    comm_descriptions = {}
    for cid, node_ids in communities.items():
        ch_counts = {}
        for nid in node_ids:
            m = meta.get(nid)
            if m:
                ch_counts[m["chapterNumber"]] = ch_counts.get(m["chapterNumber"], 0) + 1
        top_chs = sorted(ch_counts.items(), key=lambda x: (-x[1], x[0]))
        if len(top_chs) == 1:
            cnum = top_chs[0][0]
            labels[cid] = f"Cụm Ch.{cnum}: {ch_names[cnum]}"
            comm_descriptions[cid] = f"Hệ thống khái niệm, trụ cột và thực tiễn Việt Nam của Chương {cnum} ({ch_names[cnum]})."
        elif top_chs:
            main_names = " & ".join(f"Ch.{c}" for c, _ in top_chs[:2])
            labels[cid] = f"Cụm liên kết {main_names}"
            comm_descriptions[cid] = (
                "Cụm khái niệm giao thoa giữa "
                + ", ".join(f"Chương {c} ({ch_names[c]})" for c, _ in top_chs[:3])
                + "."
            )
        else:
            labels[cid] = f"Cụm kiến thức {cid}"
            comm_descriptions[cid] = "Cụm khái niệm liên thông trong giáo trình CNXHKH."

    questions = suggest_questions(G, communities, labels)
    wrote = to_json(G, communities, "graphify-out/graph.json", force=True, community_labels=labels)
    report = generate(
        G,
        communities,
        cohesion,
        labels,
        gods,
        surprises,
        detection,
        {"input": 0, "output": 0},
        str(md_root),
        suggested_questions=questions,
    )
    Path("graphify-out/GRAPH_REPORT.md").write_text(report, encoding="utf-8")

    # Convert & enrich into src/data/graph.json matching GraphData in src/types/study.ts
    g_raw = json.loads(Path("graphify-out/graph.json").read_text(encoding="utf-8"))
    # Map node -> communityId
    node_to_comm = {}
    for cid, nids in communities.items():
        for nid in nids:
            node_to_comm[nid] = int(cid)

    degree_map = {n: G.degree(n) for n in G.nodes()}
    max_deg = max(degree_map.values()) if degree_map else 1

    graph_nodes = []
    for nid, m in meta.items():
        deg = degree_map.get(nid, 1)
        imp = min(100, int(0.65 * m["importance_hint"] + 35 * (deg / max_deg)))
        graph_nodes.append({
            "id": nid,
            "label": m["label"],
            "chapterId": m["chapterId"],
            "chapterNumber": m["chapterNumber"],
            "communityId": node_to_comm.get(nid, 0),
            "type": m["type"],
            "summary": m["summary"],
            "theorySectionId": m["theorySectionId"],
            "systematizationNodeId": m["systematizationNodeId"],
            "relatedQuizIds": [],
            "importance": imp,
        })

    # Map edge Vietnamese labels from raw_edges
    vi_label_map = {}
    for e in raw_edges:
        vi_label_map[(e["source"], e["target"])] = e["label_vi"]
        vi_label_map[(e["target"], e["source"])] = e["label_vi"]

    graph_edges = []
    seen_e = set()
    for idx_e, e in enumerate(raw_edges, start=1):
        s, t = e["source"], e["target"]
        if (s, t) in seen_e or (t, s) in seen_e:
            continue
        seen_e.add((s, t))
        cross = meta[s]["chapterId"] != meta[t]["chapterId"]
        graph_edges.append({
            "id": f"e-{idx_e}",
            "source": s,
            "target": t,
            "relation": e["relation"],
            "label": e["label_vi"],
            "crossChapter": cross,
            "confidence": "EXTRACTED" if e["confidence"] == "EXTRACTED" else "INFERRED",
        })

    graph_communities = []
    for cid in sorted(communities.keys()):
        nids = communities[cid]
        ch_ids = sorted(
            {meta[nid]["chapterId"] for nid in nids if nid in meta},
            key=lambda x: int(x.split("-")[1]),
        )
        graph_communities.append({
            "id": int(cid),
            "label": labels[cid],
            "description": comm_descriptions[cid],
            "chapterIds": ch_ids,
            "nodeCount": len(nids),
        })

    graph_data = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "nodes": graph_nodes,
        "edges": graph_edges,
        "communities": graph_communities,
    }
    Path("src/data/graph.json").write_text(json.dumps(graph_data, indent=2, ensure_ascii=False), encoding="utf-8")
    print(
        f"Graphify wrote={wrote}: graphify-out/graph.json & src/data/graph.json "
        f"({len(graph_nodes)} nodes, {len(graph_edges)} edges, {len(graph_communities)} communities, "
        f"crossChapter={sum(1 for e in graph_edges if e['crossChapter'])})"
    )


if __name__ == "__main__":
    main()
