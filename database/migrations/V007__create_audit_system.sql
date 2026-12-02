CREATE TABLE aether.audit_events (
    event_id BIGINT GENERATED ALWAYS AS IDENTITY,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    actor_principal NAME NOT NULL DEFAULT session_user,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_key JSONB NOT NULL,
    changed_fields JSONB NOT NULL DEFAULT '{}' :: JSONB,
    reason TEXT,
    CONSTRAINT pk_audit_events PRIMARY KEY (event_id),
    CONSTRAINT ck_audit_events_action CHECK (btrim(action) <> ''),
    CONSTRAINT ck_audit_events_target_type CHECK (btrim(target_type) <> ''),
    CONSTRAINT ck_audit_events_target_key CHECK (jsonb_typeof(target_key) = 'object'),
    CONSTRAINT ck_audit_events_changed_fields CHECK (jsonb_typeof(changed_fields) = 'object')
);

CREATE FUNCTION aether.f_write_audit(
    p_action TEXT,
    p_target_type TEXT,
    p_target_key JSONB,
    p_changed_fields JSONB,
    p_reason TEXT
) RETURNS BIGINT LANGUAGE plpgsql SECURITY INVOKER
SET
    search_path = pg_catalog,
    aether,
    pg_temp 

AS $$ 
DECLARE v_event_id BIGINT;

BEGIN
INSERT INTO
    aether.audit_events (
        actor_principal,
        action,
        target_type,
        target_key,
        changed_fields,
        reason
    )
VALUES
    (
        session_user,
        p_action,
        p_target_type,
        p_target_key,
        p_changed_fields,
        p_reason
    ) RETURNING event_id INTO v_event_id;

RETURN v_event_id;

END;

$$;

REVOKE ALL ON TABLE aether.audit_events
FROM
    PUBLIC;

REVOKE ALL ON FUNCTION aether.f_write_audit(TEXT, TEXT, JSONB, JSONB, TEXT)
FROM
    PUBLIC;