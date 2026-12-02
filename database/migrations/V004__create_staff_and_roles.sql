CREATE TABLE aether.staff_users (
    staff_id BIGINT GENERATED ALWAYS AS IDENTITY,

    login_name NAME NOT NULL,
    display_name TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT pk_staff_users
        PRIMARY KEY (staff_id),

    CONSTRAINT uq_staff_users_login_name
        UNIQUE (login_name),

    CONSTRAINT ck_staff_users_display_name
        CHECK (btrim(display_name) <> '')
);

CREATE TABLE aether.roles (
    role_id INTEGER GENERATED ALWAYS AS IDENTITY,

    role_code TEXT NOT NULL,

    CONSTRAINT pk_roles
        PRIMARY KEY (role_id),

    CONSTRAINT uq_roles_role_code
        UNIQUE (role_code),

    CONSTRAINT ck_roles_role_code
        CHECK (btrim(role_code) <> '')
);


--junction table

CREATE TABLE aether.staff_roles (
    staff_id BIGINT NOT NULL,
    role_id INTEGER NOT NULL,

    CONSTRAINT pk_staff_roles
        PRIMARY KEY (staff_id, role_id),

    CONSTRAINT fk_staff_roles_staff
        FOREIGN KEY (staff_id)
        REFERENCES aether.staff_users(staff_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_staff_roles_role
        FOREIGN KEY (role_id)
        REFERENCES aether.roles(role_id)
        ON DELETE RESTRICT
);

INSERT INTO aether.roles (role_code)
VALUES
    ('registrar'),
    ('hall_authority'),
    ('teacher'),
    ('dining_operator'),
    ('dining_supervisor'),
    ('camera_service'),
    ('reporting_reader'),
    ('auditor'),
    ('identity_admin');


-- Restricting public access

REVOKE ALL ON TABLE
    aether.staff_users, aether.roles, aether.staff_roles
FROM PUBLIC;