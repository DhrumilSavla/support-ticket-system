# SupportDesk: Support Ticket Management System

A small full-stack web app. Users raise support tickets and an administrator manages them.

| | |
|---|---|
| **Frontend** | React 19, React Router 7, Tailwind CSS 4, built with Vite |
| **Backend** | Python 3.11+, FastAPI, Pydantic v2 |
| **Database** | MongoDB (MongoDB Atlas, through PyMongo) |
| **Auth** | JWT bearer tokens (PyJWT), passwords hashed with bcrypt |
| **Tests** | pytest + FastAPI TestClient + mongomock (in-memory MongoDB) |

## Live demo

| | |
|---|---|
| **App** | https://support-ticket-system-zeta.vercel.app |
| **API** | https://support-ticket-system-js69.onrender.com |
| **API docs (Swagger)** | https://support-ticket-system-js69.onrender.com/docs |

Log in with the [demo credentials](#demo-credentials). The backend runs on Render's free plan and sleeps after 15 minutes without traffic, so the first request after that can take about a minute.

See [Screenshots](#screenshots) for the main workflows.

## Features

**Core**
- Register, log in and log out. A seeded administrator account. Public registration always creates a regular `user`, and any `role` field sent by a client is ignored.
- **User dashboard:** create tickets, list your own tickets, open a ticket's details. Edit or delete your own tickets while they are **Open**.
- **Admin dashboard:** see every ticket, filter by status or priority, search by title, and change status (Open / In Progress / Resolved) inline in the list or on the detail page with an optional note.
- **Ticket form:** title, description, priority (Low / Medium / High). The server sets creator, status (default `Open`), `created_at` and `updated_at`.
- **Responsive UI:** a table on desktop and stacked cards on mobile. Field-level validation errors, empty states, and success or failure toasts.

**Bonus**
- Dashboard counts by status. Clicking a count filters the list.
- Pagination and sorting (newest, oldest, recently updated).
- Activity history on every ticket: created, edited and status changes, with who made each change and when.
- 18 automated backend tests that cover authentication, validation and ticket permissions.

## Project structure

```
backend/
  app/
    main.py            FastAPI app, CORS, validation-error format, startup (indexes + admin seed)
    config.py          Settings loaded from backend/.env
    database.py        Mongo client, indexes, admin seeding
    security.py        bcrypt hashing, JWT create/verify
    deps.py            get_current_user / require_admin dependencies
    schemas.py         Pydantic request/response models (server-side validation)
    routers/auth.py    /api/auth/*
    routers/tickets.py /api/tickets/*
    seed.py            Sample data script
  tests/               pytest suite (uses mongomock, never touches the real DB)
  requirements.txt
  .env.example
frontend/
  src/
    api/client.js      fetch wrapper + API functions
    context/           AuthContext (session), ToastContext (notifications)
    components/        Layout, route guards, ticket list/form/filters, badges, dialogs…
    pages/             Login, Register, Tickets (user + admin), New/Edit/Detail ticket
  vercel.json          Vercel config (sends all routes to the React app)
  .env.example
docs/screenshots/
render.yaml            Render config for the backend
```

## Setup

### Prerequisites
- Python 3.11 or newer
- Node.js 20 or newer
- A MongoDB database: a free MongoDB Atlas cluster, or a local `mongodb://localhost:27017`

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env        # then edit .env: set MONGODB_URI and a random JWT_SECRET
python -m app.seed          # creates admin, demo users and sample tickets
uvicorn app.main:app --reload --port 8000
```

Interactive API docs are at http://localhost:8000/docs.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

In development, Vite proxies `/api` to `http://localhost:8000`, so you don't need a frontend `.env`. If the frontend is deployed separately, set `VITE_API_URL` to the backend URL (see `frontend/.env.example`) and add the frontend origin to `CORS_ORIGINS` in the backend `.env`.

### 3. Tests

```bash
cd backend
pytest
```

## Deployment

The live demo uses **Render** for the backend and **Vercel** for the frontend. Both deploy automatically from the `main` branch.

**Backend (Render web service)**
- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Environment variables: the same as `backend/.env.example`, plus `PYTHON_VERSION=3.13.5`. Set `CORS_ORIGINS` to the frontend URL.
- `render.yaml` describes the same setup as a Render Blueprint.

**Frontend (Vercel project)**
- Root directory: `frontend` (Vercel detects Vite)
- Environment variable: `VITE_API_URL` = the backend URL, without a trailing slash. It is read at build time, so redeploy after changing it.
- `frontend/vercel.json` sends every route to `index.html`, so refreshing a page like `/tickets/<id>` works.

**Database (MongoDB Atlas)**
- Render's free plan has no fixed IP address, so Atlas Network Access must allow `0.0.0.0/0`.

## Database setup

MongoDB needs no migrations. The schema lives in the Pydantic models (`app/schemas.py`). When the API starts it:
1. creates the indexes (`ensure_indexes` in `app/database.py`), and
2. creates the administrator account from `ADMIN_*` in `.env` if it doesn't exist.

`python -m app.seed` adds two demo users and six sample tickets with activity history. It is safe to run again. Use `python -m app.seed --reset` to wipe all users and tickets and seed again.

Database: `Support_Ticket_DB`

**`users`**
```js
{
  _id: ObjectId,
  user_id: "uuid-string",          // public id, referenced by tickets
  name: "John Doe",
  email: "john@example.com",       // stored lowercase, unique
  password_hash: "$2b$12$...",     // bcrypt
  role: "user" | "admin",
  created_at: ISODate, updated_at: ISODate
}
```
Indexes: `email` (unique), `user_id` (unique).

**`tickets`**
```js
{
  _id: ObjectId,
  title: "Unable to access my account",          // 3–120 chars
  description: "…",                              // 10–2000 chars
  priority: "Low" | "Medium" | "High",
  status: "Open" | "In Progress" | "Resolved",   // default "Open"
  created_by: "user_id",
  activities: [
    { action: "TICKET_CREATED", performed_by: "user_id", description: "Ticket created successfully.", timestamp: ISODate },
    { action: "TICKET_UPDATED", performed_by: "user_id", description: "Updated priority, title.", old_value: "Low", new_value: "High", timestamp: ISODate },
    { action: "STATUS_UPDATED", performed_by: "admin user_id", old_value: "Open", new_value: "In Progress", description: "Admin note…", timestamp: ISODate }
  ],
  created_at: ISODate, updated_at: ISODate
}
```
Indexes: `(created_by, created_at)`, `(status, created_at)`, `(priority, created_at)`, `created_at`.

Activities are embedded in the ticket because they are only ever read together with it and each ticket has a small number of them.

## Demo credentials

| Role | Email | Password |
|---|---|---|
| Admin | `admin@supportdesk.com` | `Admin@123` |
| User | `alice@example.com` | `User@1234` |
| User | `bob@example.com` | `User@1234` |

## API overview

All routes except register and login need `Authorization: Bearer <token>`.

| Method | Route | Who | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | Create a regular user and return a token |
| POST | `/api/auth/login` | public | Return a token |
| GET | `/api/auth/me` | any | Current user |
| GET | `/api/tickets` | any | List tickets (users: own only). Query: `status`, `priority`, `search`, `sort`, `page`, `page_size` |
| GET | `/api/tickets/stats` | any | Counts by status and priority (scoped like the list) |
| POST | `/api/tickets` | any | Create a ticket |
| GET | `/api/tickets/{id}` | owner / admin | Ticket with activity history |
| PATCH | `/api/tickets/{id}` | owner | Edit title/description/priority (Open tickets only) |
| DELETE | `/api/tickets/{id}` | owner | Delete (Open tickets only) |
| PATCH | `/api/tickets/{id}/status` | admin | Change status, with an optional note |

### How access control works
- Every ticket query is scoped on the server: for non-admins the filter always includes `created_by = <current user_id>`. Asking for another user's ticket returns **404**, so the response doesn't reveal whether the ticket exists.
- The role is read from the database on every request. It is not trusted from the token or the client.
- Edit and delete re-check `status: "Open"` in the same database operation, so a ticket an admin has just moved to In Progress can't be changed.
- Search input is regex-escaped before it is used in the MongoDB query.
- Validation errors come back as `422 { detail, errors: { field: message } }`, and the frontend shows each message next to its field.

## Screenshots

### Admin dashboard: all tickets, filters, search and inline status updates
![Admin dashboard](docs/screenshots/01-admin-dashboard.png)

### User dashboard: own tickets with status counts
![User dashboard](docs/screenshots/02-user-dashboard.png)

### Creating a ticket
![Create ticket](docs/screenshots/03-create-ticket.png)

### Ticket detail (admin view): status update with note and activity history
![Ticket detail (admin)](docs/screenshots/04-ticket-detail-admin.png)

The layout is responsive: on phones the ticket table switches to stacked cards and the filters wrap onto separate rows.

## Known limitations
- **Logout is client-side.** The JWT is deleted from `localStorage` and isn't revoked on the server, so a copied token stays valid until it expires (24 h by default). Keeping the token in `localStorage` also exposes it to any XSS. An httpOnly cookie with refresh tokens would be safer.
- No password reset, email verification or rate limiting on login.
- Admins can't edit ticket content or delete tickets. They only change status, which matches the brief.
- Users can't reopen a resolved ticket or add comments. The activity log records system events and admin notes only.
- Search is a case-insensitive substring match on the title. It doesn't use a text index, which is fine at this scale.
- The live demo uses free hosting: the backend sleeps when idle, so the first request after a quiet period is slow.

## AI assistance disclosure
I used an AI coding assistant (Claude by Anthropic) heavily for this project. I chose the technology stack and designed the database schema, and I reviewed, ran and tested the application. I am happy to demonstrate it, walk through the code and make changes during the interview.
