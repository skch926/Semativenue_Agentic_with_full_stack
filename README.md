# SemantiVenue AI

Agentic Research Paper to Conference Recommendation System using LangGraph.

## AI API service

The FastAPI wrapper for the existing Python pipeline is in `ai_service/`.
It exposes `GET /health` and `POST /analyze` (arXiv ID or PDF upload). See
[the AI service guide](ai_service/README.md) for environment setup, startup,
request examples, response format, and API test instructions. This service
continues to use the existing modules in `src/`; it does not reimplement the
AI pipeline.

## Express application API

The Node.js + Express + MongoDB backend is in `server/`. It provides JWT
authentication, paper analysis history, saved recommendations, dashboard
statistics, and profile endpoints. See [the server guide](server/README.md)
for API details and setup.

## React client

The React + Vite research workspace is in `client/`. See the
[frontend guide](client/README.md) for setup, configuration, and an overview of
the application structure.

## Setup

1. Install Ollama and pull model: `ollama pull llama3.2`
2. `pip install -r requirements.txt`
3. `python build_vector_db.py`
4. `streamlit run app/streamlit_app.py`

## Features
- PDF and arXiv input support
- Embedding retrieval + Cross-encoder re-ranking
- LangGraph agentic workflow
- Local LLM evaluation with explanations
