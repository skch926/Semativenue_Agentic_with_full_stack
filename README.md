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
└── execution_steps.txt   step-by-step Windows setup guide
```

## Quick start (Windows, Command Prompt)

Full beginner-friendly instructions are in [execution_steps.txt](execution_steps.txt).

**Prerequisites:** Python 3.11, Node.js 20.19+, Git, [Ollama](https://ollama.com/download),
and a MongoDB Atlas cluster (your IP added under *Network Access*).

**One-time setup**

```bat
ollama pull llama3.2

git clone https://github.com/skch926/semantivenue-fullstack.git
cd semantivenue-fullstack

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

:: FastAPI and reranker tests
.venv\Scripts\python.exe -m unittest discover -s ai_service/tests -v
```

## Notes and limitations

- **Speed:** the LLM runs locally on the CPU. On low-end hardware one analysis can take
  25–35 minutes (the retrieval and reranking steps take about 2 minutes). A machine with
  a modern CPU or a GPU is much faster.
- **Scores** are model ranking scores from 0 to 1, not acceptance probabilities.
- **Metrics:** the NDCG and MRR values shown with an analysis are computed from the
  system's own scores, not from labelled ground truth, so they are not accuracy
  measurements.
- `app/streamlit_app.py` is the original Streamlit prototype and is no longer the main interface.
