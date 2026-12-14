"""Tests for the prompt built in src/evaluator.py.

A fake LLM records the prompt instead of calling Ollama, so these tests are fast
and need no running model.
"""
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from langchain_core.messages import AIMessage
from langchain_core.runnables import RunnableLambda

import src.evaluator as evaluator

NEURIPS = (
    "Conference: NeurIPS\n"
    "Scope: Premier machine learning conference.\n"
    "Topics: deep learning, theory"
)
SIGIR = (
    "Conference: SIGIR\n"
    "Scope: Information retrieval research.\n"
    "Topics: search, ranking"
)


class EvaluatorPromptTests(unittest.TestCase):
    def run_with_fake_llm(self, conferences, scores):
        captured = {}

        def fake_llm(prompt_value):
            captured["prompt"] = prompt_value.to_string()
            return AIMessage(content="fake explanation")

        with patch.object(evaluator, "llm", RunnableLambda(fake_llm)):
            result = evaluator.evaluate_with_llm(
                "A Paper", "An abstract.", conferences, scores
            )
        return result, captured["prompt"]

    def test_format_conference_shows_name_score_and_details_once(self):
        entry = evaluator.format_conference(NEURIPS, 0.97612)
        self.assertEqual(
            entry,
            "NeurIPS (score: 0.976)\n"
            "Scope: Premier machine learning conference.\n"
            "Topics: deep learning, theory",
        )

    def test_format_conference_handles_documents_without_prefix(self):
        self.assertEqual(
            evaluator.format_conference("Plain Venue\nScope: x", 0.5),
            "Plain Venue (score: 0.500)\nScope: x",
        )

    def test_prompt_lists_each_conference_exactly_once(self):
        result, prompt = self.run_with_fake_llm([NEURIPS, SIGIR], [0.9, 0.4])

        self.assertEqual(result, "fake explanation")
        self.assertIn("NeurIPS (score: 0.900)", prompt)
        self.assertIn("SIGIR (score: 0.400)", prompt)
        self.assertEqual(prompt.count("Premier machine learning conference."), 1)
        self.assertEqual(prompt.count("Information retrieval research."), 1)
        self.assertNotIn("Description: Conference:", prompt)
        self.assertNotIn("Conference: NeurIPS", prompt)

    def test_prompt_accepts_numpy_scores(self):
        import numpy as np

        _, prompt = self.run_with_fake_llm([NEURIPS], [np.float32(0.25)])
        self.assertIn("NeurIPS (score: 0.250)", prompt)


if __name__ == "__main__":
    unittest.main()
