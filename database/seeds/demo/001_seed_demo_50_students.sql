-- Aether V001-V008: fictional dining fixtures. DEVELOPMENT ONLY.
-- Run as aether_owner in a disposable/development database.
-- No schema changes; existing records are not overwritten.
BEGIN;
SET LOCAL TIME ZONE 'Asia/Dhaka';

-- 1. Academic reference data (known CSE ID digits).
INSERT INTO aether.departments (department_code, department_name, card_digit)
VALUES ('CSE', 'Computer Science and Engineering', '4')
ON CONFLICT (department_code) DO NOTHING;

INSERT INTO aether.programs (department_id, program_code, department_name, card_digit)
SELECT department_id, 'CSE', 'Computer Science and Engineering', '1'
FROM aether.departments WHERE department_code = 'CSE'
ON CONFLICT (department_id, program_code) DO NOTHING;

-- 2. Build a reusable set of 50 fictional students (batch 2099).
CREATE TEMP TABLE demo_student_fixture ON COMMIT DROP AS
SELECT n,
       '9900411' || lpad(n::text, 2, '0') AS student_id,
       'Demo Student ' || lpad(n::text, 2, '0') AS full_name,
       CASE WHEN n <= 15 THEN 'full_scholarship'
            WHEN n <= 30 THEN 'partial_scholarship'
            ELSE 'self_financed' END AS funding_type,
       CASE WHEN n >= 46 THEN 'inactive' ELSE 'active' END AS registry_status,
       CASE WHEN n <= 25 THEN 'ELIGIBLE'
            WHEN n <= 35 THEN 'INELIGIBLE'
            WHEN n <= 45 THEN 'DUPLICATE'
            ELSE 'STUDENT_INACTIVE' END AS expected_status
FROM generate_series(1, 50) AS g(n);

INSERT INTO aether.students
    (student_id, full_name, program_id, batch_year, admission_department_id,
     admission_rank, funding_type, registry_status)
SELECT f.student_id, f.full_name, p.program_id, 2099, d.department_id,
       f.n, f.funding_type, f.registry_status
FROM demo_student_fixture AS f
CROSS JOIN aether.programs AS p
JOIN aether.departments AS d ON d.department_id = p.department_id
WHERE d.department_code = 'CSE' AND p.program_code = 'CSE'
ON CONFLICT (student_id) DO NOTHING;

INSERT INTO aether.student_private_details
    (student_id, blood_group, father_name, mother_name)
SELECT student_id,
       (ARRAY['A+','A-','B+','B-','AB+','AB-','O+','O-'])[((n-1)%8)+1],
       'Demo Father ' || n, 'Demo Mother ' || n
FROM demo_student_fixture
ON CONFLICT (student_id) DO NOTHING;

-- 3. Staff registry fixtures, not PostgreSQL login accounts.
INSERT INTO aether.staff_users (login_name, display_name)
VALUES ('demo_registrar', 'Demo Registrar'),
       ('demo_hall_authority', 'Demo Hall Officer'),
       ('demo_dining_north', 'Demo North Operator'),
       ('demo_dining_south', 'Demo South Operator'),
       ('demo_dining_supervisor', 'Demo Dining Supervisor')
ON CONFLICT (login_name) DO NOTHING;

INSERT INTO aether.staff_roles (staff_id, role_id)
SELECT s.staff_id, r.role_id
FROM (VALUES ('demo_registrar','registrar'),
             ('demo_hall_authority','hall_authority'),
             ('demo_dining_north','dining_operator'),
             ('demo_dining_south','dining_operator'),
             ('demo_dining_supervisor','dining_supervisor')) AS v(login_name, role_code)
JOIN aether.staff_users AS s ON s.login_name = v.login_name::name
JOIN aether.roles AS r ON r.role_code = v.role_code
ON CONFLICT (staff_id, role_id) DO NOTHING;

-- 4. Dining entitlements. 26-30 intentionally have no entitlement.
-- 31-35 have expired entitlements. 46-50 have valid ones but are inactive.
INSERT INTO aether.dining_entitlements
    (student_id, valid_from, valid_until, approved_by)
SELECT f.student_id,
       CURRENT_DATE::timestamptz - interval '7 days',
       CASE WHEN f.n BETWEEN 31 AND 35
            THEN CURRENT_DATE::timestamptz - interval '1 day'
            ELSE CURRENT_DATE::timestamptz + interval '30 days' END,
       s.staff_id
FROM demo_student_fixture AS f
CROSS JOIN aether.staff_users AS s
WHERE s.login_name = 'demo_hall_authority'
  AND f.n NOT BETWEEN 26 AND 30
ON CONFLICT (student_id) DO NOTHING;

-- 5. Three services: closed breakfast, open lunch, future dinner.
-- Lunch is deliberately open for all of today, in Asia/Dhaka.
INSERT INTO aether.meal_services (period_id, service_date, opens_at, closes_at)
SELECT p.period_id, CURRENT_DATE + v.day_offset,
       (CURRENT_DATE + v.day_offset)::timestamptz + v.open_offset,
       (CURRENT_DATE + v.day_offset)::timestamptz + v.close_offset
FROM (VALUES ('breakfast', -1, interval '7 hours', interval '9 hours'),
             ('lunch', 0, interval '0 hours', interval '24 hours'),
             ('dinner', 1, interval '20 hours', interval '22 hours'))
     AS v(code, day_offset, open_offset, close_offset)
JOIN aether.meal_periods AS p ON p.code = v.code
ON CONFLICT (period_id, service_date) DO NOTHING;

-- 6. Students 36-45 have already claimed today's lunch.
-- Alternate between north and south. Direct fixture insert (not an API).
INSERT INTO aether.meal_claims
    (service_id, student_id, point_id, claimed_at, recorded_by, method, request_key)
SELECT ms.service_id, f.student_id, sp.point_id, statement_timestamp(),
       su.staff_id, 'manual', 'demo50-lunch-' || CURRENT_DATE::text || '-' || f.student_id
FROM demo_student_fixture AS f
CROSS JOIN aether.meal_services AS ms
JOIN aether.meal_periods AS mp ON mp.period_id = ms.period_id
JOIN aether.serving_points AS sp ON sp.code = CASE WHEN f.n % 2 = 0 THEN 'north' ELSE 'south' END
JOIN aether.staff_users AS su ON su.login_name = ('demo_dining_' || sp.code)::name
WHERE f.n BETWEEN 36 AND 45
  AND mp.code = 'lunch' AND ms.service_date = CURRENT_DATE
  AND ms.cancelled_at IS NULL
  AND ms.opens_at <= statement_timestamp() AND ms.closes_at > statement_timestamp()
ON CONFLICT DO NOTHING;

-- 7. Fail and roll back if any fixture does not return its expected status.
DO $seed$
DECLARE
    v_service_id bigint;
    v_passed integer;
BEGIN
    SELECT ms.service_id INTO STRICT v_service_id
    FROM aether.meal_services AS ms
    JOIN aether.meal_periods AS mp ON mp.period_id = ms.period_id
    WHERE mp.code = 'lunch' AND ms.service_date = CURRENT_DATE;

    SELECT count(*) INTO v_passed
    FROM demo_student_fixture AS f
    WHERE aether.f_meal_eligibility(f.student_id, v_service_id) = f.expected_status;

    IF v_passed <> 50 THEN
        RAISE EXCEPTION 'Only % of 50 eligibility fixtures passed; inspect existing demo data/service windows.', v_passed;
    END IF;
    RAISE NOTICE 'All 50 dining eligibility fixtures passed.';
END;
$seed$;
COMMIT;
