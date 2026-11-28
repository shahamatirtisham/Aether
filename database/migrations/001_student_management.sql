-- bismillah

-- initial sutdent management schema


begin;

create table departments (
    dept_id integer integer generated always as id,
    dept_code varchar(10) not null unique,
    dept_name varchar(100) not null,

    primary key (dept_id)
);


create table halls(

);

create table students(

    student_name varchar(50),
    student_id integer,


);

create table student_catagories(

    residential_status varchar(30), -- res / non res
);

commit;
