create table aether.departments(
    department_id integer GENERATED ALWAYS AS IDENTITY,
    department_code text NOT NULL,
    department_name text NOT NULL,
    card_digit text,

    CONSTRAINT pk_departments PRIMARY KEY (department_id),
    
    CONSTRAINT uq_departments_code UNIQUE (department_code),
    
    CONSTRAINT uq_departments_card_digit UNIQUE (card_digit),

    CONSTRAINT ck_departments_code 
        CHECK (btrim(department_code) <> ''),
        
    CONSTRAINT ck_departments_department_name 
        CHECK (btrim(department_name) <> ''),

    CONSTRAINT ck_departments_card_digit 
        CHECK (card_digit ~ '^[0-9]$')
);

CREATE TABLE aether.programs (
    program_id integer GENERATED ALWAYS AS IDENTITY,
    department_id integer NOT NULL,
    program_code text NOT NULL,
    department_name text NOT NULL,
    card_digit text,

    
    CONSTRAINT pk_programs PRIMARY KEY (program_id),
   
    CONSTRAINT fk_programs_department 
        FOREIGN KEY (department_id)
        REFERENCES aether.departments(department_id) 
        ON DELETE RESTRICT,

    CONSTRAINT uq_programs_department_code UNIQUE (department_id, program_code),
    
    CONSTRAINT uq_programs_department_digit UNIQUE (department_id, card_digit),
    
    CONSTRAINT ck_programs_code 
        CHECK (btrim(program_code) <> ''),
    
    CONSTRAINT ck_programs_department_name 
        CHECK (btrim(department_name) <> ''),

    CONSTRAINT ck_programs_digit 
        CHECK (card_digit ~ '^[0-9]$')
);
