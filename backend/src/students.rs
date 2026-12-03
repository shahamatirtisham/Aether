use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};

use serde_json::{Value, json};
use sqlx::PgPool;

use crate::models::{
    DepartmentRecord, NewStudent, ProgramRecord, StudentRecord, StudentSearch, UpdateStudent,
    UpdateStudentStatus,
};

type ApiResponse = (StatusCode, Json<Value>);

// ==========================================
// ERROR RESPONSE
// ==========================================

fn error_response(status: StatusCode, message: &str) -> ApiResponse {
    (
        status,
        Json(json!({
            "status": "error",
            "message": message
        })),
    )
}

// ==========================================
// DATABASE ERROR HANDLER
// ==========================================

fn database_error(error: sqlx::Error) -> ApiResponse {
    let code = error
        .as_database_error()
        .and_then(|e| e.code())
        .map(|c| c.to_string());

    match code.as_deref() {
        Some("23505") => error_response(StatusCode::CONFLICT, "Student ID already exists"),

        Some("23503") => error_response(StatusCode::BAD_REQUEST, "Invalid department or program"),

        Some("23514") | Some("23502") => error_response(
            StatusCode::BAD_REQUEST,
            "Student information violates database constraints",
        ),

        _ => {
            eprintln!("Student database error code: {:?}", code);

            error_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                "Database operation failed",
            )
        }
    }
}

// ==========================================
// VALIDATE STUDENT ID
// ==========================================

fn valid_student_id(student_id: &str) -> bool {
    student_id.len() == 9
        && student_id.bytes().all(|b| b.is_ascii_digit())
        && &student_id[2..4] == "00"
}

// ==========================================
// VALIDATE STUDENT STATUS
// ==========================================

fn valid_registry_status(status: &str) -> bool {
    matches!(status, "active" | "inactive" | "graduated")
}

// ==========================================
// VALIDATE STUDENT DETAILS
// ==========================================

fn validate_student_details(
    student_id: &str,
    full_name: &str,
    program_id: i32,
    batch_year: i16,
    admission_department_id: i32,
    admission_rank: Option<i32>,
    funding_type: &str,
) -> Result<(), ApiResponse> {
    if !valid_student_id(student_id) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid student ID format",
        ));
    }

    if full_name.trim().is_empty() {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Student name cannot be empty",
        ));
    }

    if program_id <= 0 || admission_department_id <= 0 {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid program or department ID",
        ));
    }

    if !(1900..=9999).contains(&batch_year) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid batch year",
        ));
    }

    let expected_prefix = format!("{:02}", batch_year % 100);

    if !student_id.starts_with(&expected_prefix) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Student ID does not match batch year",
        ));
    }

    if let Some(rank) = admission_rank {
        if rank <= 0 {
            return Err(error_response(
                StatusCode::BAD_REQUEST,
                "Admission rank must be positive",
            ));
        }
    }

    if !matches!(
        funding_type,
        "full_scholarship" | "partial_scholarship" | "self_financed"
    ) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid funding type",
        ));
    }

    Ok(())
}

// ==========================================
// 1. REGISTER A NEW STUDENT
// ==========================================

pub async fn add_student(
    State(pool): State<PgPool>,
    Json(student): Json<NewStudent>,
) -> Result<ApiResponse, ApiResponse> {
    validate_student_details(
        &student.student_id,
        &student.full_name,
        student.program_id,
        student.batch_year,
        student.admission_department_id,
        student.admission_rank,
        &student.funding_type,
    )?;

    let record = sqlx::query_as::<_, StudentRecord>(
        "INSERT INTO aether.students (
            student_id,
            full_name,
            program_id,
            batch_year,
            admission_department_id,
            admission_rank,
            funding_type
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING
            student_id,
            full_name,
            program_id,
            batch_year,
            admission_department_id,
            admission_rank,
            funding_type,
            registry_status",
    )
    .bind(&student.student_id)
    .bind(student.full_name.trim())
    .bind(student.program_id)
    .bind(student.batch_year)
    .bind(student.admission_department_id)
    .bind(student.admission_rank)
    .bind(&student.funding_type)
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "status": "success",
            "message": "Student registered successfully",
            "student": record
        })),
    ))
}

// ==========================================
// 2. FETCH ALL STUDENTS
// ==========================================

pub async fn get_all_students(
    State(pool): State<PgPool>,
    Query(search): Query<StudentSearch>,
) -> Result<Json<Value>, ApiResponse> {
    let limit = search.limit.unwrap_or(100).clamp(1, 500);

    let offset = search.offset.unwrap_or(0).max(0);

    if let Some(ref status) = search.registry_status {
        if !valid_registry_status(status) {
            return Err(error_response(
                StatusCode::BAD_REQUEST,
                "Invalid registry status",
            ));
        }
    }

    let pattern = search
        .q
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| format!("%{}%", s));

    let students = sqlx::query_as::<_, StudentRecord>(
        "SELECT
            student_id,
            full_name,
            program_id,
            batch_year,
            admission_department_id,
            admission_rank,
            funding_type,
            registry_status
         FROM aether.students
         WHERE (
            $1::text IS NULL
            OR student_id ILIKE $1
            OR full_name ILIKE $1
         )
         AND (
            $2::integer IS NULL
            OR program_id = $2
         )
         AND (
            $3::smallint IS NULL
            OR batch_year = $3
         )
         AND (
            $4::text IS NULL
            OR registry_status = $4
         )
         ORDER BY student_id
         LIMIT $5 OFFSET $6",
    )
    .bind(pattern.as_deref())
    .bind(search.program_id)
    .bind(search.batch_year)
    .bind(search.registry_status.as_deref())
    .bind(limit)
    .bind(offset)
    .fetch_all(&pool)
    .await
    .map_err(database_error)?;

    let total = sqlx::query_scalar::<_, i64>(
        "SELECT COUNT(*)
         FROM aether.students
         WHERE (
            $1::text IS NULL
            OR student_id ILIKE $1
            OR full_name ILIKE $1
         )
         AND (
            $2::integer IS NULL
            OR program_id = $2
         )
         AND (
            $3::smallint IS NULL
            OR batch_year = $3
         )
         AND (
            $4::text IS NULL
            OR registry_status = $4
         )",
    )
    .bind(pattern.as_deref())
    .bind(search.program_id)
    .bind(search.batch_year)
    .bind(search.registry_status.as_deref())
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;

    Ok(Json(json!({
        "status": "success",
        "total": total,
        "count": students.len(),
        "limit": limit,
        "offset": offset,
        "students": students
    })))
}

// ==========================================
// 3. FETCH ONE STUDENT BY ID
// ==========================================

pub async fn get_student_by_id(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
) -> Result<Json<Value>, ApiResponse> {
    if !valid_student_id(&student_id) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid student ID",
        ));
    }

    let student = sqlx::query_as::<_, StudentRecord>(
        "SELECT
            student_id,
            full_name,
            program_id,
            batch_year,
            admission_department_id,
            admission_rank,
            funding_type,
            registry_status
         FROM aether.students
         WHERE student_id = $1",
    )
    .bind(&student_id)
    .fetch_optional(&pool)
    .await
    .map_err(database_error)?
    .ok_or_else(|| error_response(StatusCode::NOT_FOUND, "Student not found"))?;

    Ok(Json(json!({
        "status": "success",
        "student": student
    })))
}

// ==========================================
// 4. UPDATE STUDENT INFORMATION
// ==========================================

pub async fn update_student(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
    Json(student): Json<UpdateStudent>,
) -> Result<Json<Value>, ApiResponse> {
    validate_student_details(
        &student_id,
        &student.full_name,
        student.program_id,
        student.batch_year,
        student.admission_department_id,
        student.admission_rank,
        &student.funding_type,
    )?;

    let updated = sqlx::query_as::<_, StudentRecord>(
        "UPDATE aether.students
         SET
            full_name = $1,
            program_id = $2,
            batch_year = $3,
            admission_department_id = $4,
            admission_rank = $5,
            funding_type = $6
         WHERE student_id = $7
         RETURNING
            student_id,
            full_name,
            program_id,
            batch_year,
            admission_department_id,
            admission_rank,
            funding_type,
            registry_status",
    )
    .bind(student.full_name.trim())
    .bind(student.program_id)
    .bind(student.batch_year)
    .bind(student.admission_department_id)
    .bind(student.admission_rank)
    .bind(&student.funding_type)
    .bind(&student_id)
    .fetch_optional(&pool)
    .await
    .map_err(database_error)?
    .ok_or_else(|| error_response(StatusCode::NOT_FOUND, "Student not found"))?;

    Ok(Json(json!({
        "status": "success",
        "message": "Student updated successfully",
        "student": updated
    })))
}

// ==========================================
// 5. CHANGE STUDENT REGISTRY STATUS
// ==========================================

pub async fn update_student_status(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
    Json(request): Json<UpdateStudentStatus>,
) -> Result<Json<Value>, ApiResponse> {
    if !valid_student_id(&student_id) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid student ID",
        ));
    }

    if !valid_registry_status(&request.registry_status) {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Status must be active, inactive or graduated",
        ));
    }

    let student = sqlx::query_as::<_, StudentRecord>(
        "UPDATE aether.students
         SET registry_status = $1
         WHERE student_id = $2
         RETURNING
            student_id,
            full_name,
            program_id,
            batch_year,
            admission_department_id,
            admission_rank,
            funding_type,
            registry_status",
    )
    .bind(&request.registry_status)
    .bind(&student_id)
    .fetch_optional(&pool)
    .await
    .map_err(database_error)?
    .ok_or_else(|| error_response(StatusCode::NOT_FOUND, "Student not found"))?;

    Ok(Json(json!({
        "status": "success",
        "message": "Student status updated successfully",
        "student": student
    })))
}

// ==========================================
// 6. FETCH ALL DEPARTMENTS
// ==========================================

pub async fn get_departments(State(pool): State<PgPool>) -> Result<Json<Value>, ApiResponse> {
    let departments = sqlx::query_as::<_, DepartmentRecord>(
        "SELECT
                department_id,
                department_code,
                department_name
             FROM aether.departments
             ORDER BY department_code",
    )
    .fetch_all(&pool)
    .await
    .map_err(database_error)?;

    Ok(Json(json!({
        "status": "success",
        "count": departments.len(),
        "departments": departments
    })))
}

// ==========================================
// 7. FETCH ALL PROGRAMS
// ==========================================

pub async fn get_programs(State(pool): State<PgPool>) -> Result<Json<Value>, ApiResponse> {
    let programs = sqlx::query_as::<_, ProgramRecord>(
        "SELECT
                program_id,
                department_id,
                program_code,
                department_name AS program_name
             FROM aether.programs
             ORDER BY department_id, program_code",
    )
    .fetch_all(&pool)
    .await
    .map_err(database_error)?;

    Ok(Json(json!({
        "status": "success",
        "count": programs.len(),
        "programs": programs
    })))
}

// ==========================================
// 8. FETCH PROGRAMS BY DEPARTMENT
// ==========================================

pub async fn get_department_programs(
    State(pool): State<PgPool>,
    Path(department_id): Path<i32>,
) -> Result<Json<Value>, ApiResponse> {
    if department_id <= 0 {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid department ID",
        ));
    }

    let exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (
            SELECT 1
            FROM aether.departments
            WHERE department_id = $1
         )",
    )
    .bind(department_id)
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;

    if !exists {
        return Err(error_response(
            StatusCode::NOT_FOUND,
            "Department not found",
        ));
    }

    let programs = sqlx::query_as::<_, ProgramRecord>(
        "SELECT
                program_id,
                department_id,
                program_code,
                department_name AS program_name
             FROM aether.programs
             WHERE department_id = $1
             ORDER BY program_code",
    )
    .bind(department_id)
    .fetch_all(&pool)
    .await
    .map_err(database_error)?;

    Ok(Json(json!({
        "status": "success",
        "department_id": department_id,
        "count": programs.len(),
        "programs": programs
    })))
}

// ==========================================
// 9. STUDENT STATISTICS
// ==========================================

pub async fn get_student_statistics(
    State(pool): State<PgPool>,
) -> Result<Json<Value>, ApiResponse> {
    let statistics = sqlx::query_as::<_, (i64, i64, i64, i64)>(
        "SELECT
                COUNT(*),
                COUNT(*) FILTER (
                    WHERE registry_status = 'active'
                ),
                COUNT(*) FILTER (
                    WHERE registry_status = 'inactive'
                ),
                COUNT(*) FILTER (
                    WHERE registry_status = 'graduated'
                )
             FROM aether.students",
    )
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;

    Ok(Json(json!({
        "status": "success",
        "total_students": statistics.0,
        "active_students": statistics.1,
        "inactive_students": statistics.2,
        "graduated_students": statistics.3
    })))
}
