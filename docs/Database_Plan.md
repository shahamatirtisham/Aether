# Aether database implementation plan

**IUT CSE · Software Development and CSE 4508 RDBMS Programming Lab · 30 November 2026**

Build three PostgreSQL workflows that can be demonstrated from psql: allocate a hall place, record classroom attendance, and serve a resident one meal across two cafeteria counters. Camera integration uses the same rules as staff-assisted identification. This document specifies the target database. The [existing ERD](Aether_ERD.pdf) and its editable sources describe the earlier proposal and need revision before the design defence.

## 1. Rules the database must represent

| Area | IUT rule | Implementation consequence |
|---|---|---|
| Registry | The ID card shows student ID, name, program, department, blood group and both parents’ names. CSE and SWE are programs in the CSE department. | Store the ID as text. Link each student to a program and obtain the department through it. Limit access to family and blood-group fields. |
| ID format | In the supplied example, `23 · 00 · 4 · 1 · 1 · 31` represents batch year, a literal two-zero spacer, department, program, section and student serial. | Preserve all nine digits, including the spacer. Store the batch as a full year and keep actual class rosters separately. Treat code mappings beyond the supplied example as reference data to confirm. |
| Hall allocation | Full and partial scholarship students receive a place immediately for four years. Self-financed students receive offers by admission merit and availability. | Funding and residence are separate facts. Only an effective hall assignment confers residence. |
| Fees | A self-financed student must pay by the initial offer deadline to secure the place. They subsequently owe annual fees. | Expire an unpaid initial offer and call the next candidate. An overdue annual fee leaves an existing assignment and meal eligibility in force. |
| Leaving a hall | Students apply manually to the hall authority for cancellation. Scholarship assignments end automatically after four years. | Keep application, effective release and replacement offer as separate events. After a cancellation the next candidate is from the departing student’s department and is called the following month. |
| Cafeteria | Residents eat breakfast, lunch and dinner at the cafeteria. North and south have separate servers. The official allowance is one serving per meal. Non-residents are ineligible. No meal token or card is issued. | Share one dated meal service and one duplicate check across counters. Use current residence for both counters. |
| Classroom | Check-in opens automatically. Students arriving more than 15 minutes after scheduled start are late. A teacher can correct missed attendance. The system should record departures and handle consecutive classes in one room. | Schedule by room and offering. Separate room observations from attendance decisions. Instructor count is outside the attendance rules. |

## 2. Schema and relationships

Use a dedicated `aether` schema. The first column listed is the primary key unless a compound key is specified. Use generated identity keys for internal IDs, text for institutional codes, integer for rank, exact numeric for monetary amounts, date for academic days and timestamptz for instants. Display times and determine calendar dates in Asia/Dhaka. Use half-open time intervals throughout. Foreign keys retain referenced history. Restrict physical deletion of students, offers, assignments, fees, attendance, meal claims and audit records.

### Registry, staff and identity

| Table | Columns and keys | Integrity and use |
|---|---|---|
| departments | department_id, department_code, name | Unique code. Keep the ID-card digit as a separate reference attribute if the institutional department code is textual. |
| programs | program_id, department_id FK, program_code, name, card_digit | Unique program code and card digit within department. A department has many programs. |
| students | student_id text PK, full_name, program_id FK, batch_year, admission_department_id FK, admission_rank, funding_type, registry_status | Admission department preserves waiting-list membership if academic program changes. Positive merit rank for ranked candidates. Funding is full scholarship, partial scholarship or self-financed. Validate the supplied nine-digit pattern, including positions 3–4 equal to 00, for this ID scheme. |
| student_private_details | student_id PK/FK, blood_group, father_name, mother_name | At most one restricted row per student. Allow unknown values until supplied. |
| staff_users | staff_id, login_name, display_name, active | Unique authenticated principal. |
| roles / staff_roles | roles(role_id, role_code), staff_roles(staff_id FK, role_id FK) | Unique role code and compound staff-role PK. One staff member may perform several authorized duties. |
| consent_records | consent_id, student_id FK, purpose, notice_version, granted_at, withdrawn_at | One current grant per student and purpose. Separate attendance and dining consent. |
| face_templates | template_id, consent_id FK, encrypted_template, model_version, created_at, revoked_at | Link protected material to its grant. Restrict retrieval to the matching service. Revoke and clear material on withdrawal in the same transaction. |
| audit_events | event_id, occurred_at, actor_principal, action, target_type, target_key, changed_fields, reason | Append sanitized changes, including scheduled system actions. Allowlist logged fields. Exclude templates, family details and raw camera payloads. |

### Hall places, offers and fees

| Table | Columns and keys | Integrity and use |
|---|---|---|
| halls | hall_id, name | Seed North Hall, Utility Building (UB) and South Hall. UB connects the other two halls. |
| hall_places | place_id, hall_id FK, place_label, room_label, usable | One allocatable place per row. Unique label within hall. Capacity comes from usable places supplied by the authority. |
| hall_candidates | candidate_id, student_id FK, admission_cycle, queued_at, queue_status | Unique student/cycle. Queue self-financed applicants. Join to admission department and rank. Retain outcomes for staff review. |
| hall_offers | offer_id, candidate_id FK, place_id FK, offered_at, payment_due_at, status, issued_by FK, replacement_for_cancellation_id nullable FK | Status offered, accepted or expired. Reserve one open offer per place and per candidate using partial unique indexes. Deadline follows issue time. |
| hall_assignments | assignment_id, student_id FK, place_id FK, offer_id nullable unique FK, starts_at, scheduled_end_at nullable, ended_at nullable, assigned_by FK | Scholarship entry has a four-year scheduled end. Paid self-financed entry references its offer. Check student and place against that offer. Enforce non-overlapping effective intervals for each student and place. |
| hall_fees | fee_id, student_id FK, offer_id nullable FK, assignment_id nullable FK, fee_year nullable, amount_due, due_at, settled_at nullable, receipt_ref nullable | For the proposed single-settlement model, an initial fee references one offer and an annual fee references one assignment/year. Enforce exactly one source, matching student, unique offer or assignment/year, nonnegative amount and unique payment receipt. Fee amounts and deadlines are inputs from the authority. |
| hall_cancellations | cancellation_id, assignment_id FK, submitted_at, received_by FK, effective_at nullable, replacement_call_on nullable, status | Keep the manual application on record. Record the effective release and the call date confirmed by the hall authority. One effective cancellation per assignment. |

Use the earlier of scheduled expiry and effective termination as the exclusive assignment end. A view derives residential or non-residential status at any instant. Cross-table operations that reserve or allocate a place must lock the same place row and recheck both offers and assignments. An expired scholarship must stop conferring residence at the scheduled instant even if a housekeeping job is delayed.

### Academic timetable and attendance

| Table | Columns and keys | Integrity and use |
|---|---|---|
| academic_terms / courses | terms have term_id, code, start_date, end_date. Courses have course_id, department_id FK, code, title. | Unique catalog and term codes. Validate date ordering. |
| course_offerings | offering_id, course_id FK, term_id FK, section_code | Unique course/term/section. Record teaching format if useful for reporting. |
| offering_instructors / course_enrollments | Compound keys (offering_id, staff_id) and (offering_id, student_id), both columns FKs. Enrollment also stores enrolled_at and withdrawn_at. | Authorize assigned teachers. Evaluate enrollment at scheduled class start for both attendance and roster reports. |
| rooms / class_sessions | rooms(room_id, room_label). Sessions have session_id, offering_id FK, room_id FK, starts_at, ends_at, cancelled_at nullable. | Require start before end, within the term. Prevent overlapping active bookings of the same room. Adjacent classes can share a boundary. Unique (session_id, offering_id) supports the attendance FK. |
| room_events | event_id, source_id, source_event_key, room_id FK, student_id FK, kind, observed_at, received_at | Authenticated, consented entry or exit. Unique source/event key makes retries safe. Preserve occurrence and receipt times separately. |
| attendance_records | Compound PK (session_id, student_id), offering_id, status, arrival_at nullable, departure_at nullable, method, evidence_event_id nullable FK, recorded_principal, reviewed_by nullable FK, review_reason nullable | Composite FKs (session_id, offering_id) and (offering_id, student_id) enforce the correct roster. Status present, late, excused or pending_review. A manual correction can establish attendance without inventing a camera timestamp. |

### Cafeteria

| Table | Columns and keys | Integrity and use |
|---|---|---|
| meal_periods / serving_points | meal_periods(period_id, code), serving_points(point_id, code) | Seed breakfast, lunch, dinner and the two points north and south. Serving points are distinct from residence halls. |
| meal_services | service_id, period_id FK, service_date, opens_at, closes_at, cancelled_at nullable | Unique period/date campus-wide. Enforce a valid local service window. Both counters use this same row. |
| meal_claims | claim_id, service_id FK, student_id FK, point_id FK, claimed_at, recorded_by FK, method, cancelled_at nullable, cancelled_by nullable FK, cancel_reason nullable | Unique (service_id, student_id) where cancelled_at is null. All cancellation fields are set together. Retain cancelled claims and record authorized corrections. |

## 3. Database workflows

### Allocate, pay, occupy and release

1. Register funding, admission cohort, department and rank. For a scholarship holder, allocate a free place immediately with a four-year term. A capacity mismatch goes to the hall authority for resolution. Record both the failure and outstanding allocation in the operator’s result.
2. For self-financed applicants, list eligible candidates in merit order. For a cancellation vacancy, constrain the list to the departing student’s department and respect the authority’s replacement call date. Serialize selection for the applicable queue and reserve the place in the same transaction as issuing the offer. If ranks tie or cohort ordering is unknown, refer selection to the authority.
3. Record timely initial payment, accept the offer and create the assignment atomically. A repeat of the same receipt returns its existing outcome. An expired unpaid offer releases its reservation and advances the queue. Use the original payment deadline under lock when payment and expiry race. Handle disputed or late payments through the authority.
4. Create one annual fee per self-financed assignment and fee year. Derive paid, due or overdue from settlement and deadline. Changing an annual fee cannot release a place.
5. Record a cancellation application when received. On effective release, close the assignment and use the confirmed replacement call date for the vacancy. Scholarship expiry works directly from the four-year end. Keep the cancellation-specific replacement rule scoped to cancellations until the authority confirms its application to other vacancies.

### Open a class, record attendance and correct it

Derive session state from database time, the scheduled interval and cancellation. At the scheduled start, an enrolled student can check in automatically. At the scheduled end, expose the closed roster. This design also works when a scheduler restarts. Store the first valid arrival. Exactly 15 minutes after start is present and later is late. Repeated sightings preserve the first classification. An authorized teacher can correct a missed or incorrect record after class with a reason and an audited before/after change.

For room 301 with consecutive classes meeting at 10:30, use timetable and roster membership to identify each possible session. Store exits even when class attribution is ambiguous. **Proposed for team review:** carry forward a student believed to be in the room as pending for the second class. A later observation may support confirmation. Until the team agrees what establishes presence, keep ambiguous exits and missing events for teacher review. An exit at 10:31 alone should not silently settle attendance for two classes. Keep departure time available to the teacher. Defer minimum stay, early-departure penalties, and percentage calculations.

Use authenticated source occurrence time for camera events and database time for staff check-in. Reject impossible timestamps and route delayed, out-of-order or boundary-ambiguous evidence for review under a documented clock tolerance. Read-only roster reports derive absence only for a closed, non-cancelled session with an eligible enrollment and no attendance or pending case.

### Claim a meal at either counter

Resolve the dining operator, lock the student, capture database time, and verify an active registry record, effective residence and an open dated service. Insert the approved claim and audit it in one transaction. A north/south race must yield one serving and one duplicate outcome. A non-resident, including a student with only a hall offer, is ineligible. Uncertain recognition leads to staff identification under the same rules. A dining supervisor may cancel an erroneous claim with a reason. A subsequent claim must pass every check again.

## 4. PostgreSQL contracts, concurrency and access

| Contract | Implementation target |
|---|---|
| Three transaction-controlled procedures | Implement p_allocate_hall_place for direct scholarship allocation or paid-offer acceptance, p_record_attendance for check-in and p_claim_meal for serving. Return structured outcomes such as RECORDED, DUPLICATE, INELIGIBLE, WINDOW_CLOSED and REVIEW_REQUIRED. Add supporting routines for offers, cancellation, corrections and consent withdrawal. |
| Three read-only functions | f_residence_at(student, instant) returns the effective assignment. f_meal_eligibility(student, service, instant) previews residence, service and duplicate state. f_attendance_summary(offering, student) returns counts by status and eligible closed sessions. Mutations recheck under lock. |
| Triggers | BEFORE mutation guards immutable claim/attendance keys and legal status transitions. AFTER row triggers capture successful allocations, claims, payments and attendance creation. An AFTER UPDATE statement trigger uses old/new transition tables to audit bulk attendance corrections once per changed row. |
| Cursor or bulk exercise | Process due offer expirations in deadline order. Recheck each locked offer, return an item outcome for already-paid or expired rows and handle known exceptions per item. Compare with set-based annual fee generation using the assignment/year unique key. |
| Constraints and isolation | Use unique indexes as the final duplicate guards. Use range exclusion constraints for assignment and room-booking intervals, with btree_gist for equality keys where available. If unavailable, serialize all writers on parent rows and check overlaps under lock. |
| Transaction boundary | In psql invoke transaction-ending SECURITY INVOKER wrappers through top-level CALL with autocommit. Keep validated writes in narrowly granted SECURITY DEFINER helpers with fixed safe search paths and qualified object names. End transactions outside exception blocks. Backend callers choose either these wrappers on autocommit connections or the same helpers in caller-owned transactions. |

Use a consistent lock order across hall workflows: queue scope when selecting candidates, then student, place, offer, assignment and fee. Dining and attendance lock the student before dependent records. Coordinate timetable changes and service cancellation with check-in through compatible shared/exclusive locks on the relevant session or service. Check current state after acquiring locks. Distinguish expected uniqueness and overlap failures by constraint name. Propagate unexpected errors, including audit failures, so partial writes roll back. Retry deadlocks and serialization failures only at the whole-transaction boundary.

Use separate roles for migration owner, registrar, hall authority, assigned teacher, dining operator, dining supervisor, reporting reader, restricted camera service and auditor. Derive actors from authenticated principals. For the lab, map individual database logins through session_user. A pooled backend needs a trusted identity mapping before deployment. Revoke public execution of privileged routines and direct application writes to base tables. Limit reports by role and offering. Manual identification must work when a camera is unavailable or consent is withdrawn. Agree retention periods before retaining real room events or biometric material.

## 5. Queries, reports and indexes

| ID | Report | SQL technique and expected result |
|---|---|---|
| Q01 | Student directory | Join student, program, department and current residence. Restrict private details to registry staff. |
| Q02 | Session roster | Join enrollment intervals to a session and left join attendance. Show derived absence only after closure. |
| Q03 | Meal check | Resolve service and residence at the requested time. Return eligibility and any approved claim across both points. |
| Q04 | Hall availability | Join usable places to effective assignments and open reservations. Show free, reserved and occupied counts. |
| Q05 | Vacancy call list | Filter by vacancy, department and call date. Order eligible candidates by admission merit. Flag unresolved ties. |
| Q06 | Audit search | Filter sanitized changes by record, actor and period. Return correction reasons to authorized reviewers. |
| Q07 | Attendance trend | Conditional aggregates by course and week, with LAG for changes in present, late and pending counts. |
| Q08 | Counter demand | GROUPING SETS by service date, meal and serving point, including campus totals. |
| Q09 | Cumulative meals | Aggregate approved claims per day, then compute a running SUM across a date spine. |
| Q10 | Monthly dining demand | LAG over monthly totals with zero-activity months included and NULLIF for percentage change. |
| Q11 | Hall occupancy history | Join reporting dates to effective assignment intervals. Count occupied places and compare months per hall. |
| Q12 | Annual fee ageing | Group unpaid annual fees by due year and overdue duration. Return aggregate amounts and counts to the hall authority. |

Expose reusable scoped roster, residence, meal-service summary, hall waiting-list and fee-status views. Q07–Q12 are the six analytical queries. Benchmark representative roster, queue and meal-summary queries before adding optional indexes. Candidate keys include course_enrollments(student_id, offering_id), room_events(room_id, observed_at), meal_claims(service_id, point_id) and audit_events(target_type, target_key, occurred_at). Keep integrity indexes in both runs. ANALYZE identical seeded data, capture EXPLAIN (ANALYZE, BUFFERS) for the same parameters several times, and report measured timings, row estimates and buffers.

## 6. Migration sequence and delivery

The repository contains a draft database/migrations/001_student_management.sql with malformed identity syntax and table definitions, and an empty 002_staff_and_roles.sql. Inspect the actual database and migration history before choosing a fresh bootstrap or an additive upgrade. Preserve any existing data. For legacy integer student IDs, verify text conversion against authoritative IDs before adding format constraints. The filenames below describe planned work.

| Order | Deliverable | Checkpoint |
|---|---|---|
| 001 | Registry, programs, restricted student details and required schema | Register fictional CSE and SWE students in the same department. |
| 002 | Staff, roles, login mappings and audit infrastructure | Identify a real demo actor for every business write. |
| 003 | Halls, places, candidates, offers, assignments, fees and cancellations | Create tables before adding mutually dependent foreign keys. Install integrity constraints and authorized allocation/payment paths. |
| 004 | Terms, courses, offerings, instructors, enrollments, rooms and sessions | Build a two-class timetable for the same room. |
| 005 | Room events, attendance, corrections and scoped roster | Demonstrate automatic window, duplicate handling and after-class correction using fictional events. |
| 006 | Periods, serving points, services, claims and cancellation | Demonstrate a north/south race using a resident allocated through migration 003. |
| 007 | Consent, protected templates and camera ingestion permissions | Enable face-assisted writes only after checking purpose-specific consent. |
| 008 | Reporting, remaining role grants, bulk routines and performance indexes | Run Q01–Q12 and denied-access tests under actual restricted logins. |

Use one ordered migration runner with an applied-version ledger, checksum and execution lock. Make schema migrations transactional where supported. Keep reference seeds replayable, synthetic fixtures separate and secrets outside Git. Record database version, extension availability and bootstrap commands in the implementation repository when the scripts exist.

## 7. Verification and lab evidence

Use a disposable database, a fixed synthetic seed and a reproducible time anchor. Target 2,000 fictional students, several admission cohorts, 80 offerings, 1,600 sessions, at least 100,000 attendance records and 150,000 eligible meal claims across 180 days. Distribute claims across both counters and seed scholarship expiry, unpaid annual fees and consecutive classes. Before benchmarking, verify actual row counts and eligibility. Run live-window tests separately from historical fixture imports. Keep the import path owner-only.

| Test group | Required evidence |
|---|---|
| Registry and permissions | Preserve all ID digits, reject duplicate IDs, resolve two programs in one department and deny private fields to teachers and dining staff. |
| Hall allocation | Exercise both scholarships, automatic four-year expiry, paid and unpaid initial offers, merit selection, same-department replacement next month and late annual fees. Race two allocations for the last place and race a payment against expiry. |
| Release | Application submission preserves residence until effective release. At release both place availability and cafeteria eligibility change consistently. Verify the replacement call date supplied by the authority. |
| Attendance | Check just before class, at start, exactly 15 minutes in, immediately after cutoff and at end. Test wrong roster, duplicate and out-of-order camera events, adjacent classes, manual correction and unauthorized edits. |
| Dining | Test both counters concurrently, a different meal on the same day, a pending hall offer, expired residence, an overdue annual fee, claim cancellation and valid reclaim. |
| Audit and rollback | Force an audit failure and verify no business write survives. Bulk-correct three attendance records and verify exactly three sanitized change events. |
| Consent and recovery | Withdraw consent while check-in is attempted. Verify protected access stops and manual check-in works. Replay migrations/seeds and restore a backup to an isolated database with separately provisioned roles. |

For Lab 4, prepare the revised ERD, one-page outline and slides. Include PKs, FKs, optionality, associative tables and time-dependent rules. For Lab 11, demonstrate at least half the schema, working examples of a function, procedure and trigger, 5–7 queries, sample data and a partial workflow. For Lab 14, demonstrate all three workflows, at least three functions, three transaction-controlled procedures, three triggers, the bulk exercise, twelve queries and the concurrent two-counter test. Retain SQL outputs, denied-access results, measured query plans, restore evidence and individual contributions for the report and viva.

## 8. Decisions still needed

| Decision | How to proceed meanwhile |
|---|---|
| Which event determines the month of a replacement call: submission, approval or move-out? | Have the hall authority supply the call date. Avoid calculating it from a guessed event. |
| How are tied ranks, multiple cohorts, calendar-year fee deadlines and exceptional scholarship extensions handled? | Preserve the underlying dates, ranks and staff decisions. Use authority-supplied deadlines and the confirmed ordinary four-year scholarship term. |
| What establishes attendance across consecutive classes, and how should early departure affect credit? | Record separate room evidence and allow teacher review. Demonstrate the room 301 scenario with synthetic events. |
| How should excused sessions, lateness and pending reviews affect attendance percentages? | Deliver status counts and defer percentage-based reports. |
| What are the actual place inventory, code mappings, approved evidence retention periods and device clock tolerance? | Use labeled fictional fixtures for development and confirm these inputs before live operation. |
