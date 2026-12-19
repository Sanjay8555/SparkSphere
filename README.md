![SparkSphere Social Preview](./sparksphere-social-preview.png)

# SparkSphere — AI-Powered Student Innovation & Research Platform

SparkSphere is a complete, modular, runnable full-stack platform powered by **React + Node.js/Express + Supabase (PostgreSQL)** with **JWT auth**, **Socket.io real-time collaboration**, **multi-source research APIs**, **LLM insights**, **embedding similarity evaluation**, **weighted resource optimization**, **role-based Recharts analytics**, **PDF report export**, and an **Admin Control Center**.

## Tech Stack
- **Frontend:** React 18, Vite, React Router, Axios, Recharts, Socket.io Client, Lucide Icons
- **Backend:** Node.js, Express, `@supabase/supabase-js`, JWT, bcryptjs, Socket.io, PDFKit, express-validator, express-rate-limit
- **Database:** **Supabase (PostgreSQL)** with `pgcrypto` + `vector` (`pgvector`) extensions enabled and Row-Level Security (RLS) protecting all tables
- **AI / Search:** OpenAI (`gpt-4o-mini` / `text-embedding-3-small`) or Google Gemini (`gemini-2.0-flash` / `text-embedding-004`) with automatic **smart structured fallback** if no API key is set
- **External Sources:** arXiv API, **IEEE Papers** (official IEEE Xplore API or free Crossref IEEE `member:263` fallback), Semantic Scholar Graph API, GitHub Search API, and Patents (Lens.org when configured, else OpenAlex + Google Patents fallback)

## Project Structure
```text
MiNi/
├── backend/
│   ├── server.js                  # HTTP + Express + Socket.io entry point
│   ├── supabase/
│   │   └── schema.sql             # Complete PostgreSQL schema (paste in Supabase SQL Editor)
│   ├── .env.example               # Environment variable template
│   └── src/
│       ├── app.js                 # Express app, security, routes, error handler
│       ├── config/                # env.js, supabase.js, socket.js
│       ├── utils/                 # constants.js, mappers.js (snake_case -> camelCase)
│       ├── middleware/            # auth.js, validate.js, rateLimiter.js, metrics.js, errorHandler.js
│       ├── services/              # llmService, embeddingService, explorerService, insightService, evaluationService, resourceService, teammateService, notificationService, auditService, pdfService
│       ├── controllers/           # Route controllers for all 9 modules
│       ├── routes/                # Express routers
│       └── seed/                  # seedData.js & smokeCheck.js
└── frontend/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── api/client.js          # Axios client + JWT interceptor
        ├── context/               # AuthContext, SocketContext
        ├── components/            # Layout, UI primitives, ProtectedRoute, Explorer, Insights, Evaluation, Resources, Collaboration, Live Chat
        ├── pages/                 # Login, Register, Profile, Dashboard, IdeasList, IdeaForm, IdeaDetail, Explore, Notifications, Admin
        └── styles/                # index.css & components.css design system
```

## Quick Start (Supabase Setup in 4 Steps)

### 1. Create a Free Supabase Project & Run Schema
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor → New Query**.
3. Copy and paste the entire contents of `backend/supabase/schema.sql` and click **Run**.

### 2. Configure `backend/.env`
From your Supabase project's **Project Settings → API**, copy:
- **Project URL** → `SUPABASE_URL`
- **`service_role` secret key** → `SUPABASE_SERVICE_ROLE_KEY`

Paste them into `backend/.env`:
```env
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```
> Keep `SUPABASE_SERVICE_ROLE_KEY` strictly on the backend — never expose it in frontend code. RLS is enabled on all tables so direct public browser access is denied by default.

Optionally add `OPENAI_API_KEY` or `GEMINI_API_KEY` to enable live LLM synthesis, evaluation, and embeddings. Without a key, SparkSphere runs smoothly with built-in structured heuristic fallbacks!

### 3. Install & Seed Demo Data
```bash
npm run install:all
npm run seed
```
Demo accounts (password for all: `Password123!`):
- **Student:** `student@sparksphere.edu`
- **Student:** `priya@sparksphere.edu`
- **Student:** `rohan@sparksphere.edu`
- **Mentor:** `mentor@sparksphere.edu`
- **Admin:** `admin@sparksphere.edu`

### 4. Start Both Servers
Terminal 1 (Backend on `http://localhost:5000`):
```bash
npm run dev:backend
```
Terminal 2 (Frontend on `http://localhost:5173`):
```bash
npm run dev:frontend
```
Open `http://localhost:5173`.

## Verification Commands
```bash
npm --prefix backend run test:smoke
npm run build
```

## Key API Endpoints
| Group | Method & Path | Purpose |
|---|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/logout` | JWT authentication |
| Profile | `GET /api/auth/me`, `PUT /api/auth/profile` | Profile view/update |
| Ideas | `GET/POST /api/ideas`, `GET/PUT/DELETE /api/ideas/:id` | Idea CRUD, search, filters |
| Status | `PATCH /api/ideas/:id/status` | Update status + timeline |
| Sources | `GET /api/explore/search`, `GET /api/explore/idea/:ideaId` | Multi-source search + cache |
| Save Source | `POST /api/ideas/:id/sources` | Save research source to idea |
| AI Insights | `POST /api/ideas/:id/insights` | Generate structured insight report |
| Evaluation | `POST /api/ideas/:id/evaluate` | Rubric evaluation + cosine similarity |
| Resources | `POST /api/ideas/:id/resources` | Weighted resource optimization |
| Collab | `GET /api/ideas/:id/teammates/suggestions`, `POST /api/ideas/:id/requests` | AI teammates & join requests |
| Discussion | `GET/POST /api/ideas/:id/comments` | Real-time Socket.io thread |
| Feedback | `GET/POST /api/ideas/:id/feedback` | Mentor feedback (mentor/admin) |
| PDF Export | `GET /api/ideas/:id/report/pdf` | Download PDF insight report |
| Dashboard | `GET /api/dashboard` | Role-based analytics & charts |
| Admin | `/api/admin/users`, `/moderation`, `/monitoring`, `/audit-logs` | Admin control center |
