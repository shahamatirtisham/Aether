CREATE TABLE aether.students(
    student_id text,
    full_name text NOT NULL,
    program_id integer NOT NULL,
    batch_year smallint NOT NULL,
    admission_department_id integer NOT NULL,
    admission_rank integer,
    funding_type text NOT NULL,
    registry_status text NOT NULL DEFAULT 'active',
    created_at timestampz NOT NULL DEFAULT now(),

    CONSTRAINT pk_students PRIMARY KEY (student_id),
    
    CONSTRAINT fk_students_program FOREIGN KEY (program_id)
        REFERENCES aether.programs(program_id) ON DELETE RESTRICT,
    
    CONSTRAINT fk_students_admission_department FOREIGN KEY (admission_department_id)
        REFERENCES aether.departments(department_id) ON DELETE RESTRICT,
    
    CONSTRAINT ck_students_id_format 
        CHECK (student_id ~ '^[0-9]{2}00[0-9]{5}$'),
    
    CONSTRAINT ck_students_name 
        CHECK (btrim(full_name) <> ''),
    
    CONSTRAINT ck_students_batch_year 
        CHECK (batch_year BETWEEN 1900 AND 9999),
    
    CONSTRAINT ck_students_batch_id 
        CHECK (left(student_id, 2) = right(batch_year::text, 2)),
    
    CONSTRAINT ck_students_rank 
        CHECK (admission_rank > 0),
    
    CONSTRAINT ck_students_funding_type 
        CHECK (funding_type IN
        ('full_scholarship', 'partial_scholarship', 'self_financed')),
    
    CONSTRAINT ck_students_registry_status 
        CHECK (registry_status IN
        ('active', 'inactive', 'graduated'))
);

CREATE TABLE aether.student_private_details (
    student_id text,
    blood_group text,
    father_name text,
    mother_name text,

    CONSTRAINT pk_student_private_details PRIMARY KEY (student_id),
    
    CONSTRAINT fk_private_details_student FOREIGN KEY (student_id)
        REFERENCES aether.students(student_id) ON DELETE RESTRICT,
    
    CONSTRAINT ck_private_details_blood_group 
        CHECK (blood_group IN
        ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
    
    CONSTRAINT ck_private_details_father 
        CHECK (btrim(father_name) <> ''),
    
    CONSTRAINT ck_private_details_mother 
        CHECK (btrim(mother_name) <> '')
);