# Aether — Detailed migration implementation plan v2

**IUT CSE | SD + CSE 4508 RDBMS | 2 December 2026**  
Status: implementation specification, not an applied or tested SQL release.  
Companion files: [Database_Plan_v2.md](Database_Plan_v2.md) (canonical table columns, types and business rules) and [Database_Standards.md](Database_Standards.md) (mandatory engineering conventions).

## 1. Start here: inspect before changing anything

The original plan reports a malformed draft `001_student_management.sql` and empty `002_staff_and_roles.sql`. The uploaded tutorial contains example SQL, not proof of repository contents or database state. Before replacing anything, inspect the Git repository and actual database:

```bash
cd ~/Projects/SmartCampus   # existing local folder if unchanged
ls database/migrations
git status --short
psql -X -v ON_ERROR_STOP=1 -c 'SELECT current_database(), session_user, version();'
psql -X -c '\dn+'
psql -X -c '\dt aether.*'
psql -X -c "SELECT name, default_version, installed_version FROM pg_available_extensions WHERE name = 'btree_gist';"
```

Use an explicitly selected practice database, not the shared database. Set PGHOST, PGPORT, PGDATABASE and PGUSER (or use a connection service) before running the inspection commands. Check host, port and database first. Inspect any migration ledger, existing tables, constraints, row counts and dependencies; back up existing data before changing it.

**Path A: initial drafts never applied to a shared DB.** Replace draft files with the V001–V020 sequence below on a feature branch, then run against a fresh disposable DB.

**Path B: migrations already applied or shared data exists.** Do not rename/edit applied migrations. Establish the actual schema/version, compare with target, create a forward-only upgrade plan with new versions. If legacy student IDs are integer, reconcile against authoritative text IDs first; leading zeros cannot be reliably recovered from integer alone. Convert dependent FKs in a coordinated upgrade, validate duplicates/format, backfill and add constraints. Baseline only after proving equivalence. No DROP SCHEMA CASCADE or destructive reset as a shortcut.

## 2. Runner and repository setup

Use Flyway versioned SQL (proposed standard) with PostgreSQL 18 reference behavior; pin verified versions and driver dependencies. Bootstrap separately as administrator:

- Create `aether_owner` NOLOGIN, `aether_migrator` LOGIN authorized to SET ROLE owner, NOLOGIN business groups and individual lab staff/device/job logins. See Standards §6; use environment-supplied secrets, not SQL passwords.
- Create database and a restricted `aether_migration_history` schema owned by aether_owner. Ensure migrator sessions SET ROLE aether_owner before migration/history operations. Configure Flyway's history/default schema to aether_migration_history, avoid auto-creating application schema, and qualify all application objects. Verify `current_user = 'aether_owner'` in the migration session.
- Restrict public schema CREATE, database CONNECT/TEMP as appropriate, owner/admin memberships, and network access. Ensure extension installation permission and trusted extension schema. Use `btree_gist`; if unavailable, stop and review the explicit serialized overlap alternative rather than silently dropping integrity.
- Pin migration locations to `database/migrations`, configure validation and disable clean in shared environments. Example commands after securely configuring connection and init role:

```bash
flyway info
flyway validate
flyway migrate
flyway validate
```

Do not include inline BEGIN/COMMIT in ordinary Flyway migration scripts. Runner controls the transaction. Manual training on a disposable DB only: `psql -X -v ON_ERROR_STOP=1 --single-transaction -f database/migrations/V001__initialize_schema.sql` (after connecting as appropriate owner). Do not manually apply files that Flyway will later track on that same database. No `IF NOT EXISTS` blanket usage, no demo inserts except mandatory reference values, no secrets, no interactive tests in versioned migrations.

Each migration below specifies its deliverable, required constraints, indexes and acceptance tests. **The table dictionaries in Database_Plan_v2 §3 are part of this specification**: implement all listed fields, defaults, types and nullability, even when a snippet illustrates only a subset. DDL examples are implementation starting points; run and review them against actual PostgreSQL. A stage with tables but no safe write routine remains inaccessible to application roles.

## 3. Ordered migration map

| Version / file                               | Depends on          | Main deliverable                           |
| -------------------------------------------- | ------------------- | ------------------------------------------ |
| V001__initialize_schema.sql                  | bootstrap           | schema, extension, default deny            |
| V002__create_academic_registry.sql           | V001                | departments/programs                       |
| V003__create_students.sql                    | V002                | students/private details                   |
| V004__create_staff_and_roles.sql             | V001                | staff, roles, assignments                  |
| V005__create_audit_system.sql                | V004                | audit events, audit helper                 |
| V006__create_hall_inventory.sql              | V001                | halls, places                              |
| V007__create_hall_waiting_list.sql           | V003,V004,V006      | candidates/offers                          |
| V008__create_hall_assignments.sql            | V007                | effective intervals                        |
| V009__create_hall_fees_and_cancellations.sql | V008                | fees, applications, replacement FK         |
| V010__create_academic_timetable.sql          | V002                | terms, courses, offerings, rooms, sessions |
| V011__create_course_enrollments.sql          | V003,V004,V010      | enrollment/instructor junctions            |
| V012__create_devices_and_consent.sql         | V003,V004,V010      | serving points, devices, consent           |
| V013__create_attendance_system.sql           | V011,V012           | events/attendance                          |
| V014__create_dining_system.sql               | V008,V012           | periods, services, claims                  |
| V015__create_face_templates.sql              | V012                | encrypted templates                        |
| V016__create_business_routines.sql           | V005,V009,V011–V015 | authorized functions/procedures            |
| V017__create_business_triggers.sql           | V016                | guards and audit                           |
| V018__create_views_and_reports.sql           | V017                | scoped reads and report contracts          |
| V019__create_access_permissions.sql          | V018                | reviewed grants, negative tests            |
| V020__add_performance_indexes.sql            | V019                | benchmark-selected nonunique indexes       |

V020 is a reserved logical version; if benchmarks justify no extra indexes, omit it and use that version for the next real change (before any shared application). All integrity indexes appear with their tables. Do not grant application access until associated routines and audit guards are complete.

## 4. Foundation and registry

### V001 — Initialize schema and security

Create application schema as actual owner; install extension into trusted schema (bootstrap DBA may need to perform installation in advance; verify existing installation/schema and avoid duplicate CREATE). Use trusted search path for GiST operator classes during migrations, explicitly verify available types/opclasses.

```sql
CREATE SCHEMA aether AUTHORIZATION aether_owner;
REVOKE ALL ON SCHEMA aether FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE aether_owner
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
-- If not already provisioned by approved bootstrap:
CREATE EXTENSION btree_gist WITH SCHEMA aether;
```

Choose one extension provisioning path; do not execute both. If extension is in a separate trusted schema, use that schema in DDL resolution and qualify where required; do not add user-writable schemas to privileged search_path. No general grants or demo users here. Test owner and schema privileges; create a temporary disposable test routine and verify PUBLIC cannot execute; verify GiST integer/bigint/text equality opclasses. Ensure schema history is separate and restricted.

### V002 — Academic registry

```sql
CREATE TABLE aether.departments (
    department_id integer GENERATED ALWAYS AS IDENTITY,
    department_code text NOT NULL,
    name text NOT NULL,
    card_digit text,
    CONSTRAINT pk_departments PRIMARY KEY (department_id),
    CONSTRAINT uq_departments_code UNIQUE (department_code),
    CONSTRAINT uq_departments_card_digit UNIQUE (card_digit),
    CONSTRAINT ck_departments_code CHECK (btrim(department_code) <> ''),
    CONSTRAINT ck_departments_name CHECK (btrim(name) <> ''),
    CONSTRAINT ck_departments_card_digit CHECK (card_digit ~ '^[0-9]$')
);

CREATE TABLE aether.programs (
    program_id integer GENERATED ALWAYS AS IDENTITY,
    department_id integer NOT NULL,
    program_code text NOT NULL,
    name text NOT NULL,
    card_digit text,
    CONSTRAINT pk_programs PRIMARY KEY (program_id),
    CONSTRAINT fk_programs_department FOREIGN KEY (department_id)
        REFERENCES aether.departments(department_id) ON DELETE RESTRICT,
    CONSTRAINT uq_programs_department_code UNIQUE (department_id, program_code),
    CONSTRAINT uq_programs_department_digit UNIQUE (department_id, card_digit),
    CONSTRAINT ck_programs_code CHECK (btrim(program_code) <> ''),
    CONSTRAINT ck_programs_name CHECK (btrim(name) <> ''),
    CONSTRAINT ck_programs_digit CHECK (card_digit ~ '^[0-9]$')
);
```

Do not invent other card mappings. Seed confirmed mappings separately using natural keys; for lab use fictional CSE/SWE-style rows. Test missing department FK, duplicate code within department, nullable unknown digit and distinct programs within one department. Existing composite indexes lead with department_id; do not add identical FK index.

### V003 — Student registry

```sql
CREATE TABLE aether.students (
    student_id text,
    full_name text NOT NULL,
    program_id integer NOT NULL,
    batch_year smallint NOT NULL,
    admission_department_id integer NOT NULL,
    admission_rank integer,
    funding_type text NOT NULL,
    registry_status text NOT NULL DEFAULT 'active',
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT pk_students PRIMARY KEY (student_id),
    CONSTRAINT fk_students_program FOREIGN KEY (program_id)
        REFERENCES aether.programs(program_id) ON DELETE RESTRICT,
    CONSTRAINT fk_students_admission_department FOREIGN KEY (admission_department_id)
        REFERENCES aether.departments(department_id) ON DELETE RESTRICT,
    CONSTRAINT ck_students_id_format CHECK (student_id ~ '^[0-9]{2}00[0-9]{5}$'),
    CONSTRAINT ck_students_name CHECK (btrim(full_name) <> ''),
    CONSTRAINT ck_students_batch_year CHECK (batch_year BETWEEN 1900 AND 9999),
    CONSTRAINT ck_students_batch_id CHECK (left(student_id, 2) = right(batch_year::text, 2)),
    CONSTRAINT ck_students_rank CHECK (admission_rank > 0),
    CONSTRAINT ck_students_funding_type CHECK (funding_type IN
        ('full_scholarship', 'partial_scholarship', 'self_financed')),
    CONSTRAINT ck_students_registry_status CHECK (registry_status IN
        ('active', 'inactive', 'graduated'))
);

CREATE TABLE aether.student_private_details (
    student_id text,
    blood_group text,
    father_name text,
    mother_name text,
    CONSTRAINT pk_student_private_details PRIMARY KEY (student_id),
    CONSTRAINT fk_private_details_student FOREIGN KEY (student_id)
        REFERENCES aether.students(student_id) ON DELETE RESTRICT,
    CONSTRAINT ck_private_details_blood_group CHECK (blood_group IN
        ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
    CONSTRAINT ck_private_details_father CHECK (btrim(father_name) <> ''),
    CONSTRAINT ck_private_details_mother CHECK (btrim(mother_name) <> '')
);
```

Pattern applies only to documented scheme; confirm before real import. The ID need not match current program digit after transfer. Do not store residential Boolean, derived department code or attendance counts. Test duplicate ID, invalid spacer/length, mismatched batch, negative rank, unknown rank, invalid funding/blood group, optional private row and duplicate private row. Test direct profile join and explain plan later; index program/merit queries only if justified.

### V004 — Staff and roles

Create staff_users, roles, staff_roles exactly as dictionary §3.1. PK staff_id bigint; unique login_name; nonblank display name; is_active default true. Roles integer PK, unique nonblank role_code. Junction PK(staff_id, role_id), both FKs RESTRICT. Install mandatory business codes with unique keys: registrar, hall_authority, teacher, dining_operator, dining_supervisor, camera_service (service role code if used by a staff account), reporting_reader, auditor, identity_admin. Job is separately provisioned DB principal; no fictional real staff insert. Application role assignments are not PostgreSQL GRANT commands. Restrict staff and roles tables to owner until V019. Test two roles for one staff, duplicate mapping, missing role/staff, unique login. Later identity admin operations must update group membership through controlled provisioning plus registry role mapping; no ordinary API can GRANT database privileges.

### V005 — Audit infrastructure

Create audit_events as dictionary §3.1 with JSONB checks `jsonb_typeof(target_key) = 'object'` and same for changed_fields; nonblank action/target_type. Actor default may be session_user; helper must set it from authenticated session (not a client parameter). Create internal `f_write_audit(p_action text, p_target_type text, p_target_key jsonb, p_changed_fields jsonb, p_reason text)` returning bigint event_id, no public grant. Only trusted triggers/helpers invoke it, passing explicitly allowed fields. Avoid `to_jsonb(NEW)` wholesale. No UPDATE/DELETE/TRUNCATE privileges; optional owner-only retention maintenance later. Test JSON object validation, rollback of event in transaction, no sensitive values. Do not attach business triggers before target tables exist.

## 5. Hall migrations

### V006 — Hall inventory

Create halls (integer identity PK, unique nonblank name), hall_places (bigint identity PK, hall FK, labels, is_usable). Unique(hall_id, place_label), nonblank labels. Insert known hall names North Hall, Utility Building (UB), South Hall as mandatory reference rows; no invented bed counts. Real inventory separate authority input; lab synthetic places. Deactivating a place with live assignment or reservation requires validated authority resolution, not direct update. Test duplicated label in same hall, same label across halls, invalid hall, unusable place not allocatable once routines exist.

### V007 — Waiting list and offers

Create hall_candidates and hall_offers as dictionary §3.2, with all PK/FK/UNIQUE/CHECK constraints. Add `UNIQUE(candidate_id, student_id)` in candidates, composite FK in offers, and `UNIQUE(offer_id, student_id, place_id)` in offers for assignment FK. Declare replacement_for_cancellation_id bigint nullable; FK added V009. Check offer deadline > offered_at, state set, candidate cycle positive. Set unique student/cycle. Rank/eligibility checked in routine, not cross-table CHECK. Required indexes:

```sql
CREATE UNIQUE INDEX uq_hall_offers_open_place
ON aether.hall_offers (place_id) WHERE status = 'offered';
CREATE UNIQUE INDEX uq_hall_offers_open_student
ON aether.hall_offers (student_id) WHERE status = 'offered';
```

Do not create only candidate_id uniqueness; it misses duplicate students across cycles. Do not use time-dependent predicate. Test open offer for same student via two candidates, same place for two students, mismatched candidate/student, terminal offer permits later valid offer; acceptance/expiry/reissue validated by V016/V017.

### V008 — Residence history and exclusion constraints

Create hall_assignments as dictionary, with PK, student/place/staff FKs, UNIQUE(offer_id), composite offer FK and finite valid endpoints. Example core DDL:

```sql
SET LOCAL search_path = pg_catalog, aether, pg_temp;
CREATE TABLE aether.hall_assignments (
    assignment_id bigint GENERATED ALWAYS AS IDENTITY,
    student_id text NOT NULL,
    place_id bigint NOT NULL,
    offer_id bigint,
    starts_at timestamptz NOT NULL,
    scheduled_end_at timestamptz,
    ended_at timestamptz,
    assigned_by bigint NOT NULL,
    effective_period tstzrange GENERATED ALWAYS AS (
        tstzrange(starts_at, LEAST(scheduled_end_at, ended_at), '[)')
    ) STORED,
    CONSTRAINT pk_hall_assignments PRIMARY KEY (assignment_id),
    CONSTRAINT fk_assignments_student FOREIGN KEY (student_id)
        REFERENCES aether.students(student_id) ON DELETE RESTRICT,
    CONSTRAINT fk_assignments_place FOREIGN KEY (place_id)
        REFERENCES aether.hall_places(place_id) ON DELETE RESTRICT,
    CONSTRAINT fk_assignments_staff FOREIGN KEY (assigned_by)
        REFERENCES aether.staff_users(staff_id) ON DELETE RESTRICT,
    CONSTRAINT uq_assignments_offer UNIQUE (offer_id),
    CONSTRAINT fk_assignments_offer_identity FOREIGN KEY (offer_id, student_id, place_id)
        REFERENCES aether.hall_offers(offer_id, student_id, place_id) ON DELETE RESTRICT,
    CONSTRAINT ck_assignments_start CHECK (isfinite(starts_at)),
    CONSTRAINT ck_assignments_scheduled_end CHECK (
        isfinite(scheduled_end_at) AND scheduled_end_at > starts_at),
    CONSTRAINT ck_assignments_ended CHECK (isfinite(ended_at) AND ended_at > starts_at),
    CONSTRAINT ex_assignments_student_period EXCLUDE USING gist
        (student_id WITH =, effective_period WITH &&),
    CONSTRAINT ex_assignments_place_period EXCLUDE USING gist
        (place_id WITH =, effective_period WITH &&)
);
```

PostgreSQL LEAST ignores NULL unless all arguments NULL; a NULL upper bound is unbounded. Half-open ranges permit adjacent assignments; a zero-length assignment is invalid. The GiST equality operators require btree_gist accessible in the DDL search path. If the extension cannot be installed, explicitly redesign all writers to take student/place locks and validate overlaps, with concurrency tests; no unprotected alternative. Test overlapping same student, overlapping same place, adjacent intervals, open-ended assignment, scheduled expiry, invalid offer identity. Exclusion does not prevent cross-table offer-vs-assignment race; V016 handles same place lock and queue guard.

### V009 — Fees, cancellations and circular dependency

Create hall_fees, then hall_cancellations with dictionary columns and constraints. No student_id in fees. Use source checks and unique keys:

```sql
-- Within hall_fees definition:
-- CONSTRAINT ck_fees_source CHECK (
--     (offer_id IS NOT NULL AND assignment_id IS NULL AND fee_year IS NULL)
--     OR (offer_id IS NULL AND assignment_id IS NOT NULL AND fee_year IS NOT NULL
--         AND fee_year BETWEEN 1900 AND 9999)
-- ),
-- CONSTRAINT uq_fees_offer UNIQUE (offer_id),
-- CONSTRAINT uq_fees_assignment_year UNIQUE (assignment_id, fee_year),
-- CONSTRAINT uq_fees_receipt UNIQUE (receipt_ref),
-- CONSTRAINT ck_fees_amount CHECK (amount_due >= 0 AND amount_due <> 'NaN'::numeric),
-- CONSTRAINT ck_fees_settlement CHECK ((settled_at IS NULL) = (receipt_ref IS NULL)),
-- CONSTRAINT ck_fees_receipt CHECK (btrim(receipt_ref) <> '')
```

Cancellation check: released iff both effective_at and replacement_call_on present; otherwise both NULL; released timestamp >= submitted_at. Routine verifies call date is authority-confirmed and effective release matches assignment. Add partial unique:

```sql
CREATE UNIQUE INDEX uq_hall_cancellations_active_assignment
ON aether.hall_cancellations (assignment_id)
WHERE status IN ('submitted', 'released');

ALTER TABLE aether.hall_offers
ADD CONSTRAINT fk_offers_replacement_cancellation
FOREIGN KEY (replacement_for_cancellation_id)
REFERENCES aether.hall_cancellations(cancellation_id) ON DELETE RESTRICT;
```

Test both/neither fee sources, missing annual year, duplicate receipt, duplicate annual invoice, partial settlement fields, duplicate open cancellation, invalid replacement FK. No annual overdue side effect. Future business routines validate source type, assignment funding path, initial deadline and cancellation date/hold. Fee status derived in view, not stored.

## 6. Academic and dining migrations

### V010 — Academic timetable

Create academic_terms, courses, course_offerings, rooms, class_sessions in that order, with dictionary columns. Unique term code, course code, room label, offering(course_id, term_id, section_code), session(session_id, offering_id). Check term end >= start; finite session start/end and end > start. Prevent overlapping active room bookings:

```sql
SET LOCAL search_path = pg_catalog, aether, pg_temp;
ALTER TABLE aether.class_sessions
ADD CONSTRAINT ex_class_sessions_room_period
EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
) WHERE (cancelled_at IS NULL);
```

Term-date validation through controlled timetable routine (local start >= term start midnight and end <= midnight following inclusive end_date). Coordinate parent term edits; reject edits that invalidate sessions. Test consecutive room 301 classes 09:30–10:30 and 10:30–11:30, overlap at 10:29 rejected, another room valid, cancelled session not blocking room, out-of-term creation rejected by routine. No scheduler-dependent `is_open` column.

### V011 — Course enrollments and instructor assignments

Create course_enrollments and offering_instructors using compound keys and explicit FKs. Enrollment withdrawal after start, timestamps finite. No extra surrogate junction IDs in MVP. No duplicate enrollment or instructor mapping, no hard deletion of enrollment history. Re-enrollment not supported until approved; withdrawal sets timestamp. Teacher authorization requires assignment + active teacher role. Reverse FK access indexes are optional performance candidates. Test two students in one offering, one student in multiple offerings, duplicate pair, missing student, invalid withdrawal, roster effective at session start; nonassigned teacher denied in later security tests.

### V012 — Devices and consent

Create serving_points first (FK dependency for dining devices); insert stable north/south codes. Create devices and consent_records per dictionary. Devices: unique code and login_name, room/point FKs, optional operator_staff_id FK staff. CHECK exactly the correct location for device_type; classroom operator_staff_id NULL. Dining station may remain unbound but cannot make assisted claims until operator is assigned and active. Keep location immutable once used. Add partial unique `uq_consent_current` on (student_id, purpose) WHERE withdrawn_at IS NULL. Validate purpose, notice version, timestamps. No plaintext secrets, fake real device credentials or face bytes. Test duplicate active consent, separate attendance/dining grants, regrant after withdrawal, wrong room/point mapping, inactive device and missing staff binding. Authentication and withdrawal implemented V016.

### V013 — Attendance evidence and decisions

Create room_events first with source_id FK devices, room/student FKs, unique(source_id, source_event_key), entry/exit check, nonblank event key, received_at default clock_timestamp. Then attendance_records per dictionary. Required constraints:

```sql
-- Inside attendance_records definition:
-- CONSTRAINT pk_attendance_records PRIMARY KEY (session_id, student_id),
-- CONSTRAINT fk_attendance_session_offering FOREIGN KEY (session_id, offering_id)
--     REFERENCES aether.class_sessions(session_id, offering_id) ON DELETE RESTRICT,
-- CONSTRAINT fk_attendance_enrollment FOREIGN KEY (offering_id, student_id)
--     REFERENCES aether.course_enrollments(offering_id, student_id) ON DELETE RESTRICT,
-- CONSTRAINT ck_attendance_status CHECK (status IN
--     ('present','late','excused','pending_review','absent')),
-- CONSTRAINT ck_attendance_method CHECK (method IN ('manual','face_assisted')),
-- CONSTRAINT ck_attendance_review_pair CHECK ((reviewed_by IS NULL) = (review_reason IS NULL)),
-- CONSTRAINT ck_attendance_review_reason CHECK (btrim(review_reason) <> ''),
-- CONSTRAINT ck_attendance_times CHECK (departure_at >= arrival_at),
-- CONSTRAINT ck_attendance_absent_review CHECK (status <> 'absent' OR reviewed_by IS NOT NULL),
-- CONSTRAINT ck_attendance_face_evidence CHECK (method <> 'face_assisted' OR evidence_event_id IS NOT NULL)
```

Add evidence/reviewer FKs; recorded_principal name NOT NULL, derived in routine. Face event must match student/room and approved attribution; correction may switch method to manual while retaining original evidence link. A valid manual decision can have unknown arrival time. One official decision per session/student, multiple evidence events permitted. Test mismatch offering, unenrolled student, duplicates, invalid status, missing explicit absent reviewer, missing evidence for face method. Do not infer absence in this table via scheduler; roster derives missing closed-session absence.

### V014 — Cafeteria

Create meal_periods, meal_services, meal_claims. Seed breakfast/lunch/dinner as mandatory reference. Serving_points already in V012. Unique service(period_id, service_date), finite windows, local date validation; service opens/closes on local day (close next midnight allowed). Claim FKs service, student, point, staff, optional device and cancellation staff; method check and consistent source_id, request key nonblank. Check all cancellation fields null or all present, reason nonblank, cancelled_at >= claimed_at. Unique(recorded_by, request_key) and required partial unique:

```sql
CREATE UNIQUE INDEX uq_meal_claims_active_service_student
ON aether.meal_claims (service_id, student_id)
WHERE cancelled_at IS NULL;
```

No point_id in uniqueness. Do not store token number, per-counter meal service duplicate, balance or remaining servings on student. Test same service/student across two points, different service valid, invalid cancellation fields, original cancelled claim retained, same request key conflict. Routine checks current residence and active service; tests after V016–V019.

### V015 — Protected face templates

Create face_templates per dictionary: bigint identity, consent FK, nullable encrypted_template bytea, model_version and key_version nonblank, created_at/revoked_at. CHECK active ciphertext nonnull with octet_length > 0, revoked ciphertext NULL; revoked_at >= created_at. Required index `uq_face_templates_active_model` on (consent_id, model_version) WHERE revoked_at IS NULL. No pgvector/recognition algorithm in database MVP; no raw image, model weights, secret key or plaintext template. Test NULL active material rejected, revoked material must be cleared, duplicate active model denied, separate models allowed. Use fictional byte strings only. No direct matching-service SELECT on entire base table; purpose/device-scoped routines in V016, grants V019.

## 7. Business logic, audit and access

### V016 — Authorized routines and transaction contracts

Implement reusable authorization, validation and core mutation helpers, then wrappers. Split this migration into reviewed consecutive versions if the team needs smaller units *before* shared application; coordinate renumbering. Do not grant public EXECUTE. All core helpers qualify objects, use `SECURITY DEFINER SET search_path = pg_catalog, aether, pg_temp` where elevated access is required, verify `session_user`/business group/scope, and do not commit. See Standards §6–7. Avoid fake actor inputs; derive all actor columns. Functions below use named parameters with `p_` prefix; signatures are proposed stable interfaces. Return structured jsonb with `code`, relevant IDs and existing status, no sensitive metadata. Expected invalid business cases return codes without partial changes; unauthorized calls error 42501; unexpected failures propagate and roll back.

#### A. Authorization and administrative operations

| Routine / interface | Inputs and required behavior |
|---|---|
| `f_require_staff(p_role text)` internal | Resolve original login to active staff, verify PostgreSQL group membership AND business role, lock active staff row SHARE for writes; role codes from fixed allowlist, not caller-provided security claims. Return staff_id internally. |
| `f_require_teacher(p_offering_id bigint)` internal | Same + verify offering_instructors, lock assignment row SHARE for writes; removal takes conflicting row lock. No information leak to nonassigned teacher. |
| `f_require_device(p_type text)` internal | Resolve session_user to device, membership camera_service, correct type and active state; read identifiers first, acquire device lock in student-first order and recheck. Do not accept claimed source_id as identity. |
| `f_register_student`, `f_update_student`, `f_update_private_details` | Registrar-only, explicit dictionary fields, named constraints, immutable student ID; audit permitted fields, log private update occurrence without values. Admission data correction reviewed; no retroactive offer rewriting. |
| `f_manage_reference_data`, `f_manage_timetable`, `f_manage_enrollment` (split into concrete routines by operation) | Authorized registrar/academic admin; explicit fields; validate term boundaries, active registry, enrollment intervals, room conflicts; coordinate session locks, no destructive rewrite of historical attendance. Instructor add/remove audited and serialized with authorization checks. |
| `f_manage_staff_role`, `f_manage_device`, `f_bind_dining_operator` | Identity admin; explicit operations, active staff role validation, audit membership/binding changes; database GRANT remains separately privileged provisioning. No device location rewrite after event/claim history. |

No generic `update_any_table(table, jsonb)` helper. Use dedicated typed routines even where the table above groups related operations.

#### B. Hall core routines

| Function and parameters (proposed) | Contract |
|---|---|
| `f_queue_candidate(p_student_id text, p_admission_cycle integer)` | Authority; global queue lock, student active/self-financed; rank required for automated merit selection; unique cycle; explicit requeue only if authorized. |
| `f_issue_hall_offer(p_place_id bigint, p_admission_cycle integer, p_amount numeric, p_payment_due_at timestamptz, p_cancellation_id bigint)` | Authority; NULL cancellation for general vacancy; acquire queue advisory lock, choose eligible candidate in confirmed scope/merit order, handle ties/unknown ranks or cohorts as REVIEW_REQUIRED, student/place/candidate locks, recheck no reservation/assignment/hold conflict. Link replacement and same department/call date when applicable. Create offer + initial fee atomically; deadline/amount supplied by authority. Do not invent prices. |
| `f_allocate_hall_place_core(p_student_id text, p_place_id bigint, p_offer_id bigint, p_receipt_ref text)` | Authority; NULL offer/receipt for scholarship, direct usable free-place allocation and 4-year local end. Otherwise verify offer/initial fee/student/place, use timely server timestamp, settle fee, accept offer, mark candidate allocated and create assignment together. Receipt retry returns original matching assignment; conflict if receipt belongs elsewhere. No general allocation bypassing unresolved cancellation. |
| `f_expire_hall_offer(p_offer_id bigint)` | Authorized job/authority, queue lock then same student/place/offer/fee ordering; recheck now > deadline and unpaid; mark expired and candidate withdrawn pending explicit requeue; paid/accepted returns ALREADY_PROCESSED. Return vacancy/cancellation and next eligible candidate or review outcome for next call. |
| `f_generate_annual_fees(p_fee_year smallint, p_amount numeric, p_due_at timestamptz)` | Job/authority, authority-supplied amount/year/deadline and eligible paid-offer assignments; lock involved students in sorted order and recheck relevant assignments; set-based INSERT SELECT, conflict only on assignment/year; preserve existing fee values and report conflicts if amount/deadline differs. No charge generation from unapproved values. |
| `f_settle_annual_fee(p_fee_id bigint, p_receipt_ref text)` | Authority; lock student/assignment/fee; receipt retry, no partial settlements; never release assignment. |
| `f_submit_hall_cancellation(p_assignment_id bigint)` | Authority records manual request; lock relevant rows; preserve occupancy, one pending/effective application. |
| `f_release_hall_assignment(p_cancellation_id bigint, p_replacement_call_on date)` | Authority; same queue/student/place/assignment/application lock protocol; active assignment only; set ended_at, effective_at, replacement date and released status atomically; audit. Do not issue next offer early. |

Expiration job must advance the queue, not fabricate a next payment amount/deadline or impersonate a staff member. Return the next eligible call for authority processing; actual offer issuance uses confirmed payment terms. If team later supplies an approved automatic policy, add a dedicated audited job issuance path with explicit service actor identity. Keep replacement holds until fulfilled. General vacancy allocation must still use confirmed merit rules. For the lab, demonstrate expiry followed by next offer with supplied authority terms.

Use a fixed documented transaction-level advisory key (e.g. `pg_advisory_xact_lock(4508, 1)`) for all hall queue/vacancy writers; no session advisory lock. Re-read state under row locks. Scholarship end example: `((v_now AT TIME ZONE 'Asia/Dhaka') + interval '4 years') AT TIME ZONE 'Asia/Dhaka'`. Check candidate/offer/assignment conflicts against entire proposed period. For all accepted payments use actual DB clock after locks; payment <= due, expiry > due. No unreviewed backdated receipt or direct UPDATE from backend.

#### C. Attendance core routines

| Function | Contract |
|---|---|
| `f_record_attendance_core(p_session_id bigint, p_student_id text)` | Assigned teacher, manual check-in. Lock student/session/enrollment and teacher authorization; open session, active registry and roster at start; classify server timestamp; first row preserved on duplicate. Returns official decision. |
| `f_ingest_room_event(p_student_id text, p_source_event_key text, p_kind text, p_observed_at timestamptz)` | Classroom device principal; derive room/source, lock student/device/attendance consent, validate granted/current and occurrence at/after grant, clock tolerance. Unique event key; same payload returns original, different payload conflict. Identify candidate session by timetable/roster. Valid entry can create first decision using shared private attendance implementation. Valid exit retained; ambiguous/delayed/out-of-order evidence review. Do not trust caller session/room or claim absent from a failed recognition. |
| `f_correct_attendance(p_session_id bigint, p_student_id text, p_status text, p_arrival_at timestamptz, p_departure_at timestamptz, p_reason text)` | Assigned teacher; lock same authorization and data; allow missed record after class, explicit absent/excused; nonblank reason and derived reviewer; validate times when known, no fabricated timestamp; retain original evidence; audit once. Reject cancelled sessions unless separate approved policy. |

Classification expression: `CASE WHEN v_arrival_at > v_starts_at + interval '15 minutes' THEN 'late' ELSE 'present' END`. Use half-open session windows. Scope internal shared implementation to trusted callers; do not grant it directly if it bypasses checks. If delayed camera evidence needs manual review without a session, retain only valid consented evidence and expose a scoped review query; do not insert an attendance decision with an invented session. Optional carry-forward pending rows require team decision and defensible evidence. Room events are not a continuous monitoring service.

#### D. Dining core routines

| Function | Contract |
|---|---|
| `f_claim_meal_core(p_student_id text, p_service_id bigint, p_point_id integer, p_request_key text)` | Staff dining_operator, manual; derive actor, lock student/service, check active registry/effective residence/open service. Match prior request key and payload first; return original state on replay. Insert claim with current time, method manual, NULL device. Partial unique index final protection; return DUPLICATE only for named active-claim index. |
| `f_claim_meal_assisted(p_student_id text, p_service_id bigint, p_request_key text)` | Dining station principal only; derive device and point; verify active bound staff/role, lock actor/student/device/consent/service, recheck binding and current dining consent; same claim rules and idempotency with method face_assisted/source_id. Unknown identity falls back to staff manual path. |
| `f_cancel_meal_claim(p_claim_id bigint, p_reason text)` | Dining supervisor; lock original student/service/claim, reason nonblank, record cancel actor/time; repeated cancellation returns original state; retain history. No reopening old request key. |
| `f_manage_meal_service` (typed create/cancel operations) | Authorized hall/dining authority per approved policy (MVP dining supervisor for service schedule); local date/window validation, exclusive service lock for changes; no deletion or date rewrite once claims exist. |

For duplicate INSERT, prefer targeted `ON CONFLICT (service_id, student_id) WHERE cancelled_at IS NULL DO NOTHING RETURNING claim_id` and handle no returned row. Handle request-key conflict separately by named unique constraint and verify original payload; never suppress every 23505. Replays must not be served again: API distinguishes fresh RECORDED from ALREADY_PROCESSED even when original claim active. No meal served before commit confirmation. North/south share the same service identifier.

#### E. Consent and protected templates

- `f_grant_consent(p_student_id text, p_purpose text, p_notice_version text)`: authorized consent handler verifies real consent outside DB; lock student; insert current grant with server timestamp, reject duplicate or return existing if identical. Never assume consent from enrollment.
- `f_withdraw_consent(p_student_id text, p_purpose text)`: same student lock then consent lock; mark withdrawn, set revoked_at and encrypted_template NULL for active templates in same transaction. Audit metadata only; trigger external cache invalidation after commit; do not claim old backups erased.
- `f_store_face_template(p_consent_id bigint, p_model_version text, p_key_version text, p_ciphertext bytea)`: trusted service only, purpose/device scope, active consent lock, ciphertext only, rotate/revoke prior template as authorized. No public template retrieval.
- `f_get_face_template(p_consent_id bigint, p_model_version text)`: trusted matching service, scope + active consent + active device + active material, lock/recheck for current access. Matching scope must be limited to authorized purpose/station and deliberate check-in; no general export. Confirm encryption/retention and deployment identity before real material. An already exported copy cannot be recalled merely by row lock; cache invalidation is mandatory.

#### F. Three required read functions

| Function | Result and authorization |
|---|---|
| `f_residence_at(p_student_id text, p_at timestamptz)` | Hall authority/approved reporter; effective assignment_id, place/hall, period, or no residence. Use `effective_period @> p_at`; no private details. Live dining uses internal residence lookup only. |
| `f_meal_eligibility(p_student_id text, p_service_id bigint, p_at timestamptz)` | Dining operator/supervisor gets live preview using server time (NULL means live server time; reject non-NULL historical request from ordinary dining roles); approved historical reporter may use explicit as-of. Return eligibility reason and active claim indicator, not family/fee data. Mutation rechecks. |
| `f_attendance_summary(p_offering_id bigint, p_student_id text)` | Assigned teacher or approved scoped reporter; count present/late/excused/absent/pending and eligible closed sessions, including missing rows as absent. No percentage until institutional policy. |

Implement internal read helpers separate from exposed authorized functions when business cores need access across roles. Avoid recursive privilege checks or granting hall reports to dining. Read functions that use server clock/locks must be VOLATILE; stable snapshot reads may be STABLE when appropriate.

#### G. Three transaction-controlled lab procedures

Create invoker wrappers (not SECURITY DEFINER; no SET clause). Use fully qualified helper calls. Example:

```sql
CREATE PROCEDURE aether.p_claim_meal(
    IN p_student_id text,
    IN p_service_id bigint,
    IN p_point_id integer,
    IN p_request_key text,
    INOUT p_result jsonb
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
    p_result := aether.f_claim_meal_core(
        p_student_id, p_service_id, p_point_id, p_request_key
    );
    COMMIT;
END;
$$;
```

Implement `p_allocate_hall_place(IN student text, IN place bigint, IN offer bigint, IN receipt text, INOUT result jsonb)` and `p_record_attendance(IN session bigint, IN student text, INOUT result jsonb)` similarly, with named `p_` parameters. Helpers verify every authorization and write atomically. Top-level psql `CALL` in autocommit mode only; no outer BEGIN, no COMMIT in exception block. Backend uses helper functions in caller-owned transaction, not these wrappers. Grant appropriate helper and wrapper EXECUTE in V019; the helper must be safe to call without wrapper. Unexpected exceptions abort rather than returning false success. Test forced failure before commit. Lab procedures are intentionally transaction-ending to meet the source requirement, not a pattern required for every API operation.

#### H. Cursor/bulk requirement

Implement a bounded expiry cursor/loop reading due offers ordered by deadline, offer_id, using a fixed candidate snapshot and rechecking each under locks via `f_expire_hall_offer`. For a multi-item transaction, acquire global queue lock and prelock involved students in sorted order before per-item locks; avoid reverse multi-row order. Alternatively drive one transaction per item from top-level job calls, and demonstrate the cursor in a bounded batch separately. Use per-item subtransaction exception handling for specifically expected failures, no commits inside exception blocks; propagate unexpected errors. Return each outcome; no offer issued without approved payment terms. Compare with set-based annual fee generation and unique assignment/year guard. Document batch size, lock duration, rerun and partial-success semantics.

**V016 acceptance:** unit tests of every outcome and invalid path as trusted setup/test actors; no broad grants yet. Test time boundaries using relative live fixtures, not altering server clock. Verify privilege checks within core helpers before exposing them. Routine code is to be implemented from these contracts; the wrapper example requires the corresponding core function.

### V017 — Guards and audit triggers

Install BEFORE guards and AFTER audits only after core functions exist. Use named trigger functions, fixed trusted search paths if privileged, no public execute. Required minimum:

| Trigger | Timing | Responsibility |
|---|---|---|
| trg_attendance_guard | BEFORE INSERT OR UPDATE ROW | Immutable session/student/offering keys; review and allowed transitions; no timestamp invention. Authorization still in core. |
| trg_attendance_insert_audit | AFTER INSERT ROW | One event including official status/method and reviewer metadata only. |
| trg_attendance_update_audit | AFTER UPDATE STATEMENT | OLD/NEW transition tables; join immutable PK; one event per actual changed row, explicit field comparison, include correction reason. No competing row UPDATE audit. |
| trg_meal_claim_guard | BEFORE UPDATE ROW | Immutable claim identity/service/student/point/request key; one-way cancellation only; no reopen. |
| trg_meal_claim_audit | AFTER INSERT OR UPDATE ROW | Insert/cancel events, no-op ignored. |
| trg_hall_assignment_audit | AFTER INSERT OR UPDATE ROW | Allocation/release and permitted changes. |
| trg_hall_fee_audit | AFTER INSERT OR UPDATE ROW | Invoice/settlement, allowed monetary metadata; no raw receipt credentials. |

Also implement offer/cancellation state guards (offered→accepted/expired only; submitted→released/rejected/withdrawn), immutable core identities, and audited registry, timetable, role/device, consent operations via either trigger or explicit helper, never both. Audit consent/template actions without ciphertext; private details change logs omit values. No audit recursion. Example transition trigger declaration:

```sql
CREATE TRIGGER trg_attendance_update_audit
AFTER UPDATE ON aether.attendance_records
REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
FOR EACH STATEMENT
EXECUTE FUNCTION aether.tf_audit_attendance_update();
```

No column list on this transition-table UPDATE trigger. Function compares allowed fields with IS DISTINCT FROM, joins old/new on stable keys, inserts sanitized events set-wise or iterates. Do not grant application writes to base tables. Test one insert = one event; three actual bulk updates = three events; no-op = zero; explicit absent correction audited; forced audit exception rolls back all business writes. Test illegal transition and immutable-key update using disposable owner setup, then permission denial as real roles.

### V018 — Scoped read interfaces and reports

Create views with explicit columns, aliases, documented row granularity and time semantics. Use security_barrier for views protecting row filters, owner rights only where deliberate; security_invoker requires underlying grants (see Standards). Use session_user and role/assignment predicates, or an authorized set-returning function where stronger checks/parameterization needed. Internal unrestricted views remain ungranted. Suggested interfaces:

| View | Grain / columns and access |
|---|---|
| v_student_directory | One student; ID, name, batch, program/department codes/names, registry/funding; registrar only. Q01 adds current residence separately. |
| v_student_private_profile | One student + optional blood group/parents via LEFT JOIN; registrar only, never general reporting. |
| v_current_residents | One effective assignment per resident at DB clock, place/hall and assignment period; hall scope. |
| v_hall_availability | One place; occupied, reserved, replacement_hold, free or unusable; derive counts by hall. Overdue unresolved offer still reserved. |
| v_hall_waiting_list | Candidate, admission scope/rank, status/open offer; exclude allocated/withdrawn from active queue; flag unknown rank/ties. Hall only. |
| v_student_fee_status | One fee, derive student through source, paid/due/overdue; hall only. |
| v_session_roster | One session/eligible enrollment, left join decision; closed noncancelled missing → absent; open/future missing → not_recorded; cancelled excluded. Teacher assigned offerings only. |
| v_meal_service_summary | One service/point aggregate with active claims; campus totals from same rows, not independent counter services. |
| v_student_attendance_summary | One offering/student status-count summary, assigned scope; no percentage. |

Implement Q01–Q12 in `database/queries/Q01_...sql` etc. Query examples and plan tests outside migrations; views/functions inside migration only if stable API. Q07–Q12 use LAG, GROUPING SETS, date spines, running SUM, zero-safe growth, range occupancy and fee aging as described in architecture. Use local date and explicit date range; no fake monthly results. Test missing optional private row, missing attendance after closure, role scope, cancellation effects, zero-activity dates/months. Read access must not expose arbitrary student lookups to camera service.

### V019 — Explicit permissions and negative tests

Revoke public access to all schema tables/sequences/routines; verify global default EXECUTE revoke for actual owner. Grant USAGE on aether to approved group roles and SELECT/EXECUTE only on exact interfaces/signatures. No GRANT ALL, no base-table mutations, no future wildcard grants. Map business role checks to actual PostgreSQL group memberships. Example (after real routines/views exist):

```sql
GRANT USAGE ON SCHEMA aether TO aether_registrar, aether_dining_operator;
GRANT SELECT ON aether.v_student_directory, aether.v_student_private_profile
TO aether_registrar;
GRANT EXECUTE ON FUNCTION aether.f_claim_meal_core(text, bigint, integer, text)
TO aether_dining_operator;
GRANT EXECUTE ON PROCEDURE aether.p_claim_meal(text, bigint, integer, text, jsonb)
TO aether_dining_operator;
```

Grant remaining interfaces according to Standards matrix; assisted claim/event/template functions only to approved station/service group with internal purpose checks; no raw base table SELECT. Grant internal helper EXECUTE only when required by invoker caller and safe independently; definer-owned routines can call internal functions without exposing them. Audit writer never granted to ordinary users. Use real individual logins (not SET ROLE from owner as a substitute for session_user tests). Verify `has_schema_privilege`, `has_table_privilege`, `has_function_privilege` and actual SQL denial; test PUBLIC, unassigned teacher, registrar private access, dining no private, camera wrong location/purpose, staff role deactivation, fake actor attempt, auditor no mutation, job limited permissions. Verify production backend identity gate remains closed until resolved.

### V020 — Workload-driven indexes

Run synthetic benchmark baseline after V019. Add only justified nonunique indexes in a versioned migration; record reason, exact query, baseline and after-plan in PR. Candidate examples:

```sql
CREATE INDEX idx_enrollments_student_offering
ON aether.course_enrollments (student_id, offering_id);
CREATE INDEX idx_attendance_student_session
ON aether.attendance_records (student_id, session_id);
CREATE INDEX idx_offers_due_open
ON aether.hall_offers (payment_due_at, offer_id) WHERE status = 'offered';
CREATE INDEX idx_claims_service_point_active
ON aether.meal_claims (service_id, point_id) WHERE cancelled_at IS NULL;
```

These examples are not mandatory; compare against existing constraint indexes and workload. For large live tables, consider separately configured nontransactional CREATE INDEX CONCURRENTLY migration, not ordinary transaction. Do not remove integrity indexes in benchmark. Run ANALYZE after fixture import, repeat plans and record timings/buffers and write cost. No fabricated benchmark numbers; partitioning/materialized views deferred.

## 8. Seeds, tests and evidence layout

| File/directory | Contents |
|---|---|
| seeds/reference/ | Confirmed department/program mappings, hall inventory, rooms, actual approved settings; stable natural-key inserts, no secrets. Mandatory role/meal/counter/hall reference codes versioned in owning migration. |
| seeds/demo/ | Deterministic fictional student/staff/places/terms/offerings/claims/attendance fixtures; synthetic byte strings; never real biometric data. Owner-only disposable import. |
| tests/integrity/ | V002–V015 constraint failures; expected SQLSTATE + named constraint; transaction rollback after test. |
| tests/security/ | Real restricted logins, group + business role checks, denied raw reads/writes, wrong teacher, station and purpose, unsafe actor attempts. |
| tests/concurrency/ | Independent connections with synchronized start and timeouts; capture both outcomes and final invariant, no manual serial substitute. |
| tests/migration/ | Empty install, upgrade, validate ledger/checksum, failure rollback, backup/restore with roles. |
| queries/ | Q01–Q12; explain before/after scripts with fixed parameters. |

### Required concurrency scenarios

| Race | Expected result |
|---|---|
| Same lunch/student, north vs south | One fresh RECORDED, one DUPLICATE; one uncancelled claim. |
| Same request key replay | One fresh serving, subsequent ALREADY_PROCESSED; cancelled original not resurrected. |
| Last place allocation vs offer/other allocation | At most one conflicting reservation/assignment; losing request structured outcome. |
| Same student candidates across cycles | At most one open offer. |
| Initial settlement vs expiry | One coherent terminal state; accepted includes fee+assignment; expired has neither successful settlement nor assignment. |
| Release vs meal claim | Serialized on student; eligibility based on order under locks, no post-release new claim. |
| Session cancellation vs check-in | Serialized parent lock; no accepted check-in after cancellation. |
| Consent withdrawal vs ingestion/template access | No new authorized access after withdrawal commits; clear material; manual path available. |
| Teacher removal vs correction | Assignment/role rechecked under lock; no unauthorized correction after revocation. |

Use a fixed time anchor for historical fixtures and current-time relative fixtures for live windows. Target 2,000 students, 80 offerings, 1,600 sessions, 100k+ attendance, 150k+ eligible claims across 180 days; verify actual counts and eligibility. Test ordinary absence after closure and late cutoff exactly 15 minutes. See full acceptance matrix in architecture §6. Record commands, outputs, role denials, race transcripts, query plans, restore evidence and individual contributions. No real personal data in Git or benchmark screenshots.

## 9. Implementation checkpoints and team handoff

- **Checkpoint A (V001–V005):** registry and role structure, default deny, audit helper, basic owner-only synthetic tests. No production grants.
- **Checkpoint B (V006–V011):** hall and academic structural constraints; revised ERD reflects actual columns/cardinalities; overlapping range and composite FK tests.
- **Checkpoint C (V012–V015):** station/consent, attendance and dining facts; protected fields and duplicate guards. No face access until authorized routines exist.
- **Checkpoint D (V016–V019):** three lab workflows with functions, procedures, triggers, scoped queries and real role checks. If Lab 11 occurs earlier, implement one fully protected vertical slice on a reviewed branch with its required routines/audit/grants rather than exposing unfinished tables; reconcile migration sequence before shared apply.
- **Checkpoint E (V020 + tests):** Q01–Q12, cursor/bulk exercise, benchmark evidence, concurrency and restore tests, final lab demonstration.

Suggested ownership (not assigned to individuals): registry/security, hall, academic attendance, dining, device/consent + test coordination. All contributors review dependencies and contribute DB work. One reviewer minimum for every SQL PR; coordinate version numbers. The existing lab requirements are preserved in Database_Plan_v2 §6.

## 10. References, decisions and limitations

Source files: original `Database_Plan.md` and `migration.md`; this revision adopts the proposed design decisions in the companion v2 architecture and standards. Official PostgreSQL 18 references: https://www.postgresql.org/docs/18/ddl-constraints.html , https://www.postgresql.org/docs/18/sql-createfunction.html , https://www.postgresql.org/docs/18/sql-createprocedure.html , https://www.postgresql.org/docs/18/sql-createview.html ; Flyway: https://documentation.red-gate.com/flyway/flyway-concepts/migrations/versioned-migrations .

This is a detailed implementation plan with selected SQL DDL and routine examples, **not twenty complete executable migration scripts**. No live database/repository, Flyway installation, SQL execution, migration history or performance result has been verified. Confirm existing shared history, actual PostgreSQL version, institutional ID/merit/fee/attendance rules, device/consent retention and trusted backend identity before live deployment. Do not enable a partially implemented workflow simply because its table migration succeeds.
