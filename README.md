# PostgreSQL setup

## 1. Start PostgreSQL

Install PostgreSQL and its command-line client, `psql`, if needed. On Ubuntu or Debian, run:

```bash
sudo apt install postgresql postgresql-client
sudo systemctl start postgresql
```

Check that the local server is accepting connections:

```bash
pg_isready -h localhost -p 5432
```

## 2. Create a local user and database

On Linux, open psql as the PostgreSQL administrator:

```bash
sudo -u postgres psql
```

At the psql prompt, run these commands once. The password command prompts you to enter a local development password.

```sql
CREATE ROLE aether_dev LOGIN;
\password aether_dev
CREATE DATABASE aether OWNER aether_dev;
\q
```

## 3. Verify the connection

Back in your terminal, connect as the new user:

```bash
psql -h localhost -p 5432 -U aether_dev -d aether -c "SELECT current_database(), current_user;"
```

Enter the password you set in step 2. The result should show database `aether` and user `aether_dev`.

## 4. Create the first tables

The SQL files in `database/migrations/` are drafts. Fill in migration 001 using the [migration guide](docs/migration.md#001--register-one-student). Then run it from the repository root.

```bash
psql -h localhost -p 5432 -U aether_dev -d aether -X -v ON_ERROR_STOP=1 -f database/migrations/001_student_management.sql
psql -h localhost -p 5432 -U aether_dev -d aether -c '\dt aether.*'
```

The second command should list `departments`, `programs`, `students`, and `student_private_details`.
