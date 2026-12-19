# SemantiVenue AI

Research paper → conference recommendation system built on an agentic RAG
pipeline (LangGraph), with a full-stack web application around it.

Upload a PDF or enter an arXiv ID, and SemantiVenue recommends the five most
suitable academic conferences, with an LLM-written explanation for each.

## Architecture

```
React (client, :5173)
   │  HTTP + JWT
   ▼
Node.js / Express (server, :5000) ── MongoDB Atlas (users, papers, analyses, saved venues)
   │  multipart HTTP
   ▼
FastAPI (ai_service, :8000)
   │
   ▼
LangGraph pipeline (src/)
   parse ──► retrieve ──► rerank ──► evaluate
   PyMuPDF   BGE +        Cross-     Llama 3.2
   / arXiv   ChromaDB     Encoder    via Ollama
```

| Stage | Implementation |
| --- | --- |
| Parse | PDF text via PyMuPDF, or paper metadata from the arXiv API |
| Retrieve | `BAAI/bge-base-en-v1.5` embeddings, top 20 conferences from ChromaDB |
| Rerank | `cross-encoder/ms-marco-MiniLM-L-6-v2`; retrieval similarity and rerank scores are scaled to 0–1 and fused (0.4 / 0.6), top 5 kept |
| Evaluate | `llama3.2` through Ollama explains the fit of the top conferences |

## Tech stack

- **AI / ML:** Python 3.11, LangChain, LangGraph, ChromaDB, Sentence Transformers, Ollama
- **AI API:** FastAPI, Uvicorn
- **Backend:** Node.js 20+, Express 5, MongoDB Atlas, Mongoose, JWT, bcrypt, Multer
- **Frontend:** React 19, Vite, React Router, Tailwind CSS, Axios

## Project structure

```
├── src/                  AI pipeline (paper_processor, retriever, reranker, evaluator, graph, pipeline)
├── data/                 conferences.json (source data for the vector database)
├── build_vector_db.py    builds chroma_db/ from data/conferences.json
├── ai_service/           FastAPI wrapper around src/          → ai_service/README.md
├── server/               Express + MongoDB API                → server/README.md
├── client/               React web application                → client/README.md
├── evaluation/           ground-truth benchmark (papers with known venues) and results
└── execution_steps.txt   step-by-step Windows setup guide
```

## Quick start (Windows, Command Prompt)

Full beginner-friendly instructions are in [execution_steps.txt](execution_steps.txt).

**Prerequisites:** Python 3.11, Node.js 20.19+, Git, [Ollama](https://ollama.com/download),
and a MongoDB Atlas cluster (your IP added under *Network Access*).

**One-time setup**

```bat
ollama pull llama3.2

git clone https://github.com/skch926/Semativenue_Agentic_with_full_stack.git
cd Semativenue_Agentic_with_full_stack

py -3.11 -m venv .venv
.venv\Scripts\activate
pip install -r ai_service\requirements.txt
python build_vector_db.py

copy server\.env.example server\.env
copy client\.env.example client\.env
cd server && npm install && cd ..
cd client && npm install && cd ..
```

Then create the root `.env` (AI settings, see `execution_steps.txt`, Step 6) and fill in
`server\.env`: `JWT_SECRET`, `MONGODB_URI` and `AI_SERVICE_TIMEOUT_MS=2400000`.

> `build_vector_db.py` deletes and rebuilds `chroma_db/`. Run it only once, or when
> `data/conferences.json` changes.

**Run (three Command Prompt windows, Ollama running)**

```bat
:: Window 1 - AI service
cd ai_service
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

:: Window 2 - backend
cd server
npm run dev

:: Window 3 - frontend
cd client
npm run dev
```

Open <http://localhost:5173>, register, and analyze a PDF or an arXiv ID.

## Features

- PDF upload and arXiv ID input
- Semantic retrieval (BGE + ChromaDB) with cross-encoder reranking
- LangGraph agentic workflow with local LLM explanations (no paid API)
- User accounts with JWT authentication, profile and password change
- Analysis history, paper details, saved venues and a dashboard
- Interrupted analyses are marked as failed automatically when the server restarts

## Tests

```bat
:: Express integration tests (needs MONGODB_TEST_URI pointing to a separate test database)
cd server
npm test

:: FastAPI, reranker and LLM-prompt tests
.venv\Scripts\python.exe -m unittest discover -s ai_service/tests -v
```

## Evaluation

The ranking is measured against **real publication venues**: 45 well-known arXiv papers
whose venue is one of the 27 conferences (`evaluation/benchmark_papers.csv`). The LLM is
not part of this test because it explains the ranking but does not change it.

```bat
.venv\Scripts\python.exe evaluation\run_benchmark.py
```

Latest run, 43 papers evaluated (2 could not be downloaded from arXiv):

| Method | Hit@1 | Hit@3 | Hit@5 | MRR@5 | Right field at #1 |
| --- | --- | --- | --- | --- | --- |
| Retrieval only (BGE) | 0.23 | 0.42 | 0.63 | 0.35 | 0.63 |
| Cross-encoder only | 0.12 | 0.30 | 0.40 | 0.22 | 0.28 |
| Previous fusion formula | 0.12 | 0.28 | 0.35 | 0.20 | 0.23 |
| **Current fusion formula** | 0.19 | 0.42 | **0.60** | 0.32 | 0.44 |

- *Hit@k*: the paper's real venue is among the top *k* recommendations.
- *MRR@5*: the average of 1 / rank of the real venue (0 if it is not in the top 5).
- Fixing the fusion formula raised Hit@5 from **35% to 60%**.
- Retrieval alone is as strong as the fused ranking, and better at picking the right
  field first, so the general-purpose cross-encoder does not add accuracy yet.
- Exact-venue scores are a strict target: many papers would fit NeurIPS, ICML or ICLR
  equally well. With 43 papers, differences of a few points are within noise.

Full results by field are in [evaluation/results.md](evaluation/results.md). The app
shows ranking scores, not these accuracy figures, for each individual analysis.

## Strengths

- **Private and free to run:** the whole AI pipeline (embeddings, reranking and the LLM)
  runs locally through Ollama. Papers never leave the machine, and no paid API is needed.
- **Two-stage ranking:** fast semantic retrieval narrows 27 conferences to 20 candidates,
  then a cross-encoder re-reads each paper–conference pair, and both signals are combined
  on a common 0–1 scale.
- **Explainable results:** every recommendation comes with an LLM explanation of the fit,
  strengths, risks and suggested improvements, not just a score.
- **Clean, layered architecture:** React, Express, FastAPI and the LangGraph pipeline are
  separate services with clear interfaces, so each can be developed, tested and replaced
  on its own. The web layer wraps the original pipeline without rewriting it.
- **Security built in:** bcrypt password hashing, JWT sessions that are invalidated on
  password change, input validation, rate limiting, PDF signature checks, Helmet headers
  and per-user ownership checks on every record.
- **Measured, not assumed:** ranking quality is checked against a ground-truth benchmark
  of published papers, so every change to the ranking can be compared with real numbers.
- **Tested and resilient:** Express integration tests run against an isolated test
  database, FastAPI and reranker unit tests run in seconds, and analyses interrupted by a
  server restart are recovered automatically instead of staying "processing" forever.

## Scope for improvement

- **Speed:** the local LLM runs on the CPU, so one analysis can take 25–35 minutes on
  low-end hardware (retrieval and reranking take about 2 minutes). A GPU, a smaller
  model or a hosted LLM would bring this down to seconds or a few minutes.
- **Background jobs:** running each analysis as a background job, with progress shown in
  the browser, would let users close the page and come back to the result.
- **Ranking accuracy:** the real venue is in the top 5 for 60% of benchmark papers and
  ranked first for about 20%. Re-weighting the fusion (tested on a held-out split) and a
  larger benchmark covering every field are the next steps.
- **Larger and richer data:** the knowledge base covers 27 conferences. Adding more venues,
  journals, deadlines and acceptance rates would widen its usefulness.
- **Domain-tuned reranking:** the cross-encoder is trained on web search data, and the
  benchmark shows it does not yet improve accuracy; a model fine-tuned on paper–venue
  pairs should rank more precisely.
- **Deployment:** Docker images and a cloud deployment guide would make the project
  easier to run anywhere.

Scores are ranking scores from 0 to 1, not acceptance probabilities.
`app/streamlit_app.py` is the original Streamlit prototype and is no longer the main interface.
