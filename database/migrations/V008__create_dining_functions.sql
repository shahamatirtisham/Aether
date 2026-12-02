CREATE FUNCTION aether.f_current_meal_service() RETURNS TABLE (
    service_id BIGINT,
    meal_code TEXT,
    opens_at TIMESTAMPTZ,
    closes_at TIMESTAMPTZ
) LANGUAGE sql STABLE AS $$
SELECT
    ms.service_id,
    mp.code,
    ms.opens_at,
    ms.closes_at
FROM
    aether.meal_services AS ms
    JOIN aether.meal_periods AS mp ON ms.period_id = mp.period_id
WHERE
    ms.opens_at <= statement_timestamp()
    AND ms.closes_at > statement_timestamp()
    AND ms.cancelled_at IS NULL;

$$;

CREATE FUNCTION aether.f_has_claimed_meal(p_student_id TEXT, p_service_id BIGINT) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
SELECT
    EXISTS (
        SELECT
            1
        FROM
            aether.meal_claims AS mc
        WHERE
            mc.student_id = p_student_id
            AND mc.service_id = p_service_id
            AND mc.cancelled_at IS NULL
    );

$$;

SELECT
    aether.f_has_claimed_meal('230041131', 102);

CREATE FUNCTION aether.f_meal_eligibility(p_student_id TEXT, p_service_id BIGINT) RETURNS TEXT LANGUAGE plpgsql STABLE AS $$ DECLARE v_status TEXT;

v_now TIMESTAMPTZ := statement_timestamp();

BEGIN -- 1. Check student existence and status
SELECT
    registry_status INTO v_status
FROM
    aether.students
WHERE
    student_id = p_student_id;

IF NOT FOUND THEN RETURN 'STUDENT_NOT_FOUND';

END IF;

IF v_status <> 'active' THEN RETURN 'STUDENT_INACTIVE';

END IF;

-- 2. Check dining entitlement
IF NOT EXISTS (
    SELECT
        1
    FROM
        aether.dining_entitlements
    WHERE
        student_id = p_student_id
        AND valid_from <= v_now
        AND (
            valid_until IS NULL
            OR valid_until > v_now
        )
) THEN RETURN 'INELIGIBLE';

END IF;

-- 3. Check meal service existence
IF NOT EXISTS (
    SELECT
        1
    FROM
        aether.meal_services
    WHERE
        service_id = p_service_id
) THEN RETURN 'SERVICE_NOT_FOUND';

END IF;

-- 4. Check meal service window
IF NOT EXISTS (
    SELECT
        1
    FROM
        aether.meal_services
    WHERE
        service_id = p_service_id
        AND opens_at <= v_now
        AND closes_at > v_now
        AND cancelled_at IS NULL
) THEN RETURN 'WINDOW_CLOSED';

END IF;

-- 5. Check duplicate meal claim
IF aether.f_has_claimed_meal(p_student_id, p_service_id) THEN RETURN 'DUPLICATE';

END IF;

-- 6. All conditions satisfied
RETURN 'ELIGIBLE';

END;

$$;

REVOKE ALL ON FUNCTION aether.f_current_meal_service()
FROM
    PUBLIC;

REVOKE ALL ON FUNCTION aether.f_has_claimed_meal(TEXT, BIGINT)
FROM
    PUBLIC;

REVOKE ALL ON FUNCTION aether.f_meal_eligibility(TEXT, BIGINT)
FROM
    PUBLIC;