# Aether — Database architecture and implementation plan v2

**IUT CSE | Software Development + CSE 4508 RDBMS Programming Lab | 2 December 2026**  
Status: proposed implementation baseline, pending team approval and institutional confirmations.  
Companion documents: [Database_Standards.md](Database_Standards.md) · [Migration_Plan_v2.md](Migration_Plan_v2.md).

## 1. Scope and design decisions

This revision supersedes the *proposed* schema in `Database_Plan.md` (30 November 2026) and the eight-migration tutorial in `migration.md` once approved. It is not a record of an applied migration. The original IUT rules are retained; implementation changes are identified below. The older ERD must be revised separately.

Aether has three database-centered workflows: hall allocation and fees, classroom attendance, and residential dining. The same authoritative registry supports them. Face assistance is consent-based and used at designated stations, with staff-assisted identification available under the same business rules. Do not automatically deny attendance or a meal solely because recognition fails. No continuous surveillance, raw footage repository, criminal profiling, payment gateway, or generalized university ERP is in scope.

| Rule from the existing plan | Database interpretation |
|---|---|
| ID card contains student ID, name, program, department, blood group and parents' names; CSE and SWE belong to CSE department | Preserve card ID as text; derive current department via program; restrict private card fields. |
| Example `23 / 00 / 4 / 1 / 1 / 31` | Preserve nine digits and two-zero spacer; store full batch year. Do not use encoded section as a course roster. Confirm mappings and other ID schemes before production. |
| Full and partial scholarships get residence immediately for four years | Create a hall assignment, not a Boolean flag. Capacity shortage is an outstanding allocation requiring authority resolution. |
| Self-financed offers depend on merit and availability | Offer is not residence; timely initial settlement and assignment are atomic. |
| Annual hall fees remain due | Overdue annual fees do not terminate residence or meals. |
| Manual cancellation and next-month same-department replacement | Preserve application, effective release and authority-provided replacement call date. No inferred month rule. |
| Breakfast, lunch and dinner; north/south serving points; no meal token | One dated campus-wide service per meal period; only residents; at most one uncancelled claim per student/service. |
| Attendance opens at scheduled start; more than 15 minutes is late | First valid check-in; exactly 15 minutes is present; teacher can correct; retain departure evidence and review ambiguity across adjacent classes. |

### Decisions adopted in this proposed baseline

- Keep institutional `student_id text` as the primary key: readable and adequate for current IUT scope. Do not add a surrogate solely to optimize a nine-character ID. If IDs can change routinely, revisit before deployment; never silently rewrite identifiers.
- Keep `student_private_details` as an optional 1:1 extension, because its security boundary is real. No other split of ordinary student attributes is warranted.
- Retain actual many-to-many tables for enrollment, instructor assignment and staff roles. Derive residential state, overdue state, ordinary absence, occupancy and aggregate counts.
- Retain `attendance_records.offering_id` and add `hall_offers.student_id` as *controlled redundancy* backed by composite FKs. Remove `hall_fees.student_id`; it is obtained from its sole source.
- Add an authenticated `devices` registry, explicit corrected `absent` status, per-student open-offer uniqueness, named constraints and one audit path per change. Keep one enrollment interval per offering/student for MVP; re-enrollment after withdrawal is an unresolved institutional rule.
- Use PostgreSQL 18 as a proposed reference target (pin the actual installed major/minor across development and CI), a single `aether` application schema, and Flyway versioned native SQL. No requirement to install an unreleased database version. Verify `btree_gist` availability before implementing range constraints.
- Use 20 logical migrations and an explicit deploy/bootstrap step. Migration plan is implementation guidance, not a complete executable SQL bundle.

## 2. Logical architecture and access patterns

```mermaid
erDiagram
    departments ||--o{ programs : contains
    programs ||--o{ students : current_program
    departments ||--o{ students : admission_department
    students ||--o| student_private_details : restricted
    students ||--o{ hall_candidates : applies
    hall_candidates ||--o{ hall_offers : receives
    halls ||--o{ hall_places : contains
    hall_places ||--o{ hall_offers : reserves
    hall_places ||--o{ hall_assignments : occupies
    students ||--o{ hall_assignments : residence
    hall_offers o|--o| hall_assignments : accepted_offer
    hall_assignments ||--o{ hall_cancellations : applications
    hall_offers o|--o| hall_fees : initial_fee
    hall_assignments o|--o{ hall_fees : annual_fee
    courses ||--o{ course_offerings : offered
    academic_terms ||--o{ course_offerings : during
    students ||--o{ course_enrollments : enrolls
    course_offerings ||--o{ course_enrollments : roster
    staff_users ||--o{ offering_instructors : teaches
    course_offerings ||--o{ offering_instructors : assigned
    rooms ||--o{ class_sessions : hosts
    course_offerings ||--o{ class_sessions : meets
    class_sessions ||--o{ attendance_records : decisions
    course_enrollments ||--o{ attendance_records : eligible
    students ||--o{ room_events : evidence
    devices ||--o{ room_events : reports
    meal_periods ||--o{ meal_services : scheduled
    meal_services ||--o{ meal_claims : records
    students ||--o{ meal_claims : claims
    serving_points ||--o{ meal_claims : serves
    staff_users ||--o{ staff_roles : assigned
    roles ||--o{ staff_roles : permissions
    students ||--o{ consent_records : grants
    consent_records ||--o{ face_templates : protects
```

Diagram is conceptual; full constraints, optional relationships and physical definitions are in §§3–4 and the migration plan. In particular a fee has exactly one source, not both.

| Access pattern | Minimal authoritative data |
|---|---|
| Student ID lookup | students PK; program/department only for display |
| Registrar complete profile | students + programs + departments + optional private details |
| Dining claim | students + effective assignment + service + existing claim + operator authorization; no family/academic joins |
| Attendance check-in | students + class session + enrollment + attendance + authorized actor; consent/device only for assisted path |
| Hall merit queue | candidates + admission data + open offers/assignments as required |
| Analytics | Indexed historical facts, scoped views, aggregates on demand |

A normal view saves developers from rewriting joins; it does not cache data. Start normalized and benchmark before denormalizing. Do not execute one SQL query per student in a roster (N+1 problem).

## 3. Physical data dictionary

Notation: `!` = NOT NULL, `?` = nullable; PK implies NOT NULL; `I` = integer identity (small reference tables); `B` = bigint identity (transactional entities); `S` = text institutional student ID. All identity IDs are `GENERATED ALWAYS AS IDENTITY`. FK column type must match the parent. `ts` = timestamptz, `d` = date, `t` = text, `n` = integer, `bool` = boolean. Unless stated, FK deletion is RESTRICT and referenced keys are immutable. Nonempty text codes are trimmed/validated; UTC instants are displayed/interpreted in Asia/Dhaka. The migration plan specifies named constraints and index placement.

### 3.1 Registry and staff

| Table | Columns (type and optionality) | Keys, integrity, meaning |
|---|---|---|
| departments | department_id I PK; department_code t!; name t!; card_digit t? | Unique code and nonnull digit; digit single ASCII numeral. |
| programs | program_id I PK; department_id integer! FK; program_code t!; name t!; card_digit t? | Unique (department_id, program_code) and (department_id, card_digit); nullable digit until confirmed. |
| students | student_id S PK; full_name t!; program_id integer! FK; batch_year smallint!; admission_department_id integer! FK; admission_rank n?; funding_type t!; registry_status t! default active; created_at ts! default now() | ID regex `^[0-9]{2}00[0-9]{5}$` for confirmed scheme, batch 1900–9999 and matching two year digits; rank positive when present. Funding: full_scholarship, partial_scholarship, self_financed. Status: active, inactive, graduated. Unranked candidates require authority review. Admission department is historical, not current program department. |
| student_private_details | student_id S PK/FK; blood_group t?; father_name t?; mother_name t? | Blood group in A+/A-/B+/B-/AB+/AB-/O+/O- or NULL; unknown names NULL, not empty strings. Registry-only access. |
| staff_users | staff_id B PK; login_name name!; display_name t!; is_active bool! default true | Unique login, linked to provisioned individual DB principal for lab. No plaintext passwords. |
| roles | role_id I PK; role_code t! | Unique role code, required controlled reference values. |
| staff_roles | staff_id bigint! FK; role_id integer! FK | PK(staff_id, role_id); remove assignment through audited authorized operation; not an array. |
| audit_events | event_id B PK; occurred_at ts! default clock_timestamp(); actor_principal name!; action t!; target_type t!; target_key jsonb!; changed_fields jsonb! default '{}'; reason t? | Actor from authenticated principal, not caller string. Target key is canonical object with stable IDs; sanitized allowlist changes only; append-only for application roles. |

Admission rank belongs to a confirmed admission cohort/merit scope. Do not enforce globally unique rank. Preserve original funding and admission facts for hall decisions; any authorized corrections must not retroactively rewrite previous offers or assignments. The MVP assumes one admission per student and records exceptional changes as reviewed decisions.

### 3.2 Hall allocation and fee history

| Table | Columns | Keys and rules |
|---|---|---|
| halls | hall_id I PK; name t! | Unique name; North Hall, Utility Building (UB), South Hall. |
| hall_places | place_id B PK; hall_id integer! FK; place_label t!; room_label t!; is_usable bool! default true | Unique(hall_id, place_label). Capacity from usable places, not a manually maintained count. |
| hall_candidates | candidate_id B PK; student_id S! FK; admission_cycle n!; queued_at ts! default now(); queue_status t! default waiting | Unique(student_id, admission_cycle), unique(candidate_id, student_id) for offer FK. Status waiting, allocated, withdrawn; offered state derived from open offer. Self-financed applicants only, enforced in routine. Cycle is year-like positive configured value; no automatic cross-cohort ordering. |
| hall_offers | offer_id B PK; candidate_id bigint!; student_id S!; place_id bigint! FK; offered_at ts!; payment_due_at ts!; status t! default offered; issued_by bigint! FK staff; replacement_for_cancellation_id bigint? FK | Composite FK(candidate_id, student_id) to candidates. Unique(offer_id, student_id, place_id). Status offered, accepted, expired; due > offered. Partial unique indexes on place_id AND separately student_id while offered. Link cancellation after cancellation table exists. Expired/accepted terminal in MVP. |
| hall_assignments | assignment_id B PK; student_id S! FK; place_id bigint! FK; offer_id bigint?; starts_at ts!; scheduled_end_at ts?; ended_at ts?; assigned_by bigint! FK staff; effective_period tstzrange generated stored | Unique offer_id; composite FK(offer_id, student_id, place_id) to offers (nullable offer allowed for scholarships); end values > start; effective interval `[starts_at, least(scheduled_end_at, ended_at))`, upper unbounded when both NULL. GiST exclusion on student and on place separately. Scholarship vs self-financed allocation checked by routine at creation; scheduled expiry for scholarship is local-calendar four years. |
| hall_fees | fee_id B PK; offer_id bigint? FK; assignment_id bigint? FK; fee_year smallint?; amount_due numeric(12,2)!; due_at ts!; settled_at ts?; receipt_ref t? | Exactly one source: initial offer + no fee_year OR assignment + fee_year 1900–9999. Unique offer_id; unique(assignment_id, fee_year); unique nonnull receipt. Nonnegative finite amount; settlement timestamp and receipt present together. No student_id: derive from source. Initial deadline must equal offer deadline at creation/settlement. Annual fee only for paid-offer assignments. Single settlement MVP, no split payments/refunds. |
| hall_cancellations | cancellation_id B PK; assignment_id bigint! FK; submitted_at ts!; received_by bigint! FK staff; effective_at ts?; replacement_call_on d?; status t! default submitted | submitted, released, rejected, withdrawn. Released requires effective_at and call date; other statuses leave them NULL. At most one submitted/released application per assignment via partial unique index (rejected/withdrawn retained). Release matches assignment.ended_at and is before scheduled expiry if any. |

**Residence invariant:** one effective assignment per student and per place at any instant. An offer alone never confers residence. Scheduled expiry is effective even if jobs are down. No future reservation may overlap an existing assignment; this MVP offers only immediately free, usable places, and checks that no current/future assignment intersects the proposed occupancy. No speculative advance allocations without a reviewed extension of the reservation model. An overdue offer is not available for reuse until the expiry routine resolves payment under lock.

**Cancellation replacement:** on release, reserve the vacancy administratively for its associated replacement process until the confirmed call date; do not let the general allocation path bypass it. Derive pending replacement from the released cancellation's assignment/place and its linked offers, resolving expired offers under the same vacancy. A linked accepted offer fulfills the replacement; if no eligible candidate, return REVIEW_REQUIRED and retain vacancy for authority resolution. One unresolved replacement per place by workflow lock; no unrelated allocation while unresolved. This is a proposed implementation safeguard for the original replacement rule, not a newly confirmed IUT policy. General vacancy rules after scholarship expiry remain separate.

### 3.3 Academic timetable and attendance

| Table | Columns | Keys and rules |
|---|---|---|
| academic_terms | term_id I PK; code t!; start_date d!; end_date d! | Unique code; inclusive local calendar dates, end >= start. |
| courses | course_id I PK; department_id integer! FK; code t!; title t! | Unique institutional course code; confirm code namespace. |
| course_offerings | offering_id B PK; course_id integer! FK; term_id integer! FK; section_code t! | Unique(course_id, term_id, section_code). |
| rooms | room_id I PK; room_label t! | Unique campus-wide label (include building if needed). |
| class_sessions | session_id B PK; offering_id bigint! FK; room_id integer! FK; starts_at ts!; ends_at ts!; cancelled_at ts? | End > start; interval fits term's local calendar dates; unique(session_id, offering_id); active room intervals exclude overlaps. Cancelled sessions retained, not counted. Timetable changes after attendance require review. |
| course_enrollments | offering_id bigint! FK; student_id S! FK; enrolled_at ts!; withdrawn_at ts? | PK(offering_id, student_id); withdrawal > enrolled_at; one interval MVP; no hard deletion. |
| offering_instructors | offering_id bigint! FK; staff_id bigint! FK | PK(offering_id, staff_id); authorize currently assigned, active staff with teacher role. |
| room_events | event_id B PK; source_id bigint! FK devices; source_event_key t!; room_id integer! FK; student_id S! FK; kind t!; observed_at ts!; received_at ts! default clock_timestamp() | Unique(source_id, source_event_key); entry or exit; device location/purpose and consent checked by ingestion. Reject payload conflict on retry. Events are evidence, not attendance. Do not store unidentified people as recognized students. |
| attendance_records | session_id bigint!; student_id S!; offering_id bigint!; status t!; arrival_at ts?; departure_at ts?; method t!; evidence_event_id bigint? FK room_events; recorded_principal name!; reviewed_by bigint? FK staff; review_reason t? | PK(session_id, student_id); FK(session_id, offering_id) to sessions and FK(offering_id, student_id) to enrollments. Status present, late, excused, pending_review, absent. Method face_assisted, manual; reviewed_by/reason paired, nonblank reason. If both known, departure >= arrival. Face-assisted evidence validated against student/room/session and entry/exit rules. Explicit absent requires authorized correction; ordinary absence derived. |

Enrollment effective at scheduled session start iff enrolled_at <= starts_at and (withdrawn_at IS NULL OR starts_at < withdrawn_at). Session is open iff not cancelled and starts_at <= server time < ends_at. An exact 15-minute arrival is present. Preserve first valid arrival under retries; uncertain ordering goes to review instead of silently changing decision. Manual correction may leave timestamps unknown. No minimum stay or percentage formula until approved.

### 3.4 Dining

| Table | Columns | Keys and rules |
|---|---|---|
| serving_points | point_id I PK; code t! | Unique code north/south; not a residence hall. Created before devices. |
| meal_periods | period_id I PK; code t! | Unique code breakfast/lunch/dinner. |
| meal_services | service_id B PK; period_id integer! FK; service_date d!; opens_at ts!; closes_at ts!; cancelled_at ts? | Unique(period_id, service_date); opens < closes; dates checked in Asia/Dhaka; MVP window within service_date (allow close exactly next local midnight); overnight extension requires approval. Both counters use same service. |
| meal_claims | claim_id B PK; service_id bigint! FK; student_id S! FK; point_id integer! FK; claimed_at ts!; recorded_by bigint! FK staff; method t!; source_id bigint? FK devices; request_key t!; cancelled_at ts?; cancelled_by bigint? FK staff; cancel_reason t? | Partial unique(service_id, student_id) WHERE cancelled_at IS NULL. Unique(recorded_by, request_key) for network retries, retain after cancellation. Manual method has NULL source; face_assisted method requires dining device; both have accountable operator. Cancellation fields all null or all present, reason nonblank, time >= claim. New request key required for valid reclaim. |

A retry with the same operator and request key returns the original claim identity/state; a different payload with same key returns conflict. It must not automatically create another serving after cancellation. An uncancelled claim is the official serving record; physical service only after committed successful response. The authorization preview is never a guarantee of serving.

### 3.5 Devices, consent and protected material

| Table | Columns | Keys and rules |
|---|---|---|
| devices | device_id B PK; device_code t!; device_name t!; device_type t!; login_name name!; room_id integer? FK; point_id integer? FK; operator_staff_id bigint? FK staff; is_active bool! default true; created_at ts! default now() | Unique device_code and device principal; classroom_station requires room only and no operator binding; dining_station requires point only, with optional assigned operator until enabled for assisted serving. No credentials or secrets. Device location/identity immutable after evidence exists; deactivate/reprovision rather than rewriting history. |
| consent_records | consent_id B PK; student_id S! FK; purpose t!; notice_version t!; granted_at ts!; withdrawn_at ts? | Purpose attendance/dining; withdrawn >= granted; partial unique(student_id, purpose) WHERE withdrawn_at IS NULL. Grant verified through authorized enrollment, not inferred from recognition. |
| face_templates | template_id B PK; consent_id bigint! FK; encrypted_template bytea?; model_version t!; key_version t!; created_at ts! default now(); revoked_at ts? | Active material nonnull/nonempty, revoked material NULL; revoke >= create; at most one active template per consent/model version via partial unique. Encryption/authentication and key rotation handled by trusted service with keys outside database/Git; no raw frames. |

Devices authenticate via provisioned service principals, independent from ordinary staff logins. Classroom events come through the corresponding classroom principal. Dining has an accountable operator. For the lab, a dining station login maps to its device and a configured active dining operator via operator_staff_id; check both identities and role membership, and audit operator changes. A staff login handles manual claims. Assisted calls use a separately granted station-only helper; do not trust a caller-supplied device ID. Production can replace the fixed shift binding with a trusted gateway. Production binding and retention policy are deployment gates. Withdrawal serializes with template access and ingestion; clears active template ciphertext, revokes templates and records withdrawal atomically. Previously exported/cached material requires separate service-side invalidation; backups have their own retention and restoration purge policy. No promise of immediate physical erasure from WAL/backups.

## 4. Transaction workflows and invariants

### 4.1 Hall

1. Register student and admission facts; scholarship allocation locks the student and usable place, checks no unresolved reservation/replacement or overlap, sets four-year local-calendar scheduled end, audits. If none available, return CAPACITY_UNAVAILABLE; registry without effective scholarship assignment appears in exception report. Do not fabricate occupancy.
2. Candidate selection is serialized using a transaction-level advisory queue lock for the MVP (one global hall queue lock simplifies cross-cohort races). Under student/place locks recheck candidate, funding, merit, eligibility, open offers and assignments. Ties or unknown cohort order go to authority. For replacement, use departing student's admission department as the documented queue basis pending confirmation; call date supplied by authority; link cancellation. Issue offer and initial fee atomically with supplied amount/deadline.
3. Paid offer acceptance: lock and re-read candidate, student, place, offer, fee; use server time captured after locks; accept timely initial settlement, receipt and assignment in one transaction. Deadline is inclusive for payment, expiry only when now > due. Deadline equality convention is proposed and must be confirmed. Existing matching receipt returns prior outcome; conflicting receipt fails. Late/disputed payments need review; no backdated client timestamps.
4. Expire unpaid offers in deadline order; recheck under same locks. Keep candidate available only if authority rules permit re-offer; do not immediately re-offer expired candidate in same vacancy automatically. Mark withdrawn or explicitly requeue through authority; this is proposed queue behavior. The job resolves the reservation and returns the next eligible call for authority processing; actual offer issuance uses authority-supplied payment terms through the authorized routine. No next offer if ties or no candidate. Scholarship expiry does not need a job to affect residence.
5. Generate one annual fee per paid-offer assignment/year, using authority input. Annual settlement never affects residence. Handle fee due status by current time; no `is_overdue` column.
6. Cancellation submission preserves occupancy. Effective release locks student/place/assignment/application; validates active assignment; sets ended_at and released application/call date together; subsequent claims see non-resident. A replacement cannot issue before confirmed call date. General vacancy paths also honor unresolved replacement holds.

### 4.2 Attendance

1. Timetable and enrollment are authoritative; validate session interval within local term dates; no overlapping active room bookings. Session/reschedule/cancellation operations coordinate with attendance locks and do not erase past decisions.
2. Manual check-in: authenticate authorized assigned teacher, lock student, session, enrollment; use database time; check active student, roster and session window; insert first decision. Repeat returns existing status; no overwrite of a correction.
3. Assisted entry: verify device identity/location, active purpose-specific consent under lock, event key and occurrence/receipt tolerance; route valid entry through same attendance core. Exit observations remain evidence; update departure summary only where attribution is unambiguous and approved. Delayed or out-of-order evidence goes to review rather than silent late classification. Ingest valid repeat events idempotently.
4. Adjacent classes in room 301: e.g. 09:30–10:30 and 10:30–11:30. At boundary second opens; a student believed inside may get pending_review only, if team approves carry-forward. Exit at 10:31 alone does not establish two attendances. Keep evidence; teacher resolves.
5. Assigned teacher can insert missed attendance or correct a record, including explicit absent, with reason and reviewer. Do not invent arrival/departure times. Audit status changes and allowed timestamp changes once per row. On reports, missing eligible record in closed noncancelled session = derived absent; open = not yet recorded; cancelled = excluded; pending distinct. Historical reports should not discard former students simply because current registry status changed.

### 4.3 Dining

1. Resolve staff actor and point authorization (MVP operator role permits either point; station identity constrains assisted point). Lock student and relevant service; check current student active, effective hall assignment and open noncancelled service. Use database time after locks. For assisted path, check consent and authenticated station first in shared protocol. Uncertain recognition → manual identification, not automatic denial.
2. Check retry key before creating claim; verify payload. Insert with unique active service/student index as final duplicate guard; audit in same transaction. Return RECORDED or DUPLICATE without double serving. Service cancellations coordinate with claim locks; do not delete claims.
3. Supervisor-only cancellation locks original student/service/claim, records reason/time/actor and audit. Retry original key returns original cancelled claim; a new attempt uses new key and repeats every eligibility check.

### 4.4 Locking and time policy

Use READ COMMITTED by default. Shared protocol: global queue advisory lock where hall vacancy/candidate state is affected; then student rows (sorted by ID for bulk work), device/consent rows if applicable, place, candidate, offer, assignment, fee/application, or session/enrollment/service/claim as appropriate. For hall operations that discover IDs from an offer/application, first read identifiers without locks, then acquire in prescribed order and re-read. For write authorization acquire the active staff row lock before business locks, as specified in Standards. All writers affecting vacancy use queue lock; dining reads residence while holding student lock; hall allocation/release acquires same student lock. Device deactivation takes device lock without later acquiring student; consent withdrawal takes student then consent. Session/service cancellation takes exclusive parent row lock without subsequently acquiring student locks; bulk operations needing both use student-first order. Use `FOR SHARE` for stable service/session reads and `FOR UPDATE` for mutations; a parent update conflicts with check-in. Lock relevant roster rows for attendance and coordinate withdrawal. Role revocation/deactivation should lock/check actor mappings before authorization, with actor lock order defined in Standards. Avoid external network calls inside DB transactions. Capture one authoritative timestamp after relevant locks. Use named constraints for expected errors; unexpected exceptions roll back. Retry whole transaction on 40001/40P01 only (bounded and idempotent). The core locks must be implemented and concurrency-tested, not merely documented.

## 5. Access contracts and reports

Three required read functions: `f_residence_at(student, instant)`, `f_meal_eligibility(student, service, instant)`, `f_attendance_summary(offering, student)`. Staff-facing live eligibility uses database time (use a NULL live-time argument or a dedicated live wrapper); arbitrary historical instants only for authorized reporting. Three required transaction-ending lab wrappers: `p_allocate_hall_place`, `p_record_attendance`, `p_claim_meal`; backend uses atomic helpers inside caller-owned transactions. Supporting routines handle registration, reference data, timetable, enrollment, offers/expiry, settlement, cancellation, consent, device administration and corrections. See migration V016 for contracts. No direct app base-table writes; use scoped views/routines, explicit role grants and authenticated `session_user` for lab.

| Query | Report | Technique |
|---|---|---|
| Q01 | Student directory with residence (private profile separate) | Joins + optional current assignment |
| Q02 | Session roster | Enrollment interval + LEFT JOIN attendance, derived status |
| Q03 | Meal eligibility and existing claim | Effective interval + service + active claim |
| Q04 | Hall availability | Free/reserved/occupied/unusable; include unresolved replacement hold |
| Q05 | Vacancy call list | Department, date, merit order; flag ties/unknown cohorts |
| Q06 | Audit search | Record, actor, period, sanitized changes |
| Q07 | Attendance trend by course/week | Conditional aggregate + LAG |
| Q08 | Counter demand | GROUPING SETS by date/period/point including campus totals |
| Q09 | Cumulative meals | Approved/uncancelled per day, date spine, running SUM |
| Q10 | Monthly dining demand | Zero-activity months, LAG, NULLIF for growth |
| Q11 | Hall occupancy history | Dates joined to effective intervals; monthly comparison |
| Q12 | Annual fee ageing | Unpaid annual amounts/counts by due year and overdue duration |

Q07–Q12 are the six analytical queries. Reports must state as-of time, date range, and whether corrections are reflected in current or as-of history. MVP aggregates use current corrected records, not reconstructed historical audit snapshots; historical occupancy uses effective assignment intervals. Views include directory, private profile, current residents, availability, waiting list, fee status, session roster, meal service summary and attendance summary. Scope by role and offering. Staff access matrix and identity rules are in Standards.

## 6. Test and delivery requirements

Use synthetic data only until live-data approvals and identity/retention requirements are met. Reproducible seed: 2,000 students, several cohorts, 80 offerings, 1,600 sessions, >=100,000 attendance records and >=150,000 eligible claims across 180 days. Generate valid roster membership, residence, service windows and realistic distributions; use owner-only fixture loader and fixed time anchor. Live-window tests use current database time separately. Keep integrity indexes enabled in all benchmark runs; compare optional indexes with identical data and repeated EXPLAIN (ANALYZE, BUFFERS), actual counts and recorded plans.

| Group | Required verification |
|---|---|
| Registry | Text ID digits, matching batch, duplicate rejection, two programs one department, private fields denied. |
| Hall | Both scholarships, four-year expiry, timely paid/unpaid offer, merit tie review, one student across cycles, last-place race, payment/expiry race, cancellation hold and same-department next-month replacement, annual overdue still resident. |
| Attendance | Before/start/15-minute/after cutoff/end boundaries; wrong enrollment; duplicate; explicit absent correction; adjacent sessions; delayed events; denied teacher; no duplicate audit. |
| Dining | Two counters race, different meal, pending offer, expired assignment, late annual fee, cancelled service, same key replay, cancellation/reclaim, residence release race. |
| Consent | Withdrawal vs event/template read, revoked ciphertext null, wrong device/location, manual fallback, same event key conflict. |
| Security/audit | Restricted principals, fake actor/role attempts, private view denied, default function execution denied, audit failure rolls back, 3 bulk corrections = 3 audit events. |
| Operations | Fresh and upgrade migrations, checksum validation, backup restore including separately provisioned roles, retention procedure, no secrets in logs. |

**Lab 4:** revised ERD, one-page outline and slides, include cardinalities, optionality and time rules. **Lab 11:** at least half schema, function/procedure/trigger, 5–7 queries, sample data, partial working workflow. **Lab 14:** all three workflows, at least three functions, three transaction-controlled procedures, three triggers, cursor/bulk exercise, 12 queries, concurrent two-counter evidence; retain SQL output, security denials, EXPLAIN plans, restore evidence and individual contributions.

## 7. Open decisions / blockers before live deployment

| Decision | Safe interim behavior |
|---|---|
| Actual installed PostgreSQL version, extension availability, existing applied history | Inspect and pin; do not overwrite existing migrations or data. |
| ID scheme and code mappings across cohorts, course code namespace, student ID corrections | Confirm institutional codes; test with fictional mappings. |
| Which cancellation event determines next-month call; exact department definition if transfer; no-candidate policy | Authority supplies date and approved queue scope; admission department proposed; keep unresolved hold for review. |
| Ties, cohort ordering, re-offer after missed deadline, scholarship extensions, annual fee year/amount/deadline, inclusive payment cutoff | Authority inputs; no invented ordering, price or policy. |
| Re-enrollment, instructor assignment history, timetable correction after sessions, attendance across consecutive classes, early departure, percentage/absence policy | Single enrollment interval, restricted timetable changes, review ambiguity, counts only. |
| Real hall inventory, room labels, meal windows/overnight services | Use fictional fixtures; supply confirmed data before live use. |
| Device clock tolerance, consent notice, biometric and event retention, encryption key management, authenticated backend identity and station binding | Synthetic lab only until resolved; manual identification always works. |

## 8. Source basis

- `Database_Plan.md`, 30 November 2026, §§1–8 (business rules, lab requirements, original design).
- `migration.md`, original 001–008 tutorial (initial SQL and implementation exercises).
- PostgreSQL reference: https://www.postgresql.org/docs/18/ddl-constraints.html and https://www.postgresql.org/docs/18/sql-createfunction.html .
- The revised architecture, extra constraints, devices, idempotency, proposed cancellation hold and implementation conventions are recommendations, not independently verified IUT policy. No live database, repository history or query plan was inspected or executed in this document revision.
