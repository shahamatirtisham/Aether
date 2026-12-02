CREATE TABLE aether.dining_entitlements (
    student_id TEXT NOT NULL,

    valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
    valid_until TIMESTAMPTZ,

    approved_by BIGINT NOT NULL,

    CONSTRAINT pk_dining_entitlements
        PRIMARY KEY (student_id),

    CONSTRAINT fk_entitlements_student
        FOREIGN KEY (student_id)
        REFERENCES aether.students(student_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_entitlements_staff
        FOREIGN KEY (approved_by)
        REFERENCES aether.staff_users(staff_id)
        ON DELETE RESTRICT,

    CONSTRAINT ck_entitlements_period
        CHECK (
            isfinite(valid_from)
            AND (
                valid_until IS NULL
                OR (
                    isfinite(valid_until)
                    AND valid_until > valid_from
                )
            )
        )
);


CREATE TABLE aether.serving_points (
    point_id INTEGER GENERATED ALWAYS AS IDENTITY,

    code TEXT NOT NULL,

    CONSTRAINT pk_serving_points
        PRIMARY KEY (point_id),

    CONSTRAINT uq_serving_points_code
        UNIQUE (code),

    CONSTRAINT ck_serving_points_code
        CHECK (btrim(code) <> '')
);


INSERT INTO aether.serving_points (code)
VALUES
    ('north'),
    ('south');

CREATE TABLE aether.meal_periods (
    period_id INTEGER GENERATED ALWAYS AS IDENTITY,

    code TEXT NOT NULL,

    CONSTRAINT pk_meal_periods
        PRIMARY KEY (period_id),

    CONSTRAINT uq_meal_periods_code
        UNIQUE (code),

    CONSTRAINT ck_meal_periods_code
        CHECK (btrim(code) <> '')
);


INSERT INTO aether.meal_periods (code)
VALUES
    ('breakfast'),
    ('lunch'),
    ('dinner');

CREATE TABLE aether.meal_services (
    service_id BIGINT GENERATED ALWAYS AS IDENTITY,

    period_id INTEGER NOT NULL,
    service_date DATE NOT NULL,

    opens_at TIMESTAMPTZ NOT NULL,
    closes_at TIMESTAMPTZ NOT NULL,

    cancelled_at TIMESTAMPTZ,

    CONSTRAINT pk_meal_services
        PRIMARY KEY (service_id),

    CONSTRAINT fk_services_period
        FOREIGN KEY (period_id)
        REFERENCES aether.meal_periods(period_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_services_period_date
        UNIQUE (period_id, service_date),

    CONSTRAINT ck_services_window
        CHECK (
            isfinite(service_date)
            AND isfinite(opens_at)
            AND isfinite(closes_at)
            AND closes_at > opens_at
        ),

    CONSTRAINT ck_services_local_date
        CHECK (
            (opens_at AT TIME ZONE 'Asia/Dhaka')::DATE
                = service_date
            AND
            (closes_at AT TIME ZONE 'Asia/Dhaka')
                <= (service_date + 1)::TIMESTAMP
        ),

    CONSTRAINT ck_services_cancelled_at
        CHECK (isfinite(cancelled_at))
);


CREATE TABLE aether.meal_claims (
    claim_id BIGINT GENERATED ALWAYS AS IDENTITY,

    service_id BIGINT NOT NULL,
    student_id TEXT NOT NULL,
    point_id INTEGER NOT NULL,

    claimed_at TIMESTAMPTZ NOT NULL,
    recorded_by BIGINT NOT NULL,

    method TEXT NOT NULL DEFAULT 'manual',

    request_key TEXT NOT NULL,

    cancelled_at TIMESTAMPTZ,
    cancelled_by BIGINT,
    cancel_reason TEXT,

    CONSTRAINT pk_meal_claims
        PRIMARY KEY (claim_id),

    CONSTRAINT fk_claims_service
        FOREIGN KEY (service_id)
        REFERENCES aether.meal_services(service_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_claims_student
        FOREIGN KEY (student_id)
        REFERENCES aether.students(student_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_claims_point
        FOREIGN KEY (point_id)
        REFERENCES aether.serving_points(point_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_claims_recorded_by
        FOREIGN KEY (recorded_by)
        REFERENCES aether.staff_users(staff_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_claims_cancelled_by
        FOREIGN KEY (cancelled_by)
        REFERENCES aether.staff_users(staff_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_claims_request
        UNIQUE (recorded_by, request_key),

    CONSTRAINT ck_claims_method
        CHECK (method = 'manual'),

    CONSTRAINT ck_claims_request_key
        CHECK (btrim(request_key) <> ''),

    CONSTRAINT ck_claims_claimed_at
        CHECK (isfinite(claimed_at)),

    CONSTRAINT ck_claims_cancellation
        CHECK (
            (
                cancelled_at IS NULL
                AND cancelled_by IS NULL
                AND cancel_reason IS NULL
            )
            OR
            (
                cancelled_at IS NOT NULL
                AND cancelled_by IS NOT NULL
                AND cancel_reason IS NOT NULL
            )
        ),

    CONSTRAINT ck_claims_cancel_reason
        CHECK (btrim(cancel_reason) <> ''),

    CONSTRAINT ck_claims_cancelled_at
        CHECK (
            isfinite(cancelled_at)
            AND cancelled_at >= claimed_at
        )
);


CREATE UNIQUE INDEX uq_meal_claims_active_service_student
ON aether.meal_claims (service_id, student_id)
WHERE cancelled_at IS NULL;

REVOKE ALL ON TABLE
    aether.dining_entitlements,
    aether.serving_points,
    aether.meal_periods,
    aether.meal_services,
    aether.meal_claims
FROM PUBLIC;