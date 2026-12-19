"""Ground-truth evaluation of SemantiVenue's conference ranking.

Each paper in benchmark_papers.csv has a known publication venue. For every
paper the script runs the project's own parse -> retrieve -> rerank code (the
LLM step is skipped: it explains the ranking but does not change it) and
checks where the true venue lands.

Methods compared on the same 20 retrieved candidates:
  retrieval only    BGE + ChromaDB similarity
  cross-encoder     CrossEncoder score only
  previous formula  0.4 * distance + 0.6 * cross-encoder logit (before the fix)
  current formula   src.reranker.fuse_scores (0-1 scaled fusion)

Metrics:
  Hit@k        true venue is in the top k
  MRR@5        mean of 1/rank of the true venue (0 if outside the top 5)
  Field@1      the top recommendation is in the same research field
  FieldPrec@5  share of the top 5 that are in the same research field
  Recall@20    true venue is among the 20 retrieved candidates

Usage (from the project root):
  .venv\\Scripts\\python.exe evaluation\\run_benchmark.py
Requires internet access (arXiv). Writes evaluation/results.csv and results.md.
"""
import csv
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.environ["CHROMA_DB_PATH"] = str(ROOT / "chroma_db")

from src.paper_processor import process_input  # noqa: E402
from src.retriever import retrieve_candidates  # noqa: E402
from src.reranker import (  # noqa: E402
    FINAL_TOP_N, RERANK_WEIGHT, RETRIEVAL_WEIGHT, cross_encoder, fuse_scores,
)

HERE = Path(__file__).resolve().parent
TOP_K = 5

# "Speech" and "Speech & Signal" are one research field for this evaluation.
FIELD_ALIASES = {"Speech & Signal": "Speech"}


def load_fields():
    conferences = json.loads((ROOT / "data" / "conferences.json").read_text(encoding="utf-8"))
    return {c["name"]: FIELD_ALIASES.get(c["area"], c["area"]) for c in conferences}


def conference_name(doc: str) -> str:
    first = doc.strip().splitlines()[0]
    return first.split(":", 1)[1].strip() if first.startswith("Conference:") else first.strip()


def fetch_paper(arxiv_id: str, attempts: int = 3):
    for attempt in range(1, attempts + 1):
        try:
            return process_input(arxiv_id, True)
        except Exception as error:  # network hiccups / arXiv rate limits
            if attempt == attempts:
                raise
            print(f"  retrying {arxiv_id} after error: {type(error).__name__}", flush=True)
            time.sleep(5 * attempt)


def rank_names(names, scores):
    order = sorted(range(len(names)), key=lambda i: float(scores[i]), reverse=True)
    return [names[i] for i in order]


def main():
    fields = load_fields()
    papers = list(csv.DictReader((HERE / "benchmark_papers.csv").open(encoding="utf-8")))
    methods = ["retrieval only", "cross-encoder", "previous formula", "current formula"]
    rows, excluded = [], []

    for number, paper_row in enumerate(papers, start=1):
        arxiv_id, venue = paper_row["arxiv_id"], paper_row["venue"]
        print(f"[{number}/{len(papers)}] {arxiv_id} ({venue})", flush=True)
        try:
            paper = fetch_paper(arxiv_id)
        except Exception as error:
            excluded.append((arxiv_id, f"fetch failed: {type(error).__name__}"))
            continue
        if paper_row["title_keyword"].lower() not in paper["title"].lower():
            excluded.append((arxiv_id, f"title mismatch: got '{paper['title'][:60]}'"))
            continue
        if venue not in fields:
            excluded.append((arxiv_id, f"venue {venue} not in conferences.json"))
            continue

        query = f"{paper['title']} {paper.get('abstract', '')}"  # same as graph.parse_node
        retrieved = retrieve_candidates(query)
        docs, distances = retrieved["documents"], [float(d) for d in retrieved["distances"]]
        names = [conference_name(d) for d in docs]
        ce = [float(s) for s in cross_encoder.predict([[query, d] for d in docs])]

        scores = {
            "retrieval only": [-d for d in distances],
            "cross-encoder": ce,
            "previous formula": [RETRIEVAL_WEIGHT * d + RERANK_WEIGHT * c for d, c in zip(distances, ce)],
            "current formula": fuse_scores(distances, ce),
        }
        for method in methods:
            ranking = rank_names(names, scores[method])
            rank = ranking.index(venue) + 1 if venue in ranking else None
            top = ranking[:TOP_K]
            rows.append({
                "arxiv_id": arxiv_id,
                "title": paper["title"],
                "venue": venue,
                "field": fields[venue],
                "method": method,
                "rank": rank if rank is not None else "",
                "top5": " | ".join(top),
                "field_top1": int(fields.get(top[0]) == fields[venue]),
                "field_prec5": sum(fields.get(n) == fields[venue] for n in top) / len(top),
                "in_candidates": int(rank is not None),
            })

    write_outputs(rows, excluded, methods, len(papers))


def summarize(rows, method):
    subset = [r for r in rows if r["method"] == method]
    n = len(subset)
    ranks = [r["rank"] for r in subset]
    hit = lambda k: sum(1 for x in ranks if x != "" and x <= k) / n
    return {
        "Hit@1": hit(1), "Hit@3": hit(3), "Hit@5": hit(5),
        "MRR@5": sum(1 / x for x in ranks if x != "" and x <= TOP_K) / n,
        "Field@1": sum(r["field_top1"] for r in subset) / n,
        "FieldPrec@5": sum(r["field_prec5"] for r in subset) / n,
        "Recall@20": sum(r["in_candidates"] for r in subset) / n,
        "n": n,
    }


def write_outputs(rows, excluded, methods, total):
    with (HERE / "results.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    metric_names = ["Hit@1", "Hit@3", "Hit@5", "MRR@5", "Field@1", "FieldPrec@5", "Recall@20"]
    summaries = {m: summarize(rows, m) for m in methods}
    evaluated = summaries[methods[0]]["n"]
    lines = [
        "# SemantiVenue ranking benchmark",
        "",
        f"Papers evaluated: {evaluated} of {total} (excluded: {len(excluded)}).",
        f"Fusion weights: retrieval {RETRIEVAL_WEIGHT}, rerank {RERANK_WEIGHT}; top {FINAL_TOP_N} shown to users.",
        "",
        "| Method | " + " | ".join(metric_names) + " |",
        "| --- | " + " | ".join("---" for _ in metric_names) + " |",
    ]
    for method in methods:
        s = summaries[method]
        lines.append(f"| {method} | " + " | ".join(f"{s[k]:.2f}" for k in metric_names) + " |")

    lines += ["", "## Current formula by field", "", "| Field | Papers | Hit@1 | Hit@5 | Field@1 |", "| --- | --- | --- | --- | --- |"]
    current = [r for r in rows if r["method"] == "current formula"]
    for field in sorted({r["field"] for r in current}):
        group = [r for r in current if r["field"] == field]
        n = len(group)
        h1 = sum(1 for r in group if r["rank"] != "" and r["rank"] <= 1) / n
        h5 = sum(1 for r in group if r["rank"] != "" and r["rank"] <= 5) / n
        f1 = sum(r["field_top1"] for r in group) / n
        lines.append(f"| {field} | {n} | {h1:.2f} | {h5:.2f} | {f1:.2f} |")

    if excluded:
        lines += ["", "## Excluded papers", ""] + [f"- {pid}: {reason}" for pid, reason in excluded]
    (HERE / "results.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
