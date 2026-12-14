import os
import logging
import numpy as np
from dotenv import load_dotenv
from sentence_transformers import CrossEncoder

load_dotenv()
logger = logging.getLogger(__name__)

# Fix for torch + streamlit compatibility
import torch
torch.classes.__path__ = []

cross_encoder = CrossEncoder(
    os.getenv("RERANKER_MODEL", "cross-encoder/ms-marco-MiniLM-L-6-v2"),
    device="cpu"
)

RETRIEVAL_WEIGHT = float(os.getenv("RETRIEVAL_WEIGHT", 0.4))
RERANK_WEIGHT = float(os.getenv("RERANK_WEIGHT", 0.6))
FINAL_TOP_N = int(os.getenv("FINAL_TOP_N", 5))

def min_max_scale(values) -> list:
    """Rescale values to 0..1 across the candidate set (all 1.0 if they are equal)."""
    values = [float(v) for v in values]
    if not values:
        return []
    low, high = min(values), max(values)
    if high == low:
        return [1.0] * len(values)
    return [(v - low) / (high - low) for v in values]

def fuse_scores(retrieval_distances: list, rerank_scores: list) -> list:
    """Combine retrieval and cross-encoder scores; higher result = better match.

    ChromaDB returns a distance (lower = more similar), so it is negated before
    scaling. Both signals are min-max scaled to 0..1 over the retrieved
    candidates, so the configured weights compare values on the same scale.
    """
    retrieval_similarity = min_max_scale([-float(d) for d in retrieval_distances])
    rerank_relevance = min_max_scale(rerank_scores)
    return [RETRIEVAL_WEIGHT * s + RERANK_WEIGHT * r
            for s, r in zip(retrieval_similarity, rerank_relevance)]

def rerank_candidates(query: str, candidates: list, retrieval_scores: list):
    logger.info("Performing cross-encoder re-ranking...")

    pairs = [[query, doc] for doc in candidates]
    rerank_scores = cross_encoder.predict(pairs)

    # retrieval_scores are ChromaDB distances (lower = better).
    fused_scores = fuse_scores(retrieval_scores, rerank_scores)
    
    sorted_indices = np.argsort(fused_scores)[::-1]
    top_docs = [candidates[i] for i in sorted_indices[:FINAL_TOP_N]]
    top_scores = [fused_scores[i] for i in sorted_indices[:FINAL_TOP_N]]
    
    logger.info(f"Re-ranking completed. Selected top {FINAL_TOP_N} conferences.")
    return top_docs, top_scores