"""Tests for the score fusion in src/reranker.py.

The real CrossEncoder is replaced by a fake before src.reranker is imported,
so these tests run in seconds and never download or load a model.
"""
import importlib
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


class FakeCrossEncoder:
    """Returns preset relevance logits, one per (query, document) pair."""

    logits = []

    def __init__(self, *args, **kwargs):
        pass

    def predict(self, pairs):
        return list(self.logits[: len(pairs)])


def load_reranker():
    fake_module = types.ModuleType("sentence_transformers")
    fake_module.CrossEncoder = FakeCrossEncoder
    with patch.dict(sys.modules, {"sentence_transformers": fake_module}):
        sys.modules.pop("src.reranker", None)
        module = importlib.import_module("src.reranker")
    sys.modules.pop("src.reranker", None)
    return module


class FuseScoresTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reranker = load_reranker()
        # Pin the weights so the test does not depend on .env values.
        cls.reranker.RETRIEVAL_WEIGHT = 0.4
        cls.reranker.RERANK_WEIGHT = 0.6
        cls.reranker.FINAL_TOP_N = 2

    def test_lower_distance_scores_higher_when_rerank_is_equal(self):
        fused = self.reranker.fuse_scores([0.6, 0.9], [-3.0, -3.0])
        self.assertGreater(fused[0], fused[1])

    def test_scores_are_on_zero_to_one_scale_with_weights(self):
        # Candidate 0 is best on both signals, candidate 2 worst on both.
        fused = self.reranker.fuse_scores([0.6, 0.8, 1.0], [-1.0, -5.0, -9.0])
        self.assertAlmostEqual(fused[0], 1.0)
        self.assertAlmostEqual(fused[1], 0.5)
        self.assertAlmostEqual(fused[2], 0.0)

    def test_weights_decide_between_conflicting_signals(self):
        # A: best retrieval, worst rerank -> 0.4. B: the opposite -> 0.6.
        fused = self.reranker.fuse_scores([0.6, 0.9], [-8.0, -2.0])
        self.assertAlmostEqual(fused[0], 0.4)
        self.assertAlmostEqual(fused[1], 0.6)

    def test_identical_values_do_not_divide_by_zero(self):
        fused = self.reranker.fuse_scores([0.7, 0.7], [-4.0, -4.0])
        self.assertEqual(fused, [1.0, 1.0])

    def test_rerank_candidates_returns_best_first(self):
        FakeCrossEncoder.logits = [-6.0, -1.0, -3.0]
        docs, scores = self.reranker.rerank_candidates(
            "query", ["far doc", "best doc", "middle doc"], [0.9, 0.6, 0.7]
        )
        self.assertEqual(docs, ["best doc", "middle doc"])
        self.assertAlmostEqual(float(scores[0]), 1.0)
        self.assertGreater(float(scores[0]), float(scores[1]))
        for score in scores:
            self.assertGreaterEqual(float(score), 0.0)
            self.assertLessEqual(float(score), 1.0)


if __name__ == "__main__":
    unittest.main()
