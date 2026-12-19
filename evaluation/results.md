# SemantiVenue ranking benchmark

Papers evaluated: 43 of 45 (excluded: 2).
Fusion weights: retrieval 0.4, rerank 0.6; top 5 shown to users.

| Method | Hit@1 | Hit@3 | Hit@5 | MRR@5 | Field@1 | FieldPrec@5 | Recall@20 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| retrieval only | 0.23 | 0.42 | 0.63 | 0.35 | 0.63 | 0.49 | 1.00 |
| cross-encoder | 0.12 | 0.30 | 0.40 | 0.22 | 0.28 | 0.28 | 1.00 |
| previous formula | 0.12 | 0.28 | 0.35 | 0.20 | 0.23 | 0.23 | 1.00 |
| current formula | 0.19 | 0.42 | 0.60 | 0.32 | 0.44 | 0.41 | 1.00 |

## Current formula by field

| Field | Papers | Hit@1 | Hit@5 | Field@1 |
| --- | --- | --- | --- | --- |
| AI | 3 | 0.00 | 0.00 | 0.00 |
| Computer Vision | 10 | 0.10 | 0.50 | 0.70 |
| Data Mining | 3 | 0.00 | 1.00 | 0.00 |
| Machine Learning | 12 | 0.25 | 0.50 | 0.50 |
| NLP | 8 | 0.12 | 0.88 | 0.25 |
| Robotics | 3 | 0.33 | 0.67 | 0.67 |
| Speech | 4 | 0.50 | 0.75 | 0.50 |

## Excluded papers

- 2004.12832: fetch failed: HTTPError
- 2002.02126: fetch failed: HTTPError
