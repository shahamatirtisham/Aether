# Build the Aether database, one migration at a time

A **migration** is a numbered SQL file that changes the structure of a database. In migration 001 you create a place to store students. In 002 you create a place to store staff. Later, when a teacher corrects a student's attendance, the database can link the correction to both people.

**Start with 001.** By the end of that lesson you will have typed four short table definitions and tested them with one fictional student. Each box labeled **Write** goes in the named file, in the order shown. Boxes labeled **Try** are practice commands.

## Set up a practice database

1. Open a terminal in the Aether project folder. Run `ls database/migrations`. You should see `001_student_management.sql` and `002_staff_and_roles.sql`.
2. With PostgreSQL running, use the commands below to create a fresh database for this tutorial. They assume your local PostgreSQL login can create databases. If you already have an empty practice database, set `PGDATABASE` to its name and skip the `createdb` command.
3. Check the database name printed by the last command before running any migration.

```bash
export PGDATABASE=aether_practice
createdb aether_practice
psql -X -c 'SELECT current_database(), session_user;'
```

Use these terminal commands in the same shell so it remembers `PGDATABASE`. If you normally connect as another PostgreSQL user, set `PGUSER` to that login first.

The repository's first SQL file is an unfinished draft. For a fresh, unapplied project, replace its contents with the **Write** blocks below. If your team already applied a version to a shared database, practice in a separate copy of the project and put shared changes in a new numbered migration.

## 001 · Register one student

**File:** `database/migrations/001_student_management.sql`

### Step 1. Give Aether its own schema

A schema groups related tables under a name. After this step, `aether.students` will mean the table called `students` inside the `aether` schema. `BEGIN` groups all four table definitions into one change. You will finish it with `COMMIT` in step 5.

**Write** at the top of the file.

```sql
BEGIN;

CREATE SCHEMA aether;
REVOKE CREATE ON SCHEMA aether FROM PUBLIC;
```

### Step 2. Create departments

Think of one row as one department. For CSE, the readable code is `CSE` and the digit on the ID card is `4`. The database also gives each department an internal number. Programs will use that number to point back to their department.

**Write** below the schema lines.

```sql
CREATE TABLE aether.departments (
    department_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    department_code text NOT NULL UNIQUE CHECK (btrim(department_code) <> ''),
    name text NOT NULL CHECK (btrim(name) <> ''),
    card_digit text UNIQUE CHECK (card_digit ~ '^[0-9]$')
);
```

Read the first column slowly. `integer` means a whole number. `GENERATED ALWAYS AS IDENTITY` tells PostgreSQL to assign it. `PRIMARY KEY` means it identifies exactly one row. On the next line, `NOT NULL` requires a value, `UNIQUE` prevents a repeated code, and `CHECK` rejects a blank code.

### Step 3. Create programs

CSE and SWE can both belong to the CSE department. Give each program its own row. The `REFERENCES` line is a **foreign key**. It requires the department to exist before a program can point to it. That is why you wrote departments first.

**Write** next.

```sql
CREATE TABLE aether.programs (
    program_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    department_id integer NOT NULL REFERENCES aether.departments,
    program_code text NOT NULL CHECK (btrim(program_code) <> ''),
    name text NOT NULL CHECK (btrim(name) <> ''),
    card_digit text CHECK (card_digit ~ '^[0-9]$'),
    UNIQUE (department_id, program_code),
    UNIQUE (department_id, card_digit)
);
```

### Step 4. Create students

Use the card ID as text so PostgreSQL keeps every digit. For the example `230041131`, read the pieces as `23 / 00 / 4 / 1 / 1 / 31`: batch, two fixed zeros, department, program, section and serial. The pattern in the first column checks for two digits, two literal zeros and five more digits.

**Write** next.

```sql
CREATE TABLE aether.students (
    student_id text PRIMARY KEY
        CHECK (student_id ~ '^[0-9]{2}00[0-9]{5}$'),
    full_name text NOT NULL CHECK (btrim(full_name) <> ''),
    program_id integer NOT NULL REFERENCES aether.programs,
    batch_year integer NOT NULL CHECK (batch_year BETWEEN 1900 AND 9999),
    admission_department_id integer NOT NULL REFERENCES aether.departments,
    admission_rank integer CHECK (admission_rank > 0),
    funding_type text NOT NULL CHECK (
        funding_type IN ('full_scholarship', 'partial_scholarship', 'self_financed')
    ),
    registry_status text NOT NULL DEFAULT 'active'
        CHECK (registry_status IN ('active', 'inactive', 'graduated')),
    CHECK (left(student_id, 2) = right(batch_year::text, 2))
);
```

A student has a current program and a department at admission. Keeping the admission department lets the hall authority look up the correct waiting list later. Funding records whether the student has a full scholarship, a partial scholarship or is self-financed. Residence will come from an actual hall assignment in 003.

### Step 5. Add private card details and finish the file

A teacher needs a student's name for attendance. Their parents’ names and blood group belong in a separate table so you can restrict access later. Here `student_id` is both a primary key and a foreign key. Each student can have at most one private-details row.

**Write** at the bottom, including the final `COMMIT;`.

```sql
CREATE TABLE aether.student_private_details (
    student_id text PRIMARY KEY REFERENCES aether.students,
    blood_group text,
    father_name text,
    mother_name text
);

COMMIT;
```

### Step 6. Run the file and inspect the result

**Try in the terminal**, from the project folder.

```bash
psql -X -v ON_ERROR_STOP=1 -f database/migrations/001_student_management.sql
psql -X -c '\dt aether.*'
```

The first command reads your saved file and stops at the first error. The second should list **departments, programs, students and student_private_details**. To see a table's columns and keys, run `psql -X -c '\d aether.students'`.

### Step 7. Follow one student through the tables

**Try in psql.** Type `psql -X` in the terminal. At the database prompt, paste the example below. The first insert creates a fictional department. The second uses its generated ID to create a program. The third uses that program to register a student. Finally, the SELECT follows those same links back to the readable names.

```sql
BEGIN;
INSERT INTO aether.departments (department_code, name, card_digit)
VALUES ('TEST', 'Fictional department', '4');

INSERT INTO aether.programs (department_id, program_code, name, card_digit)
SELECT department_id, 'DEMO', 'Fictional program', '9'
FROM aether.departments WHERE department_code = 'TEST';

INSERT INTO aether.students
    (student_id, full_name, program_id, batch_year, admission_department_id, funding_type)
SELECT '990049101', 'Demo Student', program_id, 2099, department_id, 'self_financed'
FROM aether.programs WHERE program_code = 'DEMO';

SELECT s.student_id, p.program_code, d.department_code
FROM aether.students AS s
JOIN aether.programs AS p USING (program_id)
JOIN aether.departments AS d ON d.department_id = p.department_id
WHERE s.student_id = '990049101';
ROLLBACK;
```

You should see **990049101 | DEMO | TEST**. The last line, `ROLLBACK`, removes the practice rows. Your four tables stay because the migration already committed them. Type `\q` to return to the terminal. This is a good stopping point for your first session.

## 002 · Record who did what

**File:** `database/migrations/002_staff_and_roles.sql`

Imagine a teacher marks a student present after the camera missed them. You need to know who the teacher is, whether they can change attendance, and what they changed. Write the four tables below in sequence.

### Step 1. Create a staff account

One row connects a PostgreSQL login to a staff member. The login name must be unique so a change can be traced to one person.

**Write** at the top.

```sql
BEGIN;

CREATE TABLE aether.staff_users (
    staff_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login_name name NOT NULL UNIQUE,
    display_name text NOT NULL CHECK (btrim(display_name) <> ''),
    active boolean NOT NULL DEFAULT true
);
```

### Step 2. Name the roles

One row names one duty, such as lecturer or hall authority.

**Write** next.

```sql
CREATE TABLE aether.roles (
    role_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_code text NOT NULL UNIQUE CHECK (btrim(role_code) <> '')
);
```

### Step 3. Assign roles to people

A staff member can have several duties. Each row connects one staff ID to one role ID. Making the pair the primary key prevents assigning the same role twice.

**Write** next.

```sql
CREATE TABLE aether.staff_roles (
    staff_id bigint NOT NULL REFERENCES aether.staff_users,
    role_id integer NOT NULL REFERENCES aether.roles,
    PRIMARY KEY (staff_id, role_id)
);
```

### Step 4. Keep a change history

One row records one change. For an attendance correction, save the actor, attendance record key, old and new status, and reason. The JSON columns hold these named pieces of information. Later you will write a trigger, a function PostgreSQL runs automatically when a row changes.

**Write** next.

```sql
CREATE TABLE aether.audit_events (
    event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    actor_principal name NOT NULL DEFAULT session_user,
    action text NOT NULL,
    target_type text NOT NULL,
    target_key jsonb NOT NULL,
    changed_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
    reason text
);
```

### Step 5. Set permissions and finish

**Write** at the bottom. These lines keep table access restricted and require explicit permission for future functions created by the dedicated Aether owner in this database.

```sql
REVOKE ALL ON ALL TABLES IN SCHEMA aether FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

COMMIT;
```

**Try in the terminal.**

```bash
psql -X -v ON_ERROR_STOP=1 -f database/migrations/002_staff_and_roles.sql
psql -X -c '\dt aether.*'
```

Expect eight tables in total. **Try in psql** to give a fictional teacher one role and read it back.

```sql
BEGIN;
INSERT INTO aether.staff_users (login_name, display_name)
VALUES ('demo_teacher', 'Demo Teacher');
INSERT INTO aether.roles (role_code) VALUES ('lecturer');

INSERT INTO aether.staff_roles (staff_id, role_id)
SELECT s.staff_id, r.role_id
FROM aether.staff_users AS s CROSS JOIN aether.roles AS r
WHERE s.login_name = 'demo_teacher' AND r.role_code = 'lecturer';

SELECT s.display_name, r.role_code
FROM aether.staff_roles AS sr
JOIN aether.staff_users AS s USING (staff_id)
JOIN aether.roles AS r USING (role_id);
ROLLBACK;
```

Expect **Demo Teacher | lecturer** in the empty practice database. The role assignment records a duty. In 008 you will grant the database permissions that let a teacher exercise it.

## 003 · Give a student a hall place

**File to create:** `database/migrations/003_hall_allocation.sql`. From here on, each section is a writing exercise. Start each file with `BEGIN;`, create its tables in the listed order, and end with `COMMIT;`. The snippets illustrate individual rules. Use the [database plan’s column list](Database_Plan.md#2-schema-and-relationships) when filling out each table.

Start with one question: *Is this student living in a hall today?* You can answer it from an assignment with a student, place, start and end. The other tables explain how the student got the place and what happened afterward.

| Write this table | What one row means | Detail to get right |
|---|---|---|
| halls | One hall, such as North Hall | Give each hall a unique name. |
| hall_places | One available bed or place in a hall | Two beds in the same room need distinct place labels. |
| hall_candidates | One self-financed student waiting in one admission cycle | Link to student, admission department and merit rank. |
| hall_offers | One invitation to take a particular place | Record who issued it, the deadline and whether it is open, accepted or expired. |
| hall_assignments | One student's period of residence in one place | Full and partial scholarship assignments get a four-year end date. |
| hall_fees | One initial payment due for an offer, or one annual fee due for an assignment | Store the amount due, deadline and settlement. Use a unique receipt reference. |
| hall_cancellations | One application received by the hall authority | Record submission, effective release and the authority's next call date separately. |

**Write the first protection.** After defining offers, add these indexes. The first protects a place from being promised to two people. The second protects a student on the list from receiving two open offers.

```sql
CREATE UNIQUE INDEX uq_open_offer_place
    ON aether.hall_offers (place_id) WHERE status = 'offered';

CREATE UNIQUE INDEX uq_open_offer_candidate
    ON aether.hall_offers (candidate_id) WHERE status = 'offered';
```

**Then write the allocation routine.** A routine is a named set of database steps. For a self-financed student who pays the initial fee, perform three writes together: settle the fee, accept the offer and start the assignment. If any step fails, undo all three. For a scholarship student, start the four-year assignment directly. Use the same place lock for both paths so two staff members cannot allocate the last bed at the same time.

**Walk through one case.** A self-financed student receives an offer on Monday. On Tuesday morning they still have only an offer, so the cafeteria lookup returns non-residential. They pay before the deadline on Tuesday afternoon. The assignment starts and the lookup returns residential. A year later an overdue annual fee appears in the fees table. The assignment stays active.

**Check before moving on.** Test a missed initial deadline, an overdue annual fee and automatic scholarship expiry. For a manual cancellation, release the place on the effective date and select the next eligible student in merit order from the departing student's department. Use the authority's date for the next-month call while its exact calculation is open.

## 004 · Put one class on the timetable

**File to create:** `database/migrations/004_academic_timetable.sql`.

1. Create `academic_terms` for the start and end dates of each term, then `courses` for catalog entries.
2. Create `course_offerings`. A course such as Database Systems may be taught every year. One offering means a particular term and section of that course.
3. Create `offering_instructors` and `course_enrollments`. Each row links one teacher or student to an offering. Keep enrollment start and withdrawal times so a later withdrawal preserves earlier class history.
4. Create `rooms`, then `class_sessions`. A session is one meeting of an offering, with a room, start and end. Require the end to be later than the start. Prevent overlapping bookings in the same room.

**Try on paper, then in the database.** Book room 301 from 09:30 to 10:30 and again from 10:30 to 11:30. At exactly 10:30 the second session opens automatically. The test for an open session is `starts_at <= current_time_value AND current_time_value < ends_at`, with cancelled sessions excluded. In your SQL, use a database timestamp such as `clock_timestamp()` for that value. Both bookings should succeed. Moving the second start to 10:29 should fail.

## 005 · Record an arrival and let a teacher correct it

**File to create:** `database/migrations/005_attendance.sql`.

1. Write `room_events`. Store who was seen, the room, entry or exit, and when the event happened and was received. Give each device event a unique (source, event key) pair so retransmission cannot count twice.
2. Write `attendance_records`. One row answers “what is this student's status for this class session?” Make (session_id, student_id) its primary key. Link the session and offering together, and the student and enrollment together, as specified in the plan.
3. Write `p_record_attendance` for check-in. Verify enrollment at class start, the open session and authorized source. On the first valid arrival, use the expression below. A repeat check-in keeps the first result.
4. Write the teacher correction routine separately. An assigned teacher can enter a missed attendance after class. Save the reason and reviewer. If the arrival time is unknown, leave it empty. Add a trigger to log the change.

**Expression to use inside the check-in routine**

```sql
CASE WHEN arrival_at > starts_at + interval '15 minutes'
     THEN 'late' ELSE 'present' END
```

**Check with a 10:00 class.** A 10:15:00 arrival is present. A 10:15:01 arrival is late. If a student stays in room 301 between two classes, keep the observed exit and flag unclear attendance for teacher review. The team still needs to decide when an exit proves attendance in the second class. Report counts until the attendance percentage rule is agreed.

## 006 · Serve one lunch across two counters

**File to create:** `database/migrations/006_cafeteria.sql`.

1. Create `meal_periods` for breakfast, lunch and dinner, and `serving_points` for north and south.
2. Create `meal_services`. One row means a particular meal on a particular date. Both counters must look up the same lunch service ID.
3. Create `meal_claims`. One row records the student, service, counter, time and staff member who served them. Add the index below after this table exists.

```sql
CREATE UNIQUE INDEX uq_approved_meal
    ON aether.meal_claims (student_id, service_id)
    WHERE cancelled_at IS NULL;
```

Read that index as “only one uncancelled claim for this student and service.” Leaving the counter out of the key is what makes the two servers share the limit.

4. Write `p_claim_meal`. Identify the operator, check the student has an active hall assignment at serving time, and check the service is open. Insert the claim and audit entry together. If the specific index above reports a duplicate, tell the operator the meal was already claimed.
5. Add a supervisor correction for serving mistakes. Record the cancellation time, staff member and reason. Keep the original row so the correction can be reviewed.

**Check with two terminals.** In both, use the same fictional resident and lunch service. Submit one claim from north and one from south. Expect one success, one duplicate and one active claim. Change the service to dinner and a new claim can succeed.

## 007 · Connect camera check-in to student consent

**File to create:** `database/migrations/007_consent_and_camera.sql`.

1. Write `consent_records`. One row means a student agreed to a particular use, such as attendance. Store the purpose, notice version, grant time and withdrawal time. Allow at most one current grant per student and purpose.
2. Write `face_templates`. Link each protected recognition template to its consent record. Store the encrypted material, model version and revocation time.
3. Write the camera intake routine. Verify the device and current consent, then pass an accepted event to the attendance rules from 005. Preserve the event's observed time when handling delays.
4. Write consent withdrawal. Record the withdrawal and clear the linked protected material together. Serialize withdrawal and intake on the same consent so an old grant cannot authorize a new event.

**Check.** Give a fictional student attendance consent, withdraw it, then try camera check-in. Camera intake should reject it. An assigned teacher should still be able to take attendance manually.

## 008 · Give each person the right reports and permissions

**File to create:** `database/migrations/008_reports_and_access.sql`.

1. Start with one **view**, a saved SELECT query. Build a class roster by joining offerings, enrollments and students. Include students who have no attendance row yet by using a LEFT JOIN to attendance.
2. Scope the roster to the signed-in teacher's offerings. Add hall waiting-list, fee and cafeteria reports. Use the twelve [named queries](Database_Plan.md#5-queries-reports-and-indexes) as your checklist.
3. Grant each role access to its routines and reports. Sign in as a teacher to test the teacher's permissions. Repeat as a dining operator and as a hall authority user.
4. Add the batch job for expiring offers. Have it recheck the deadline and payment under lock before releasing each reservation. For annual fees, enforce one fee per assignment and year so rerunning the job is safe.
5. Run reports on the same fictional dataset before and after adding an index. Use `EXPLAIN (ANALYZE, BUFFERS)` to record how PostgreSQL executed the query. Save the measured plans for the lab.

**Check.** The assigned teacher can correct attendance and see the roster. A teacher for another offering is denied. Dining staff can check meal eligibility, and their reports exclude private card fields.

## When a command gives an error

| What you see | What to do |
|---|---|
| The terminal says the SQL file does not exist | Run `pwd` and `ls database/migrations`. Run the file command from the Aether project root. |
| PostgreSQL says the schema already exists | Check `current_database()` and list tables using `\dt aether.*`. If 001 already succeeded in your practice database, continue to its registration exercise. |
| An insert violates a foreign key | Check that the parent exists. For a student, first look up the program and department rows. |
| psql says the current transaction is aborted | Read the first error. In an interactive practice transaction, enter `ROLLBACK;`, correct the cause and retry the exercise. |
| The tables exist but there are no demo students | The practice example ends in a rollback. Run the example again and inspect the SELECT result before the rollback. |

## When you assemble all eight files

Apply each file once in numeric order. Keep reference values such as the three hall names in `database/seeds/reference/` and fictional students in `database/seeds/demo/`. Put repeatable checks in `database/tests/`. Run them against a fresh practice database, including two simultaneous meal claims and two attempts to allocate the last place. For a shared database, use the migration tracking, routine permissions, audit and recovery requirements in the [implementation plan](Database_Plan.md#6-migration-sequence-and-delivery).
