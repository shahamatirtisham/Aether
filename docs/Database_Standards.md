# Aether — Database engineering standards

**IUT CSE | SD + RDBMS | 2 December 2026 | Proposed team standard**  
Companions: [Database_Plan_v2.md](Database_Plan_v2.md) and [Migration_Plan_v2.md](Migration_Plan_v2.md).

These are project conventions, not universal industry mandates. They define how all five contributors should write, review, test and deploy PostgreSQL changes. The original business rules are in the architecture plan. Exceptions need a documented design decision and review.

## 1. Non-negotiable principles

1. Database constraints enforce structural integrity; atomic authorized routines enforce cross-table and time-dependent rules. Frontend validation is useful but never authoritative.
2. Start in 3NF; split entities for independent cardinality, access, lifecycle or history, not merely to make tables smaller. Benchmark before performance denormalization.
3. One source of truth per fact; any intentional redundant key must be constrained (e.g., offering_id in attendance, student_id in offers).
4. Stable public interfaces: scoped read views/functions and business operations, not direct unrestricted table access.
5. Least privilege, parameterized SQL, no secrets in Git, no real biometric data in development fixtures.
6. Every versioned change must reproduce on an empty database and upgrade from previous shared schema; applied files are immutable.

## 2. Table design and joins

| Pattern | Use | Avoid |
|---|---|---|
| One-to-one optional extension | Private student card details with shared PK/FK | Splitting names or every nullable field into another table |
| Many-to-one | student → program → department | Repeated department name or program code in every student |
| Many-to-many | PK(offering_id, student_id), PK(staff_id, role_id) | ID arrays, CSV strings, role1/role2 columns |
| Transaction/history table | Hall assignments, room events, claims | Overwriting current status to erase history |
| Controlled state | TEXT + named CHECK for small fixed sets | Lookup table for every trivial 2–3 value set |
| Independent reference data | Departments, programs, roles, meal periods | Hard-coded numeric IDs in queries or seeds |
| Derived values | Residence, overdue status, absence, reports | Persisted independent Booleans/counts that can become stale |

An indexed join between students, programs and departments is appropriate. Ordinary attendance and dining reads should never fetch private card data. Use a single set-based query for a roster, and fetch explicit columns. `LEFT JOIN` is required for optional rows and missing attendance, `INNER JOIN` for required relations. Do not place a right-table filter in WHERE if doing so accidentally turns a LEFT JOIN into an inner join. Avoid NATURAL JOIN; specify ON or USING.

Keep institutional student IDs text for this MVP. All FK columns referencing students use text; all numeric FK types exactly match parents. Do not parse student ID on every query to recover academic relationships; store explicit program and admission attributes. If external IDs become mutable, revisit surrogate strategy before live deployment.

## 3. Naming and formatting

| Object | Convention | Example |
|---|---|---|
| Schema | lowercase | aether |
| Tables | plural snake_case | hall_assignments |
| Columns | snake_case | student_id, created_at, is_active |
| Identity PK | entity-specific singular ID | service_id |
| PK / FK | pk_ / fk_ | pk_students, fk_students_program |
| Unique / check | uq_ / ck_ | uq_programs_department_code, ck_students_funding_type |
| Exclusion | ex_ | ex_assignments_place_period |
| Nonunique index | idx_ | idx_claims_student_claimed_at |
| View | v_ | v_student_directory |
| Read function / mutation helper | f_ | f_residence_at, f_claim_meal_core |
| Procedure | p_ | p_claim_meal |
| Trigger function / trigger | tf_ / trg_ | tf_audit_attendance_update, trg_attendance_update_audit |
| Function argument / local | p_ / v_ | p_student_id, v_now |
| File | Flyway VNNN__verb_object.sql | V003__create_students.sql |

Use unquoted lower-case identifiers, uppercase SQL keywords, 4-space indentation, one column/constraint per logical line, explicit column lists for INSERT and RETURNING. Name all business constraints and indexes; name FK targets explicitly. Keep names under PostgreSQL's default 63-byte identifier limit. Use short aliases (`s`, `p`, `d`) in simple joins, descriptive ones for complex statements. Qualify relations as `aether.table_name`, especially inside privileged routines. Comments explain why non-obvious invariants exist; they do not narrate obvious syntax.

```sql
SELECT
    s.student_id,
    s.full_name,
    p.program_code,
    d.department_code
FROM aether.students AS s
JOIN aether.programs AS p ON p.program_id = s.program_id
JOIN aether.departments AS d ON d.department_id = p.department_id
WHERE s.student_id = $1;
```

`$1` illustrates PostgreSQL prepared parameters; use the driver-specific placeholder syntax in application code (e.g., psycopg `%s` with separate parameters). Never concatenate user inputs into query text. For dynamic identifiers use a strict allowlist and driver identifier quoting, not string interpolation.

## 4. Data types, defaults and integrity

| Data | Convention |
|---|---|
| Reference PK | integer GENERATED ALWAYS AS IDENTITY |
| Transactional PK | bigint GENERATED ALWAYS AS IDENTITY |
| Institutional IDs, names, codes, phone | text; meaningful constraints where required |
| Batch/fee year | smallint with range constraint |
| Merit rank | integer positive or NULL if unknown |
| Money | numeric(12,2), check >= 0 and <> 'NaN'::numeric; no float |
| Boolean | boolean, NOT NULL for required flags |
| Calendar dates | date (service_date, replacement_call_on) |
| Instants | timestamptz (created_at, observed_at, due_at) |
| Temporal occupancy | tstzrange, half-open `[start,end)` |
| Protected ciphertext | bytea; authenticated encryption in trusted service |
| Audit payload | jsonb object, explicit allowlist, never arbitrary row dump |

Do not use VARCHAR(255) by habit; text is sufficient for arbitrary text in PostgreSQL. Use NOT NULL when a fact is required; CHECK alone accepts NULL. For nullable values, constrain only provided values. Unknown is NULL, not empty string or sentinel date. Avoid random default status on a business decision; specify intent. Identity numbers need not be consecutive; rollbacks can leave gaps. Do not infer order of events from identity values alone.

Default `now()` is transaction start; `clock_timestamp()` is actual wall clock. Use one captured wall-clock value after locks for live business decisions. Preserve device occurrence time separately from receipt time. Compute local date with `ts AT TIME ZONE 'Asia/Dhaka'`, not session-dependent casts. Use local-calendar arithmetic for four years. Reject impossible intervals; validate finite timestamps where appropriate. Do not use `now()` in a CHECK or partial-index predicate to enforce changing eligibility. Use explicit state/intervals and query/routine checks instead.

- PK/UNIQUE/FK/CHECK/exclusion for enforceable invariants; CHECK should depend on the current row only. Cross-table validations belong in FK/composite FK or serialized routines/guards.
- History-preserving FKs use ON DELETE RESTRICT; no general cascade deleting facts. Use deactivation, cancellation, revocation or a controlled retention process. Student IDs are immutable in the MVP.
- Composite foreign keys use matching types and a nonpartial unique referenced key. Default MATCH SIMPLE allows nullable offer_id in assignment; explicitly validate scholarship/paid-offer mode in the core routine.
- All roles that can mutate data must use the same business invariants. Owner-only fixture loading is not a production API and is isolated in synthetic databases.

## 5. Index strategy and performance

PK and UNIQUE constraints already create backing indexes; do not duplicate them. Referencing FKs do not automatically get indexes. Add relevant access-path indexes, including reverse junction keys, when justified by queries/deletion checks. An exclusion constraint creates its own index. Integrity indexes are mandatory with tables; optional performance indexes go in V020 or subsequent versions after measurements.

| Workload | Candidate index | Notes |
|---|---|---|
| Registry by program | students(program_id) | Optional, small table may scan faster |
| Merit order | students(admission_department_id, admission_rank) | Evaluate alongside candidate cycle/status |
| Queue selection | hall_candidates(admission_cycle, queue_status, student_id) | Only after benchmark |
| Due offers | hall_offers(payment_due_at, offer_id) WHERE status = 'offered' | State predicate, not current clock |
| Residence | exclusion GiST(student_id WITH =, effective_period WITH &&) | use period @> instant lookup; test plan |
| Place occupancy | exclusion GiST(place_id WITH =, effective_period WITH &&) | integrity plus lookup |
| Student enrollment | course_enrollments(student_id, offering_id) | Reverse of PK |
| Staff assignments | offering_instructors(staff_id, offering_id) | Teacher timetable |
| Staff by role | staff_roles(role_id, staff_id) | Reverse lookup if needed |
| Sessions | class_sessions(offering_id, starts_at) | Timetable/history |
| Attendance history | attendance_records(student_id, session_id) | Reverse PK |
| Room events | room_events(room_id, observed_at), (student_id, observed_at) | Two query patterns; assess both |
| Meal duplicate | partial UNIQUE(service_id, student_id) WHERE cancelled_at IS NULL | Integrity; both counters share key |
| Meal history | meal_claims(student_id, claimed_at) | Include cancelled history if requested |
| Meal counter reports | meal_claims(service_id, point_id) WHERE cancelled_at IS NULL | Match report predicate |
| Audit | audit_events(target_type, target_key, occurred_at), (actor_principal, occurred_at) | Canonical jsonb key, exact equality lookup |

For composite B-tree indexes, leading columns matter; put equality predicates before range/order columns as a starting heuristic. PostgreSQL can still select different plans based on statistics. Do not assume a sequential scan is bad. Avoid excessive indexes on frequently written tables; every index has write/storage cost.

### Benchmark protocol

1. Create reproducible synthetic data from the architecture plan; verify counts and data integrity. Pin DB version, settings, hardware and random seed/time anchor.
2. Keep mandatory integrity indexes in baseline. Run ANALYZE; use same query text, parameters, data distribution and environment before/after candidate indexes. Include representative selective and broad queries.
3. Run `EXPLAIN (ANALYZE, BUFFERS)` repeatedly for read-only queries; record planning/execution, row estimates vs actual, scans, buffer hits/reads. Separate warm-cache results from first-run results; do not claim disk-cold measurements unless controlled. Do not casually EXPLAIN ANALYZE production writes (executes them).
4. Compare median and variability, not one favorable run. Also measure ingestion write latency and storage if adding indexes to hot tables. Retain only useful indexes and record justification.
5. No caching, sharding, table partitioning, materialized views or denormalization by default. A materialized view may be approved for historical analytics with explicit refresh/staleness contract; never use stale cached residence for serving authorization.

## 6. Database security and identity

### 6.1 Ownership and provisioning

Bootstrap as privileged administrator in each environment, outside application migrations: create dedicated database and role groups, owner NOLOGIN, migrator LOGIN authorized to SET ROLE owner, individual staff and device login roles for lab, optional separate system-job principal. Use secure secret injection; no passwords in SQL tracked by Git. Restrict database CONNECT/TEMP and public schema CREATE according to environment; grant only necessary privileges. Never use postgres/superuser, owner or migrator for API requests. Application roles must not have ownership, BYPASSRLS, CREATEROLE or elevated role membership. If Flyway uses a separate history schema, restrict it to deployment roles. Ensure all application objects are actually created by aether_owner, and default privileges apply to that role.

Group roles (NOLOGIN): aether_registrar, aether_hall_authority, aether_teacher, aether_dining_operator, aether_dining_supervisor, aether_camera_service, aether_reporting_reader, aether_auditor, aether_job. Add aether_identity_admin (trusted staff/role/device provisioning); do not allow ordinary registrar to grant itself privileges. Individual principals can have multiple approved memberships. `aether_owner` and `aether_migrator` are deployment roles, not business roles.

```sql
-- Run as the actual object-creating owner, after bootstrap.
REVOKE ALL ON SCHEMA aether FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE aether_owner
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
-- FUNCTIONS covers routines including procedures in supported PostgreSQL versions.
-- Revoke globally for this owner; a schema-local revoke cannot undo a global grant.
REVOKE ALL ON ALL TABLES IN SCHEMA aether FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA aether FROM PUBLIC;
REVOKE EXECUTE ON ALL ROUTINES IN SCHEMA aether FROM PUBLIC;
```

Do not grant all future objects to API roles. Grant explicit usage on schema and SELECT/EXECUTE on reviewed interfaces only. No base-table INSERT/UPDATE/DELETE/TRUNCATE or sequence privileges for ordinary roles. Do not grant schema CREATE. Check actual effective privileges, not only explicit grants.

### 6.2 Business identity model

Lab identity: `session_user` is original database login, even inside SECURITY DEFINER. Map it to an active `staff_users.login_name` or registered `devices.login_name`. Verify required database group membership (`pg_has_role(session_user, 'aether_teacher', 'MEMBER')`, for example) and business role in staff_roles; reject if either missing. For teacher operations, check offering_instructors as well. For assisted dining, derive device from station login and its configured operator_staff_id; verify the bound active staff member and dining role, and verify station group membership. Resolve the binding before locks, then recheck after acquiring staff, student and device locks. An audited shift binding change locks the device and does not acquire staff/student locks afterward. The station-only claim helper does not grant unrestricted operator access. Scheduled system job uses its own allowlisted login/group; never impersonates staff. Require active staff/device and correct operation scope. Identity admin controls memberships and registry mappings with explicit audited changes.

Do not accept arbitrary actor_id, teacher_id, reviewer_id or role string from frontend as proof of identity. Derive actor columns in trusted routine. For active role checks that must serialize against revocation, acquire staff row SHARE lock first; identity changes take UPDATE lock and update role assignments in same transaction. This precedes business student/queue locks and identity changes must not acquire those business locks afterward. Teacher assignment changes serialize on session/offering/enrollment authorization path as appropriate; define and test removal vs correction. Use read-only queries to resolve identifiers then recheck after locks.

A shared FastAPI connection pool cannot identify individual teachers with session_user alone. Lab uses separate logins; production may use a trusted server gateway with authenticated user mapping and tightly scoped service principal, or individual DB authentication. Do not trust arbitrary SET app.user_id, caller-supplied IDs or unverified tokens in SQL. Production design must establish verifiable identity, role and station binding, connection-pool context cleanup, revocation behavior and a negative test suite before enabling live data. This is an unresolved deployment gate.

### 6.3 Minimum access matrix

| Interface | Authorized groups | Scope |
|---|---|---|
| v_student_directory / registry mutation | registrar | Registry attributes only; mutation via routines |
| v_student_private_profile | registrar | Explicit sensitive fields; access audit as policy requires |
| Hall routines, v_current_residents, v_hall_availability, v_hall_waiting_list, v_student_fee_status | hall_authority | Hall-relevant fields; no private details |
| v_session_roster, f_attendance_summary, manual check-in/correction | teacher | Assigned offering only |
| Timetable/enrollment/reference changes | registrar or dedicated approved academic administrator | Authorized administrative scope; MVP registrar mapping proposed |
| f_meal_eligibility, claim | dining_operator; supervisor where needed | Minimal identity/eligibility; no family, fee balances or unrelated records |
| Cancel meal claim | dining_supervisor | Reason mandatory; no direct DELETE |
| Device ingestion/protected matching | camera_service | Authenticated device, assigned location, consent purpose; no general registry/profile access |
| Consent enrollment/withdrawal | registrar (authorized consent handler) | Student verified consent record; no template decryption |
| Device/role/account configuration | identity_admin | Audited; no routine business access by default |
| Approved aggregate reports | reporting_reader | Aggregates or explicitly scoped rows, no private details |
| Audit search | auditor | Sanitized audit only |
| Expiry/annual fee job | aether_job | Specific scheduled functions only |

For views exposing limited base-table data, ordinary owner-rights views with explicit columns and predicates can be used without granting base-table access; use security_barrier when protecting row filters, and test grants with restricted logins. A security_invoker view requires caller privileges on underlying relations; do not enable it blindly and then grant all tables. RLS is optional defense-in-depth, not required for this MVP; if used, test owner/BYPASSRLS behavior, view execution context, policies and write checks. Prefer reviewed security-definer scoped read functions for complex per-user authorization. Never expose global directory to teachers/dining just for convenience.

### 6.4 Secure routine contract

```sql
-- Pattern only: actual body and grants depend on implementation.
CREATE FUNCTION aether.f_example(p_student_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, aether, pg_temp
AS $$
BEGIN
    -- Check session_user, active actor and required scope before any read/write.
    -- Use schema-qualified object references and bound parameters.
    RETURN EXISTS (
        SELECT 1 FROM aether.students AS s
        WHERE s.student_id = p_student_id
    );
END;
$$;
REVOKE ALL ON FUNCTION aether.f_example(text) FROM PUBLIC;
-- No GRANT until the authorization body is complete and tested.
```

This illustrative body is not an authorized interface as written. Create/revoke/grant in one migration transaction. Owner must be trusted; do not use public or user-writable schemas on search_path. `pg_temp` explicitly last. No dynamic SQL unless unavoidable and safely quoted. Mark read functions STABLE only when semantics permit; wall-clock/locking or mutation functions remain VOLATILE. Avoid overloading with ambiguous defaults.

For lab transaction control: SECURITY INVOKER procedures may call authorized SECURITY DEFINER core helpers and COMMIT at top-level CALL with autocommit; no SET clause on transaction-ending procedure, no explicit client transaction or intervening SELECT in call chain, no COMMIT inside exception block. Core helpers cannot commit. Backend normally uses core helper in its own transaction and returns success only after commit. Helpers themselves are authorized and safe to call directly; do not rely on wrapper-only checks.

### 6.5 Secrets, biometrics, logging and retention

- TLS for remote DB; secure `pg_hba.conf` with SCRAM or approved strong authentication; no unrestricted network binding or trust authentication in production. Use secret manager/environment injection and restricted file permissions.
- Parameterize SQL, redact driver logs and errors. Do not log full request payloads, parents' names, blood group, face templates, raw images, credentials or encryption keys. Sanitize audit reasons and cap their size according to policy.
- Template ciphertext uses authenticated encryption with external managed keys; key_version identifies key, not secret. No raw frames or embeddings in seed data; use non-biometric synthetic byte strings in tests. Disable matching and clear ciphertext on withdrawal. Clear service caches and honor retention in backups/restores; database UPDATE is not immediate physical destruction of old bytes.
- Agree data retention, deletion approvals and access records before live deployment. Backups encrypted, restricted, tested. Restore into isolated environment; reapply withdrawals/retention decisions before any live use.

## 7. Concurrency, errors and audit

READ COMMITTED plus explicit locks and constraints is the starting isolation level. Serialize hall queue operations with one documented transaction advisory key, then student, place, candidate, offer, assignment, fee/application. For attendance/dining: actor first, student, device/consent when applicable, session/enrollment or service/claim. Sort multi-student locks consistently. Operations touching only session/service use exclusive parent lock and do not subsequently acquire student locks. Recheck mutable facts under lock; never rely on precheck for final authorization. Coordinate role/instructor changes and device/consent changes with the same locking contracts. Avoid holding locks during ML inference/network requests.

Core helpers return structured jsonb with stable `code` and relevant IDs (no sensitive data). Expected business outcomes: RECORDED, ALLOCATED, OFFERED, DUPLICATE, INELIGIBLE, WINDOW_CLOSED, REVIEW_REQUIRED, CAPACITY_UNAVAILABLE, REQUEST_CONFLICT, ALREADY_PROCESSED, CANCELLED. Unauthorized access raises SQLSTATE 42501 (or consistently mapped forbidden error) rather than leaking record existence. Use named constraints to distinguish known 23505/23P01 conflicts; unexpected errors propagate. Never catch WHEN OTHERS and report success. Retry entire transaction on deadlock 40P01 or serialization 40001 with bounded backoff and stable request key; do not retry permission/validation failures blindly.

Audit one event per business row change using explicit field allowlist. INSERT attendance trigger; UPDATE attendance statement-level transition-table trigger; row triggers for hall assignment, fee settlement and meal claim changes; additional audited admin/consent operations. Do not audit the same operation both manually and by trigger. No audit for true no-op; compare values with IS DISTINCT FROM. Audit failure aborts write. Rejected attempts requiring persistent operational logging use separate sanitized logging after rollback; transactional audit cannot survive a rolled-back transaction. No application UPDATE/DELETE/TRUNCATE privileges on audit table.

## 8. Migration and repository conventions

```text
database/
  bootstrap/           # admin role/database/extensions setup, no secrets
  migrations/          # V001__...sql to V020__...sql; versioned DDL/DML
  seeds/
    reference/         # confirmed environment-specific inventory/code mappings
    demo/              # fictional fixtures, deterministic generator
  tests/
    integrity/         # constraints and invalid writes
    security/          # actual restricted logins
    concurrency/       # two or more independent connections
    migration/         # fresh install, upgrade, checksum validation
  queries/             # Q01–Q12, EXPLAIN scripts
  scripts/             # migrate, test, backup/restore wrappers
  docs/                # architecture, standards, migration plan, revised ERD
```

Use Flyway native SQL (one runner, versioned migrations only initially). Configure actual database and history schema via environment; pin runner version; disable clean in shared environments. Flyway manages transactions for ordinary scripts; omit inline BEGIN/COMMIT in these files. Manual psql practice is separate, `psql -X -v ON_ERROR_STOP=1 --single-transaction -f file.sql` for transactional files only; never mix manual application with runner history in the shared database. Versioned files are deterministic: DDL, constraints, indexes, code, grants, mandatory reference values and controlled backfills. No fake students, destructive reset, credentials, practice SELECTs or environment-specific real records. Do not blanket IF NOT EXISTS; unexpected schema should fail. Reference seed script may be repeatable with stable natural keys and explicitly reviewed ON CONFLICT behavior. Mandatory codes needed by routines are installed versioned with their table.

Migration review process: coordinate next version in PR; one logical change per file, dependencies explicit; run empty DB + upgrade + negative tests. Do not edit applied shared files; append migration (V021 onward). For an existing database, inspect history/schema/data and build a reviewed additive upgrade or baseline after proving equivalence. Never baseline an incompatible database to silence errors. Backup before destructive changes; expand/backfill/validate/contract when changing live columns. Use a separate nontransactional migration for CREATE INDEX CONCURRENTLY only if needed, with runner setting and invalid-index recovery documented. Ordinary index creation is fine for empty/small development DB.

## 9. Definition of done

- Migration name/version, purpose, dependency and immutable history verified; SQL reproducible under pinned versions.
- Correct types, named constraints, nullability, FK target columns, temporal invariants, required indexes; no redundant index.
- No privilege leak, public execution, untrusted search path, unsafe actor input, or secrets; test under actual logins, not owner.
- Atomic writes and audit, expected failure outcomes, retries, race tests; no partial commit.
- Read contract explicit columns, role scope, time semantics and no N+1; query benchmark if performance claim made.
- Tests committed; CI checks fresh/upgrade and migration validation; code review by another contributor; update data dictionary/ERD where needed.
- Backup/restore path documented; any institutional uncertainty labeled, not hidden by invented defaults.

## 10. References and limits

Official references checked for PostgreSQL/Flyway behavior (project naming/policies are proposed):
- https://www.postgresql.org/docs/18/ddl-constraints.html
- https://www.postgresql.org/docs/18/sql-createfunction.html
- https://www.postgresql.org/docs/18/sql-createprocedure.html
- https://www.postgresql.org/docs/18/sql-createview.html
- https://www.postgresql.org/docs/18/ddl-schemas.html
- https://www.postgresql.org/docs/18/sql-alterdefaultprivileges.html
- https://www.postgresql.org/docs/18/indexes-multicolumn.html
- https://www.postgresql.org/docs/18/sql-createindex.html
- https://documentation.red-gate.com/flyway/flyway-concepts/migrations/versioned-migrations
- https://documentation.red-gate.com/flyway/reference/commands/validate

Source business rules: the supplied Database_Plan.md and migration.md. No actual database roles, migration history, performance measurements or deployed identity system were inspected. Validate all SQL examples and security behavior against the team's pinned versions before implementation.
