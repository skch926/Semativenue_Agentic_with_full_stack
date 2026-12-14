# SemantiVenue AI Service

FastAPI exposes the existing Python/LangGraph paper recommendation pipeline to
other application services. This phase adds only the AI service; it does not add
the Express backend or React frontend.

## Run locally

From the repository root (`SemantiVenue-AI_spyder`):

1. Create and activate a Python environment using Python 3.11, which is the
   version documented by the existing project setup.
2. Install the existing pinned dependencies:

   ```powershell
   python -m pip install -r ai_service/requirements.txt
   ```

3. Copy `ai_service/.env.example` to `ai_service/.env` and set local values as
   needed. The existing root `.env` is also loaded as a fallback. Keep both
   actual environment files private.
4. Install/start Ollama and pull the configured model (by default
   `ollama pull llama3.2`). Build the conference database if it does not
   already exist by running `python build_vector_db.py` from the repository
   root. Building replaces the existing database directory, so do this only
   when intentionally rebuilding it.
5. Start the API:

   ```powershell
   python -m ai_service.run
   ```

   The host and port can be changed in `ai_service/.env` or in the process
   environment with `FASTAPI_HOST` and `FASTAPI_PORT`. The default bind is
   loopback. The legacy root `.env` remains a fallback for pipeline settings,
   but its old host setting is not used by this service.

## Endpoints

- `GET /health` returns a liveness response. It does not load models or check
  Ollama/ChromaDB readiness.
- `POST /analyze` accepts `multipart/form-data` with exactly one field:
  - `arxiv_id`, for example `2405.12345` or `2301.01234v2`;
  - `file`, a PDF upload. The default maximum size is 20 MiB and can be changed
    with `MAX_UPLOAD_SIZE_BYTES`.

Successful responses contain `input_type`, `paper_title`,
`ranked_conferences`, `scores`, `explanation`, and `metrics`. The score values
are the existing pipeline's raw fusion scores; they are not probabilities of
acceptance. The metrics are the existing score-based proxy metrics, not
ground-truth recommendation accuracy.

The example environment file lists settings consumed by the current API or
pipeline. The existing retriever still uses the hardcoded BGE model, the
`conferences` collection, and its default retrieval count of 20; those are
existing pipeline choices and are not changed by this API integration. In
particular, the older `EMBEDDING_MODEL`, `CHROMA_COLLECTION_NAME`, and
`RETRIEVAL_TOP_K` settings are not currently consumed by the pipeline.

Example requests:

```powershell
curl.exe http://127.0.0.1:8000/health
curl.exe -X POST -F "arxiv_id=2405.12345" http://127.0.0.1:8000/analyze
curl.exe -X POST -F "file=@C:\papers\paper.pdf;type=application/pdf" http://127.0.0.1:8000/analyze
```

Errors use a consistent shape:

```json
{"error":{"code":"invalid_arxiv_id","message":"The arXiv ID format is invalid."}}
```

The API logs pipeline exceptions server-side and does not return stack traces.
Before exposing it on a network, add service authentication and restrict access
at the network layer.

## API tests

Run the service tests from the repository root with the standard library
`unittest` runner:

```powershell
python -m pip install -r ai_service/requirements-test.txt
python -m unittest discover -s ai_service/tests -v
```

The automated endpoint tests stub the expensive pipeline to verify HTTP
validation, result serialization, and temporary PDF cleanup. They do not claim
to validate model quality or a live Ollama/ChromaDB installation. For a live
smoke check, start the API and call `/health`, then submit a known arXiv ID or
PDF with the required model and conference database available.
