-- bismillah

-- initial sutdent management schema


begin;

create schema aether;
revoke create on schema aether from public; 

create table aether.departments (
    dept_id integer generated always as id primary key,
    dept_code varchar(10) not null unique,
    dept_name varchar(100) not null

);

create table aether.programs

create table aether.halls(
    hall_id integer generated always as id primary key,
    hall_name varchar(100) not null unique

);

create table aether.students(

    student_id integer primary key,
    student_name varchar(50) not null,
    dept_id integer not null 
        references departments(dept_id),
    room_number varchar(20),
    hall_id integer 
        references halls(hall_id),
    batch_year integer not null check (batch_year between 1980 and 3069),
    funding_type text not null check (
        funding_type in ('full_scholarship', 'partial_scholarship', 'self-financed')
    ),
);

create table aether.student_private_info(
    student_id integer primary key references aether.students,
    blood_group text,
    father_name text,
    mother_name text
);

commit;
