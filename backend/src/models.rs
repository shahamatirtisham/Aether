use serde::{Deserialize, Serialize};

// ==========================================
// STUDENT REGISTRATION
// ==========================================

#[derive(Debug, Serialize, Deserialize)]
pub struct NewStudent {
    pub student_id: String,
    pub full_name: String,
    pub program_id: i32,
    pub batch_year: i16,
    pub admission_department_id: i32,
    pub admission_rank: Option<i32>,
    pub funding_type: String,
}

// ==========================================
// UPDATE STUDENT
// ==========================================

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateStudent {
    pub full_name: String,
    pub program_id: i32,
    pub batch_year: i16,
    pub admission_department_id: i32,
    pub admission_rank: Option<i32>,
    pub funding_type: String,
}

// ==========================================
// STUDENT RECORD
// ==========================================

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct StudentRecord {
    pub student_id: String,
    pub full_name: String,
    pub program_id: i32,
    pub batch_year: i16,
    pub admission_department_id: i32,
    pub admission_rank: Option<i32>,
    pub funding_type: String,
    pub registry_status: String,
}

// ==========================================
// UPDATE STUDENT STATUS
// ==========================================

#[derive(Debug, Deserialize)]
pub struct UpdateStudentStatus {
    pub registry_status: String,
}

// ==========================================
// STUDENT SEARCH AND FILTER
// ==========================================

#[derive(Debug, Deserialize)]
pub struct StudentSearch {
    pub q: Option<String>,
    pub program_id: Option<i32>,
    pub batch_year: Option<i16>,
    pub registry_status: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

// ==========================================
// DEPARTMENT RECORD
// ==========================================

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct DepartmentRecord {
    pub department_id: i32,
    pub department_code: String,
    pub department_name: String,
}

// ==========================================
// PROGRAM RECORD
// ==========================================

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct ProgramRecord {
    pub program_id: i32,
    pub department_id: i32,
    pub program_code: String,
    pub program_name: String,
}

// ==========================================
// NEW DINING ENTITLEMENT
// ==========================================

#[derive(Debug, Deserialize)]
pub struct NewDiningEntitlement {
    pub approved_by: i64,
    pub valid_until: Option<String>,
}

// ==========================================
// UPDATE DINING ENTITLEMENT
// ==========================================

#[derive(Debug, Deserialize)]
pub struct UpdateDiningEntitlement {
    pub valid_until: Option<String>,
    pub reason: String,
}

// ==========================================
// DINING ENTITLEMENT RECORD
// ==========================================

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct DiningEntitlementRecord {
    pub student_id: String,
    pub valid_from: String,
    pub valid_until: Option<String>,
    pub approved_by: i64,
    pub status: String,
}

// ==========================================
// NEW MEAL CLAIM
// ==========================================

#[derive(Debug, Deserialize)]
pub struct NewMealClaim {
    pub student_id: String,
    pub service_id: i64,
    pub point_id: i32,
    pub recorded_by: i64,
    pub request_key: String,
}

// ==========================================
// MEAL CLAIM RECORD
// ==========================================

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct MealClaimRecord {
    pub claim_id: i64,
    pub student_id: String,
    pub service_id: i64,
    pub point_id: i32,
    pub recorded_by: i64,
    pub claimed_at: String,
    pub method: String,
    pub request_key: String,
    pub cancelled_at: Option<String>,
}
