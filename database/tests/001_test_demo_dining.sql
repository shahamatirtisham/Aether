-- Read-only checks for the 50-student dining demo.
SET TIME ZONE 'Asia/Dhaka';

SELECT count(*) AS demo_students
FROM aether.students
WHERE student_id BETWEEN '990041101' AND '990041150';

SELECT * FROM aether.f_current_meal_service();

-- Eligibility for each student.
SELECT s.student_id, s.full_name,
       aether.f_meal_eligibility(s.student_id, ms.service_id) AS eligibility
FROM aether.students AS s
CROSS JOIN aether.f_current_meal_service() AS ms
WHERE ms.meal_code = 'lunch'
  AND s.student_id BETWEEN '990041101' AND '990041150'
ORDER BY s.student_id;

-- Expected distribution: ELIGIBLE 25, DUPLICATE 10,
-- INELIGIBLE 10, STUDENT_INACTIVE 5.
SELECT aether.f_meal_eligibility(s.student_id, ms.service_id) AS eligibility,
       count(*) AS students
FROM aether.students AS s
CROSS JOIN aether.f_current_meal_service() AS ms
WHERE ms.meal_code = 'lunch'
  AND s.student_id BETWEEN '990041101' AND '990041150'
GROUP BY 1 ORDER BY 1;

-- Expected five claims per counter for today's lunch.
SELECT sp.code AS counter, count(*) AS claims
FROM aether.meal_claims AS mc
JOIN aether.serving_points AS sp ON sp.point_id = mc.point_id
JOIN aether.meal_services AS ms ON ms.service_id = mc.service_id
JOIN aether.meal_periods AS mp ON mp.period_id = ms.period_id
WHERE mp.code = 'lunch' AND ms.service_date = CURRENT_DATE
  AND mc.cancelled_at IS NULL
  AND mc.student_id BETWEEN '990041101' AND '990041150'
GROUP BY sp.code ORDER BY sp.code;

-- Future meal and nonexistent student checks.
SELECT aether.f_meal_eligibility('990041101', ms.service_id) AS future_meal
FROM aether.meal_services AS ms
JOIN aether.meal_periods AS mp ON mp.period_id = ms.period_id
WHERE mp.code = 'dinner' AND ms.service_date = CURRENT_DATE + 1;

SELECT aether.f_meal_eligibility('999999999', 0) AS unknown_student;

/*
SELECT
    student_id,
    full_name,
    funding_type,
    registry_status
FROM aether.students
ORDER BY student_id;

SELECT 'Students' AS table_name, COUNT(*) FROM aether.students
UNION ALL
SELECT 'Staff', COUNT(*) FROM aether.staff_users
UNION ALL
SELECT 'Entitlements', COUNT(*) FROM aether.dining_entitlements
UNION ALL
SELECT 'Meal services', COUNT(*) FROM aether.meal_services
UNION ALL
SELECT 'Meal claims', COUNT(*) FROM aether.meal_claims;

Test all 50 students' eligibility

SELECT
    s.student_id,
    s.full_name,
    aether.f_meal_eligibility(
        s.student_id,
        ms.service_id
    ) AS eligibility
FROM aether.students AS s
CROSS JOIN aether.f_current_meal_service() AS ms
WHERE ms.meal_code = 'lunch'
ORDER BY s.student_id;

*/