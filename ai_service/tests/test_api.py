import os
import sys
import types
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from ai_service.app.main import app


def sample_result():
    return {
        "paper_title": "A Test Paper",
        "ranked_conferences": ["Conference A", "Conference B"],
        "scores": [0.9, 0.7],
        "explanation": "The paper aligns with the listed research areas.",
        "metrics": {"ndcg@5": 1.0, "mrr": 1.0},
    }


class AnalysisApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_endpoint(self):
        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(), {"status": "ok", "service": "semantivenue-ai"}
        )

    def test_arxiv_analysis_returns_pipeline_result(self):
        calls = []

        def fake_pipeline(input_path, is_arxiv):
            calls.append((input_path, is_arxiv))
            return sample_result()

        with patch("ai_service.app.main.run_analysis", side_effect=fake_pipeline):
            response = self.client.post("/analyze", data={"arxiv_id": "2405.12345"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["input_type"], "arxiv")
        self.assertEqual(response.json()["paper_title"], "A Test Paper")
        self.assertEqual(calls, [("2405.12345", True)])

    def test_invalid_arxiv_id_is_rejected(self):
        with patch("ai_service.app.main.run_analysis") as pipeline:
            response = self.client.post("/analyze", data={"arxiv_id": "not-an-id"})

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["code"], "invalid_arxiv_id")
        pipeline.assert_not_called()

    def test_both_input_types_are_rejected(self):
        response = self.client.post(
            "/analyze",
            data={"arxiv_id": "2405.12345"},
            files={"file": ("paper.pdf", b"%PDF-1.4\nbody", "application/pdf")},
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"]["code"], "invalid_input")

    def test_pipeline_error_is_sanitized(self):
        with patch(
            "ai_service.app.main.run_analysis",
            side_effect=RuntimeError("private database connection details"),
        ):
            response = self.client.post("/analyze", data={"arxiv_id": "2405.12345"})

        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json()["error"]["code"], "analysis_failed")
        self.assertNotIn("private database connection details", response.text)

    def test_pdf_upload_runs_pipeline_and_removes_temporary_file(self):
        captured = {}

        def fake_pipeline(input_path, is_arxiv):
            captured["path"] = input_path
            captured["is_arxiv"] = is_arxiv
            with open(input_path, "rb") as uploaded_pdf:
                captured["content"] = uploaded_pdf.read()
            return sample_result()

        pdf = b"%PDF-1.4\nexample PDF body"
        with patch("ai_service.app.main.run_analysis", side_effect=fake_pipeline):
            response = self.client.post(
                "/analyze",
                files={"file": ("paper.pdf", pdf, "application/pdf")},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["input_type"], "pdf")
        self.assertFalse(captured["is_arxiv"])
        self.assertEqual(captured["content"], pdf)
        self.assertFalse(os.path.exists(captured["path"]))

    def test_numpy_pipeline_values_are_serialized(self):
        # The real reranker and metrics return NumPy float32/float64 values.
        import numpy as np

        numpy_result = {
            "paper_title": "A Test Paper",
            "ranked_conferences": ["Conference A", "Conference B"],
            "scores": [np.float32(-0.3224), np.float32(-1.8393)],
            "explanation": "The paper aligns with the listed research areas.",
            "metrics": {
                "ndcg@5": np.float64(1.0),
                "top_1_score": np.float32(-0.3224),
                "num_ranked": 2,
                "note": "text",
            },
        }
        fake_module = types.ModuleType("src.pipeline")
        fake_module.run_pipeline = lambda input_path, is_arxiv: numpy_result

        # Patch only the pipeline module so the real run_analysis adapter runs.
        with patch.dict(sys.modules, {"src.pipeline": fake_module}):
            response = self.client.post("/analyze", data={"arxiv_id": "2405.12345"})

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertAlmostEqual(body["scores"][0], -0.3224, places=4)
        self.assertAlmostEqual(body["metrics"]["top_1_score"], -0.3224, places=4)
        self.assertEqual(body["metrics"]["ndcg@5"], 1.0)
        self.assertEqual(body["metrics"]["num_ranked"], 2)

    def test_non_pdf_upload_is_rejected(self):
        response = self.client.post(
            "/analyze",
            files={"file": ("paper.txt", b"text", "text/plain")},
        )

        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["code"], "invalid_file_type")


if __name__ == "__main__":
    unittest.main()
