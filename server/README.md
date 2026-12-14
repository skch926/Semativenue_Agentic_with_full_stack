# SemantiVenue Express API

The Express service owns application accounts, authorization, paper/analysis
history, saved recommendations, and dashboard data. Python remains responsible
for all paper analysis. This phase does not add the React client.

## Folder guide

```text
server/
├── src/
│   ├── config/             # Environment parsing and MongoDB connection
│   ├── controllers/        # Request handlers and database operations
│   ├── middleware/         # JWT auth, upload, validation, and API errors
│   ├── models/             # Mongoose schemas and indexes
│   ├── routes/             # URL-to-middleware/controller wiring
│   ├── services/           # FastAPI client and local PDF storage
│   ├── utils/              # API errors, async wrapper, JWT and safe user view
│   ├── validators/         # Input validation rules
│   ├── app.js              # Express middleware and route registration
│   └── server.js           # Config validation, Mongo connection, process start
├── tests/                  # Node test runner integration suite
├── uploads/                # Local PDF storage; ignored by Git
├── .env.example            # Environment variable template
└── package.json            # Runtime and test dependencies/scripts
```

Important files:

- `src/config/env.js` reads `server/.env` and validates required runtime values.
- `src/config/db.js` opens the Mongoose connection before the HTTP server starts.
- `src/models/User.js`, `Paper.js`, `Analysis.js`, and `SavedRecommendation.js`
  define the database relationships and indexes.
- `src/controllers/` contains the endpoint behavior. Each controller is scoped
  to the authenticated user's ID for personal records.
- `src/services/aiService.js` forwards multipart input to FastAPI and checks its
  response shape. It contains no AI logic.
- `src/services/fileStorageService.js` validates PDF signatures and stores
  uploaded files outside MongoDB.
- `src/middleware/authMiddleware.js` verifies JWTs and checks token versions.
- `src/app.js` assembles security middleware and routes; importing it does not
  start a listening server, which makes it usable by tests.
- `src/server.js` validates configuration, connects to MongoDB, then listens
  and closes cleanly on shutdown signals.
- `tests/api.test.js` exercises authentication, authorization, history,
  recommendations, FastAPI communication, file storage, and error handling.

## Data relationships and PDF storage

`Paper.userId` references `User`. `Analysis.userId` references its owner and
`Analysis.paperId` references the paper it analyzes. Recommendations are
subdocuments inside an analysis; `SavedRecommendation` references the analysis
and stores a snapshot of the selected conference. A unique compound index
prevents a user saving the same conference from the same analysis twice.

PDF contents are never stored in MongoDB. Multer first writes to
`server/uploads/.staging/`; valid uploads are moved to
`server/uploads/<user-id>/<random-id>.pdf`. MongoDB stores only file metadata and
a relative storage path. Deleting a paper transactionally removes its analyses
and saved recommendations, then removes its local PDF. This local disk strategy
is intended for development and a single server. A multi-instance production
deployment should replace the storage service with private object storage.

The existing FastAPI response does not include the paper abstract, so the Paper
abstract field remains empty unless a later API contract provides it. Scores
are stored as returned; they are raw model/fusion scores, not acceptance
probabilities. The returned ranking metrics remain the pipeline's score-based
proxy metrics.

## MongoDB connection

The server reads `MONGODB_URI` from `server/.env`. For MongoDB Atlas, create a
database user, allow the server's outbound IP in Network Access, and copy the
connection string into that local file. Keep credentials out of source control.
The API connects before listening and reports database state at `GET /health`.

Paper deletion uses a MongoDB transaction so related database records are
removed together. MongoDB Atlas supports transactions. A local MongoDB test
instance must run as a replica set if you want to exercise paper deletion.

## JWT authentication

Registration validates the supplied fields and hashes the password with
bcryptjs. Login compares the submitted password with that hash and returns a
signed JWT plus a safe user object. Private routes require
`Authorization: Bearer <token>`. JWTs carry the user ID as their subject and a
token version. Changing a password increments the user's token version, which
invalidates previously issued tokens. Password hashes are excluded from normal
Mongoose queries and never appear in response objects.

## Express to FastAPI request flow

1. React will send an authenticated request to Express. The analysis endpoint
   accepts `multipart/form-data` containing either `arxivId` or `file`.
2. Express authenticates the user, validates the input, and records a Paper plus
   a `processing` Analysis document.
3. `aiService.js` sends FastAPI `POST /analyze` as multipart form data using its
   exact field names: `arxiv_id` for arXiv, or `file` for a PDF.
4. FastAPI calls the existing `run_pipeline()` and returns its title,
   conference candidates, scores, explanation, and metrics.
5. Express normalizes that response, stores the completed Analysis, and returns
   the Paper and Analysis documents to the caller.

The default timeout is three minutes to allow for local model inference. Set
`AI_SERVICE_URL` to a private service URL if FastAPI runs on another host; do
not expose the AI service publicly. Restrict that network path and add service
authentication before a production multi-host deployment.

## Setup and start

Use Node.js 20.19 or later. From a terminal:

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Edit `server/.env` and set `MONGODB_URI`, a random `JWT_SECRET` with at least
32 characters, and the FastAPI URL. Start MongoDB Atlas/local MongoDB and the
FastAPI service first. Then run:

```powershell
npm run dev
```

For a non-watch start, use `npm start`. The default Express port is `5000`.
Uploaded PDFs are limited to 20 MiB by default; change
`MAX_UPLOAD_SIZE_BYTES` consistently with FastAPI's upload limit.

## API reference

All responses use `{ "success": true, "data": ... }` on success and
`{ "success": false, "error": { "code": ..., "message": ... } }` on errors.
Private routes require a bearer token. User-owned resources are filtered by
the user ID from the verified token.

### Health

`GET /health` reports whether Express can reach MongoDB. It returns `503` while
the database is disconnected.

### Authentication

| Method and path | Authentication | Purpose |
|---|---|---|
| `POST /api/auth/register` | Public, rate limited | Create account and return user plus JWT |
| `POST /api/auth/login` | Public, rate limited | Verify password and return user plus JWT |
| `GET /api/auth/me` | Required | Return the signed-in user's profile |

Register/login JSON example:

```json
{"name":"A. Researcher","email":"researcher@example.com","password":"paperwork123"}
```

### Papers and analyses

| Method and path | Authentication | Purpose |
|---|---|---|
| `POST /api/papers/analyze` | Required | Submit one arXiv ID or PDF for analysis |
| `GET /api/papers/history` | Required | Paginated history; supports `page`, `limit`, `order`, `q`, and `status` |
| `GET /api/papers/:id` | Required | Read an owned paper and its analyses |
| `DELETE /api/papers/:id` | Required | Delete an owned paper, analyses, saved records, and local PDF |

arXiv analysis uses a multipart field named `arxivId`. PDF analysis uses a
multipart file field named `file`:

```powershell
curl.exe -X POST http://localhost:5000/api/papers/analyze `
  -H "Authorization: Bearer <token>" -F "arxivId=2405.12345"

curl.exe -X POST http://localhost:5000/api/papers/analyze `
  -H "Authorization: Bearer <token>" -F "file=@C:\papers\paper.pdf"
```

The successful analysis response contains `data.paper` and `data.analysis`.
Each item in `analysis.rankedConferences` has a MongoDB subdocument ID that
can be used to save it.

### Recommendations

| Method and path | Authentication | Purpose |
|---|---|---|
| `GET /api/recommendations` | Required | List the user's saved recommendations |
| `POST /api/recommendations/:id/save` | Required | Save a conference using its analysis subdocument ID |
| `DELETE /api/recommendations/:id/save` | Required | Delete a saved record using its saved-recommendation ID |

The `id` has a different source for each operation: POST uses the candidate ID
from `analysis.rankedConferences`; DELETE uses `id` returned in
`GET /api/recommendations`. Both operations verify record ownership.

### Dashboard and profile

| Method and path | Authentication | Purpose |
|---|---|---|
| `GET /api/dashboard/stats` | Required | Database-backed paper/analysis/saved counts and recent activity |
| `GET /api/users/profile` | Required | Read profile |
| `PUT /api/users/profile` | Required | Update `name` and/or `email` |
| `PUT /api/users/change-password` | Required | Verify current password, update hash, invalidate old tokens |

Password change JSON example:

```json
{"currentPassword":"paperwork123","newPassword":"newpaperwork456"}
```

## Environment variables

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | Express listen port |
| `MONGODB_URI` | Application MongoDB connection string |
| `JWT_SECRET` | Random signing secret, at least 32 characters |
| `JWT_EXPIRES_IN` | Token lifetime accepted by jsonwebtoken, default `7d` |
| `AI_SERVICE_URL` | Base URL for the private FastAPI service |
| `AI_SERVICE_TIMEOUT_MS` | FastAPI request timeout, default `180000` |
| `CLIENT_URL` | Allowed browser origin(s), comma-separated if needed |
| `MAX_UPLOAD_SIZE_BYTES` | Express upload cap; default 20 MiB |
| `MONGODB_TEST_URI` | Separate test database URI; database name must include `test` |

## Tests

The integration suite uses Node's built-in test runner, Supertest, and Nock.
It requires a separate MongoDB test database, and will not run unless
`MONGODB_TEST_URI` is set to a database whose name contains `test` and differs
from `MONGODB_URI`. It creates uniquely named records and removes only those
records afterward; it never drops the database. Use a disposable local replica
set or a dedicated Atlas test database, never production credentials.

From `server/`:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/semantivenue_test"
npm test
```

When the test URI is already in `server/.env`, set it there instead. The suite
covers registration, password hashing, duplicate accounts, login failures,
JWT protection, FastAPI success/failure handling, history and dashboard data,
recommendation ownership/save/delete, PDF storage/deletion, and token
invalidation. Paper deletion tests need MongoDB transaction support (a replica
set).

## Known limits

- PDF bytes use local disk and need private object storage for multi-instance
  deployment.
- MongoDB transactions require Atlas or a replica-set MongoDB deployment.
- FastAPI currently returns no abstract, so Express cannot persist one from the
  analysis response.
- AI analysis is synchronous and may take up to the configured timeout; there
  is no background job queue or progress stream in this phase.
- The FastAPI service has no service token yet. Keep it on loopback or a private
  network until service-to-service authentication is added.
- No frontend has been created in this phase.
