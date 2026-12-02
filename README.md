# Aether

Face-Assisted Classroom Attendance and Residential Dining Management System — SD + RDBMS project, IUT.

**Current milestone: Module 01 — Manual Residential Dining.** V001–V008 and the 50-student eligibility demo have passed on the database developer's machine. Build the dining module first; attendance, hall allocation and AI integration come later.

## 1. Team responsibilities

| Member | Work for Module 01 | Branch |
|---|---|---|
| Irtisham | Database, V009 meal-claim procedures, audit triggers, reporting views, permissions | `feature/database-dining` |
| Arkam | Backend setup, database connection, health endpoint, staff authentication, authorization | `feature/backend-core` |
| Sadnan | Dining endpoints, parameterized SQL, API integration and tests | `feature/backend-dining` |
| Abtahi | Entire frontend: four pages, mock data, API integration | `feature/frontend-dining` |
| Tawfiq | Proposed: AI |

Recommended stack: PostgreSQL, Python/FastAPI or Rust/Axum (backend team must agree on **one**), React + TypeScript (frontend). Tailwind CSS is optional. Abtahi does not need Rust or PostgreSQL to start.

## 2. Clone the repository (everyone)

```bash
git clone https://github.com/shahamatirtisham/Aether.git
cd Aether
git switch main
git pull --ff-only origin main
```

Create your assigned branch once (example for Abtahi):

```bash
git switch -c feature/frontend-dining
```

If the branch already exists locally, use `git switch feature/frontend-dining`. Replace the branch name with your own. All commands below assume the repository root unless stated otherwise. Shell blocks use Bash syntax; Fish users can enter `bash` first. Windows users can use WSL or equivalent commands.

## 3. Database setup (database and backend developers)

Install PostgreSQL with the `btree_gist` extension available, and Git. Use PostgreSQL 18 if possible (the tested development version). On a systemd Linux installation:

```bash
sudo systemctl start postgresql
psql --version
sudo -u postgres psql -l
sudo -u postgres psql -c '\du aether*'
```

If PostgreSQL has not been initialized, follow your OS's PostgreSQL setup instructions first.

### Create a fresh local database

Run the first command only if `aether_owner` does not exist; run the second only if `aether` does not exist.

```bash
sudo -u postgres psql -v ON_ERROR_STOP=1 -c 'CREATE ROLE aether_owner NOLOGIN;'
sudo -u postgres createdb -O aether_owner aether
```

If you already created an empty `aether` database with another owner, grant `CREATE ON DATABASE aether TO aether_owner` as the PostgreSQL administrator before applying V001. Do not drop an existing database.

### Apply V001–V008 (fresh database only)

First ensure `main` contains the corrected migrations and the matching seed file. The working schema reported by the database developer uses `departments.department_name` (not `name`) and `programs.name`; the seed must use those same names. The original uploaded files had errors, so do not use them unchanged.

```bash
for file in database/migrations/V00[1-8]__*.sql; do
  echo "Applying $file"
  sudo -u postgres psql -X -d aether -v ON_ERROR_STOP=1 \
    --single-transaction -c 'SET ROLE aether_owner;' -f - < "$file" || break
done
```

Stop if any migration fails. Fix the error and resume from the failed file; never rerun successful migrations blindly. There is no Flyway or automatic migration-history tracker yet. The loop assumes migrations do not contain their own transaction boundaries.

For an existing database, inspect it first and skip migrations already applied:

```bash
sudo -u postgres psql -d aether
```

At the `aether=#` prompt:

```sql
\dn
\dt aether.*
\df aether.f_*
\d aether.departments
\q
```

Expected after V008: 15 application tables and four `f_*` functions.

### Seed and test (local fictional data only)

```bash
sudo -u postgres psql -X -d aether -v ON_ERROR_STOP=1 \
  -c 'SET ROLE aether_owner;' -f - < database/seeds/demo/001_seed_demo_50_students.sql

# Run only after the seed commits successfully.
sudo -u postgres psql -X -d aether -v ON_ERROR_STOP=1 \
  -c 'SET ROLE aether_owner;' -f - < database/tests/001_test_demo_dining.sql
```

Do not run the older three demo seed files as well. The 50-student seed creates a lunch service open for the current Dhaka calendar day. Tests depend on that day and the original demo claims; use a fresh disposable local database for a clean baseline if the fixtures have changed or expired. Never use demo seeds in a live database.

| Student IDs (inclusive) | Expected eligibility |
|---|---|
| `990041101`–`990041125` | `ELIGIBLE` (25) |
| `990041126`–`990041130` | `INELIGIBLE` — no entitlement (5) |
| `990041131`–`990041135` | `INELIGIBLE` — expired entitlement (5) |
| `990041136`–`990041145` | `DUPLICATE` (10) |
| `990041146`–`990041150` | `STUDENT_INACTIVE` (5) |
| `999999999` | `STUDENT_NOT_FOUND` |

Expected: 50 students, 10 existing claims (5 north, 5 south), and `WINDOW_CLOSED` for the future meal.

### Read-only backend connection (local development)

Arkam and Irtisham should coordinate this once per local database. Open `sudo -u postgres psql -d aether`, then execute the SQL below (create the login only if absent):

```sql
CREATE ROLE aether_api LOGIN;
\password aether_api
GRANT CONNECT ON DATABASE aether TO aether_api;
GRANT USAGE ON SCHEMA aether TO aether_api;
GRANT SELECT (student_id, full_name, registry_status)
  ON aether.students TO aether_api;
GRANT SELECT (student_id, valid_from, valid_until)
  ON aether.dining_entitlements TO aether_api;
GRANT SELECT ON aether.meal_services, aether.meal_periods,
  aether.serving_points TO aether_api;
GRANT SELECT (claim_id, service_id, student_id, point_id, claimed_at, cancelled_at)
  ON aether.meal_claims TO aether_api;
GRANT EXECUTE ON FUNCTION aether.f_current_meal_service(),
  aether.f_has_claimed_meal(text,bigint),
  aether.f_meal_eligibility(text,bigint) TO aether_api;
\q
```

Test the connection from the shell (enter the password when prompted):

```bash
psql -h 127.0.0.1 -U aether_api -d aether -c 'SELECT * FROM aether.f_current_meal_service();'
```

These are temporary **read-only** development grants for V008's invoker functions and the dining read APIs, not a production authorization policy. No private student details, writes, role membership or owner privileges are granted. Authentication needs a separate design and any further grants must be reviewed by the database developer.

## 4. Backend — Arkam and Sadnan

Agree on the backend language and merge the initial scaffold early so Sadnan can develop against it. The following are suggested setup commands for a new backend, not commands for an already implemented server.

**Option A — Python/FastAPI (recommended if Rust is unfamiliar)**

```bash
mkdir -p backend
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install fastapi uvicorn 'psycopg[binary,pool]' python-dotenv pytest httpx
python -m pip freeze > requirements.txt
mkdir -p app
# Arkam creates app/main.py with the FastAPI app, then:
python -m uvicorn app.main:app --reload --port 8000
```

After the scaffold is merged, teammates install with `python -m pip install -r requirements.txt` inside their virtual environment.

**Option B — Rust/Axum (only if the team chooses Rust)**

```bash
mkdir -p backend
cd backend
cargo init --bin --name aether_backend # only if Cargo.toml is absent
cargo add axum
cargo add tokio --features full
cargo add sqlx --features runtime-tokio,postgres,chrono
cargo add serde --features derive
cargo add serde_json dotenvy
# Arkam implements the HTTP server, then:
cargo run
```

After the scaffold is merged, use `cargo build`, `cargo run` and `cargo test`. Do not run SQLx migrations separately; database setup uses the SQL files above.

Arkam should commit `backend/.env.example` and document the actual start command. Example environment settings (copy to `.env` and replace the password locally; URL-encode special password characters):

```dotenv
DATABASE_URL=postgresql://aether_api:YOUR_LOCAL_PASSWORD@127.0.0.1:5432/aether
PORT=8000
FRONTEND_ORIGIN=http://localhost:5173
```

Arkam: connection pool, configuration, CORS, error responses, `/health`, secure staff login/logout/session and authorization. Seeded staff rows are **not** login credentials. Coordinate password hashing/session handling and database identity with Irtisham. Never use the owner or `postgres` as the API login.

Sadnan: implement dining routes, bind SQL parameters, return JSON and write integration tests. Do not duplicate SQL eligibility rules in the backend.

```sql
SELECT * FROM aether.f_current_meal_service();
SELECT aether.f_meal_eligibility($1, $2);
SELECT aether.f_has_claimed_meal($1, $2);
```

`$1` and `$2` are PostgreSQL parameter placeholders; use the driver's binding syntax (e.g. SQLx `$1`, psycopg `%s`). Do not concatenate user input into SQL.

### Shared REST API contract (proposed)

Base URL: `http://localhost:8000/api/v1`. Agree on response shapes before implementing and keep them in `docs/api/dining.md`.

| Method and path (relative to base) | Owner | Purpose |
|---|---|---|
| GET `/health` | Arkam | API/database health |
| POST `/auth/login`, `/auth/logout` | Arkam | Staff session |
| GET `/auth/me` | Arkam | Current staff |
| GET `/dining/services/current` | Sadnan | Open meals |
| GET `/dining/serving-points` | Sadnan | North/south counters |
| GET `/dining/students/{id}` | Sadnan | Exact student lookup |
| POST `/dining/eligibility` | Sadnan | Eligibility check |
| POST `/dining/claims` | Sadnan | Record meal (blocked until V009 + authorization) |
| GET `/dining/claims` | Sadnan | Claim history |
| GET `/dining/summary` | Sadnan | Dining statistics |

Example JSON for eligibility:

```json
{"student_id":"990041101","service_id":1}
```

```json
{"student_id":"990041101","full_name":"Demo Student 01","eligibility":"ELIGIBLE","can_claim":true}
```

Claim request: `student_id`, `service_id`, `point_id`, `request_key` (UUID). Response: `result`, `claim_id` (nullable). Retry with the same request key; new action uses a new key. Service/counter IDs are retrieved from the API, not hardcoded. Return an explicit not-implemented response for real claims until database write routines and staff identity integration are ready. Never implement claims as a direct INSERT from the API. Eligibility preview is not a guarantee that a subsequent claim will succeed.

## 5. Frontend — Abtahi (no backend required to start)

Install Node.js LTS and npm. If `frontend/` is empty and has no `package.json`, initialize once:

```bash
mkdir -p frontend
cd frontend
npm create vite@latest . -- --template react-ts
npm install
npm install react-router-dom
npm run dev
```

If the scaffold already exists, use `cd frontend`, `npm ci` (if a lockfile exists; otherwise `npm install`) and `npm run dev`. Open the URL printed by Vite (normally `http://localhost:5173`). Build before submitting: `npm run build`.

Build these four pages:

1. **Staff login:** mock login/logout, invalid credentials and loading states.
2. **Dining dashboard:** meal window, counter statistics, 50 students, 10 served, 25 remaining eligible initially.
3. **Meal check-in:** student ID, name, eligibility, counter selection, confirmation and duplicate prevention in the mock workflow.
4. **Meal history:** student ID/name, meal, counter, time, status and filters.

```text
frontend/src/
├── api/          # client.ts, auth.ts, dining.ts
├── mocks/        # students.json, staff.json, mealServices.json,
│                 # mealClaims.json, mockApi.ts
├── components/
├── layouts/
├── pages/        # Login.tsx, DiningDashboard.tsx,
│                 # MealCheckIn.tsx, MealHistory.tsx
├── hooks/
├── types/
└── App.tsx
```

Generate the 50 mock students using the ID ranges in Section 3. Use 10 existing mock claims split evenly across counters; after a simulated serving update the shared mock state, dashboard and history. Show loading, empty, error and closed-service states. Do not expose private student fields. Mock login is not real security; mock mode must be disabled for real operation.

Suggested `frontend/.env.example` (implement these variables in the API client):

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_USE_MOCKS=true
```

Use the same response types for mock and live APIs. Later switch to `VITE_USE_MOCKS=false` and real authentication without rewriting pages. Never put database credentials in frontend code or Vite environment variables.

## 6. Definition of done — Tawfiq and everyone

- Fresh database setup, seed and tests reproduce the expected 50 results.
- Frontend works in mock mode without backend access; live mode uses real API authentication and database responses.
- End-to-end: serve `990041101` at North, then attempt the same meal at South; second claim is rejected. Two simultaneous requests record exactly one active claim.
- Test unknown, inactive, ineligible, expired and closed-service cases; test retries, authorization and audit records.
- Backend uses restricted database access; all successful claim writes are atomic and audited.
- Setup instructions and API contract are committed; UI builds and integration tests pass.

The live write workflow is not ready with V001–V008 alone. Irtisham must finish V009 (claim/cancel procedures), V010 (audit/protection triggers), and the permissions needed for the API; coordinate staff identity before enabling writes. V011 reporting views and V012 permissions are planned; AI is out of scope for this milestone.

## 7. Git workflow (everyone)

Commit your assigned files only; review changes before staging. Example for Abtahi, from the repository root:

```bash
git status
git add frontend/
git diff --cached
git commit -m "feat: implement dining frontend"
git push -u origin feature/frontend-dining
```

Open a pull request to `main`. Arkam and Sadnan must coordinate shared backend files. Keep `main` working. Ignore `.env`, `.venv/`, `node_modules/`, `dist/`, `target/` and other generated files; commit `.env.example` and dependency manifests/lockfiles. Never commit passwords, tokens, real student data or biometric data.
