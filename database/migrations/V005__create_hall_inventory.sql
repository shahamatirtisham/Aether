CREATE TABLE aether.halls (
    hall_id INTEGER GENERATED ALWAYS AS IDENTITY,

    name TEXT NOT NULL,

    CONSTRAINT pk_halls
        PRIMARY KEY (hall_id),

    CONSTRAINT uq_halls_name
        UNIQUE (name),

    CONSTRAINT ck_halls_name
        CHECK (btrim(name) <> '')
);


CREATE TABLE aether.hall_beds (
    place_id BIGINT GENERATED ALWAYS AS IDENTITY,

    hall_id INTEGER NOT NULL,
    place_label TEXT NOT NULL,
    room_label TEXT NOT NULL,
    is_usable BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT pk_hall_beds
        PRIMARY KEY (place_id),

    CONSTRAINT fk_hall_beds_hall
        FOREIGN KEY (hall_id)
        REFERENCES aether.halls(hall_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_hall_beds_label
        UNIQUE (hall_id, place_label),

    CONSTRAINT ck_hall_beds_place_label
        CHECK (btrim(place_label) <> ''),

    CONSTRAINT ck_hall_beds_room_label
        CHECK (btrim(room_label) <> '')
);



INSERT INTO aether.halls (name)
VALUES
    ('North Hall'),
    ('Utility Building (UB)'),
    ('South Hall');


REVOKE ALL ON TABLE
    aether.halls,
    aether.hall_beds
FROM PUBLIC;