# SemantiVenue React client

This is the React workspace for SemantiVenue. It talks to the Express API in
`server/` and displays real account, dashboard, analysis, history, and saved
recommendation data returned by that API.

## Folder guide

```text
client/
├── public/                 # Static files served as-is
├── src/
│   ├── components/
│   │   ├── common/         # Buttons, feedback, confirmation dialog
│   │   ├── layout/         # Auth layout and signed-in application shell
│   │   └── papers/         # Analysis result and recommendation display
│   ├── context/            # Shared authentication state
│   ├── pages/              # Route-level screens
│   ├── services/           # Axios client and endpoint functions
│   ├── utils/              # Validation and display formatting
│   ├── App.jsx             # Public, protected, and workspace routes
│   ├── index.css           # Tailwind entry plus application styling
│   └── main.jsx            # React, router, and auth providers
├── .env.example            # Frontend configuration template
├── package.json            # Scripts and dependencies
└── vite.config.js          # Vite, React, and Tailwind plugins
```

The UI is organized by responsibility: endpoint calls stay in `services/`,
shared session state is in `context/`, and each page composes small reusable
components. This keeps the data flow visible without adding a large state
management library.

## Install and start

Use Node.js 20.19 or later. In a terminal:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Vite runs at `http://localhost:5173`. The API base URL defaults to
`http://localhost:5000`, which matches the Express server's configured default
port. Start Express and FastAPI separately using their own README instructions.

## Environment configuration

`client/.env.example` contains:

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | Express API origin, default `http://localhost:5000` |
| `VITE_MAX_UPLOAD_SIZE_BYTES` | Browser-side PDF size limit, default 20 MiB |

The upload limit must match `MAX_UPLOAD_SIZE_BYTES` in `server/.env`. Restart
Vite after changing a `VITE_` environment variable. Do not put server
credentials, JWTs, or MongoDB connection strings in this client configuration.

The Express API defaults to allowing the browser origin
`http://localhost:5173` through `CLIENT_URL`. If you choose a different Vite
host or port, update `CLIENT_URL` in `server/.env` to match that origin.

## How the client talks to Express

`src/services/apiClient.js` creates one Axios instance. Its request interceptor
adds the bearer token from browser local storage. Endpoint modules unwrap the
backend's `{ success, data }` response and expose functions for auth, papers,
dashboard statistics, saved recommendations, and profile settings. API error
messages and validation details are shown in the relevant form or page.

The client uses these backend routes:

- `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me`
- `GET /api/dashboard/stats`
- `POST /api/papers/analyze`, `GET /api/papers/history`,
  `GET /api/papers/:id`, and `DELETE /api/papers/:id`
- `GET /api/recommendations`, `POST /api/recommendations/:id/save`, and
  `DELETE /api/recommendations/:id/save`
- `GET /api/users/profile`, `PUT /api/users/profile`, and
  `PUT /api/users/change-password`

PDF analysis sends a `FormData` upload in the `file` field. arXiv analysis uses
the `arxivId` field. The analysis screen shows upload progress when the browser
reports it; the remaining model-processing time is not an upload percentage.
Analysis results use the backend's ranked conferences, scores, explanation,
and metrics. Missing fields stay absent rather than being filled with sample
content.

## Main React concepts

- **Functional components** divide the screens into reusable pieces.
- **Hooks** (`useState`, `useEffect`, and `useContext`) hold form values, load
  API data, and share the signed-in user.
- **React Router** separates guest pages from protected workspace pages. A
  protected route redirects to sign-in when no valid session is available.
- **Axios interceptors** attach the JWT and normalize API errors in one place.
- **Controlled forms** keep validation and submission state explicit.

## Authentication flow

After login or registration, the client stores the returned JWT in local
storage and keeps the returned safe user object in `AuthContext`. On page load,
it checks that token with `GET /api/auth/me`. Private API requests send
`Authorization: Bearer <token>`. Signing out clears local storage and returns
to the login page. Changing a password follows the backend contract: the old
token is invalidated, so the client signs out and asks the user to sign in
again.

## Paper analysis flow

The analysis page accepts one arXiv ID or one PDF. It validates arXiv syntax,
PDF extension/type, and the configured size limit before submitting. Express
stores the paper and analysis record, calls FastAPI, then returns the normalized
result. The client navigates to the paper's detail route and renders the
returned rankings. A user can save a venue recommendation or revisit the paper
from history.

## Build and verification

```powershell
npm run build
```

The build checks the frontend bundle. A live API workflow also requires the
Express server, MongoDB, and FastAPI to be available; a successful frontend
build alone does not verify those services or credentials. Verify login,
analysis, deletion, and CORS in the browser against your local services.
