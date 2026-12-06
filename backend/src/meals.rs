use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};

use serde_json::{Value, json};
use sqlx::PgPool;

use crate::models::{MealClaimRecord, NewMealClaim};

type ApiResponse = (StatusCode, Json<Value>);

// ==========================================
// ERROR RESPONSE HELPER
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

fn database_error(error: sqlx::Error) -> ApiResponse {
    eprintln!(
        "Meal database operation failed: {:?}",
        error.as_database_error().and_then(|e| e.code())
    );

    error_response(
        StatusCode::INTERNAL_SERVER_ERROR,
        "Database operation failed",
    )
}

// ==========================================
// 1. CLAIM MEAL
// ==========================================

pub async fn claim_meal(
    State(pool): State<PgPool>,
    Json(request): Json<NewMealClaim>,
) -> Result<ApiResponse, ApiResponse> {
    // Validate student ID
    if request.student_id.len() != 9
        || !request.student_id.bytes().all(|b| b.is_ascii_digit())
        || &request.student_id[2..4] != "00"
    {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid student ID",
        ));
    }

    // Validate request information
    if request.service_id <= 0
        || request.point_id <= 0
        || request.recorded_by <= 0
        || request.request_key.trim().is_empty()
    {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid meal claim information",
        ));
    }

    // Start transaction
    let mut tx = pool.begin().await.map_err(database_error)?;

    // Lock the active dining operator account.
    // This serializes requests from the same operator.
    let operator = sqlx::query_scalar::<_, i64>(
        "SELECT s.staff_id
         FROM aether.staff_users s
         WHERE s.staff_id = $1
           AND s.is_active = TRUE
           AND EXISTS (
               SELECT 1
               FROM aether.staff_roles sr
               JOIN aether.roles r
                 ON r.role_id = sr.role_id
               WHERE sr.staff_id = s.staff_id
                 AND r.role_code = 'dining_operator'
           )
         FOR UPDATE OF s",
    )
    .bind(request.recorded_by)
    .fetch_optional(&mut *tx)
    .await
    .map_err(database_error)?;

    if operator.is_none() {
        return Err(error_response(
            StatusCode::FORBIDDEN,
            "Invalid or inactive dining operator",
        ));
    }

    // Check whether this request was already processed
    let existing = sqlx::query_as::<_, MealClaimRecord>(
        "SELECT
            claim_id,
            student_id,
            service_id,
            point_id,
            recorded_by,
            claimed_at::text AS claimed_at,
            method,
            request_key,
            cancelled_at::text AS cancelled_at
         FROM aether.meal_claims
         WHERE recorded_by = $1
           AND request_key = $2",
    )
    .bind(request.recorded_by)
    .bind(&request.request_key)
    .fetch_optional(&mut *tx)
    .await
    .map_err(database_error)?;

    if let Some(claim) = existing {
        // Prevent reuse of a request key for different data
        if claim.student_id != request.student_id
            || claim.service_id != request.service_id
            || claim.point_id != request.point_id
        {
            return Err(error_response(
                StatusCode::CONFLICT,
                "Request key already used for another claim",
            ));
        }

        let cancelled = claim.cancelled_at.is_some();

        tx.commit().await.map_err(database_error)?;

        return Ok((
            StatusCode::OK,
            Json(json!({
                "status": "already_processed",
                "serve_meal": false,
                "cancelled": cancelled,
                "claim": claim
            })),
        ));
    }

    // Lock student record
    let student_exists = sqlx::query_scalar::<_, String>(
        "SELECT student_id
         FROM aether.students
         WHERE student_id = $1
         FOR UPDATE",
    )
    .bind(&request.student_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(database_error)?;

    if student_exists.is_none() {
        return Err(error_response(StatusCode::NOT_FOUND, "Student not found"));
    }

    // Lock dining entitlement
    sqlx::query_scalar::<_, String>(
        "SELECT student_id
         FROM aether.dining_entitlements
         WHERE student_id = $1
         FOR UPDATE",
    )
    .bind(&request.student_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(database_error)?;

    // Lock meal service against concurrent changes
    sqlx::query_scalar::<_, i64>(
        "SELECT service_id
         FROM aether.meal_services
         WHERE service_id = $1
         FOR SHARE",
    )
    .bind(request.service_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(database_error)?;

    // Verify serving point
    let point = sqlx::query_scalar::<_, i32>(
        "SELECT point_id
         FROM aether.serving_points
         WHERE point_id = $1
         FOR KEY SHARE",
    )
    .bind(request.point_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(database_error)?;

    if point.is_none() {
        return Err(error_response(
            StatusCode::NOT_FOUND,
            "Serving point not found",
        ));
    }

    // Check eligibility using existing PostgreSQL function
    let eligibility = sqlx::query_scalar::<_, String>("SELECT aether.f_meal_eligibility($1, $2)")
        .bind(&request.student_id)
        .bind(request.service_id)
        .fetch_one(&mut *tx)
        .await
        .map_err(database_error)?;

    if eligibility != "ELIGIBLE" {
        let status = match eligibility.as_str() {
            "DUPLICATE" | "WINDOW_CLOSED" => StatusCode::CONFLICT,

            "STUDENT_NOT_FOUND" | "SERVICE_NOT_FOUND" => StatusCode::NOT_FOUND,

            "STUDENT_INACTIVE" | "INELIGIBLE" => StatusCode::FORBIDDEN,

            _ => StatusCode::INTERNAL_SERVER_ERROR,
        };

        return Err((
            status,
            Json(json!({
                "status": "rejected",
                "eligibility": eligibility,
                "serve_meal": false
            })),
        ));
    }

    // Insert meal claim.
    // Recheck eligibility at the insertion statement.
    let result = sqlx::query_as::<_, MealClaimRecord>(
        "INSERT INTO aether.meal_claims (
            student_id,
            service_id,
            point_id,
            recorded_by,
            claimed_at,
            method,
            request_key
         )
         SELECT
            $1, $2, $3, $4,
            statement_timestamp(),
            'manual',
            $5
         WHERE aether.f_meal_eligibility($1, $2)
               = 'ELIGIBLE'
         RETURNING
            claim_id,
            student_id,
            service_id,
            point_id,
            recorded_by,
            claimed_at::text AS claimed_at,
            method,
            request_key,
            cancelled_at::text AS cancelled_at",
    )
    .bind(&request.student_id)
    .bind(request.service_id)
    .bind(request.point_id)
    .bind(request.recorded_by)
    .bind(&request.request_key)
    .fetch_optional(&mut *tx)
    .await;

    let claim = match result {
        Ok(Some(claim)) => claim,

        Ok(None) => {
            return Err(error_response(
                StatusCode::CONFLICT,
                "Meal eligibility changed before claim",
            ));
        }

        Err(error) => {
            let duplicate =
                error.as_database_error().and_then(|e| e.code()).as_deref() == Some("23505");

            if duplicate {
                return Err(error_response(
                    StatusCode::CONFLICT,
                    "Duplicate meal claim or request key",
                ));
            }

            return Err(database_error(error));
        }
    };

    // Record audit event
    sqlx::query(
        "SELECT aether.f_write_audit(
            $1, $2, $3, $4, $5
        )",
    )
    .bind("MEAL_CLAIM_CREATED")
    .bind("meal_claim")
    .bind(json!({
        "claim_id": claim.claim_id
    }))
    .bind(json!({
        "student_id": request.student_id,
        "service_id": request.service_id,
        "point_id": request.point_id,
        "method": "manual"
    }))
    .bind("Meal claim recorded")
    .execute(&mut *tx)
    .await
    .map_err(database_error)?;

    // Commit claim and audit event together
    tx.commit().await.map_err(database_error)?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "status": "success",
            "message": "Meal claimed successfully",
            "serve_meal": true,
            "claim": claim
        })),
    ))
}

// ==========================================
// 2. GET STUDENT MEAL HISTORY
// ==========================================

pub async fn get_student_meal_history(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
) -> Result<Json<Value>, ApiResponse> {
    let exists = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS (
            SELECT 1
            FROM aether.students
            WHERE student_id = $1
         )",
    )
    .bind(&student_id)
    .fetch_one(&pool)
    .await
    .map_err(database_error)?;

    if !exists {
        return Err(error_response(StatusCode::NOT_FOUND, "Student not found"));
    }

    let claims = sqlx::query_as::<_, MealClaimRecord>(
        "SELECT
            claim_id,
            student_id,
            service_id,
            point_id,
            recorded_by,
            claimed_at::text AS claimed_at,
            method,
            request_key,
            cancelled_at::text AS cancelled_at
         FROM aether.meal_claims
         WHERE student_id = $1
         ORDER BY claimed_at DESC, claim_id DESC
         LIMIT 100",
    )
    .bind(&student_id)
    .fetch_all(&pool)
    .await
    .map_err(database_error)?;

    Ok(Json(json!({
        "status": "success",
        "student_id": student_id,
        "count": claims.len(),
        "claims": claims
    })))
}

// ==========================================
// 3. CHECK WHETHER MEAL IS ALREADY CLAIMED
// ==========================================

pub async fn has_claimed_meal(
    State(pool): State<PgPool>,
    Path((student_id, service_id)): Path<(String, i64)>,
) -> Result<Json<Value>, ApiResponse> {
    if service_id <= 0 {
        return Err(error_response(
            StatusCode::BAD_REQUEST,
            "Invalid service ID",
        ));
    }

    let claimed = sqlx::query_scalar::<_, bool>("SELECT aether.f_has_claimed_meal($1, $2)")
        .bind(&student_id)
        .bind(service_id)
        .fetch_one(&pool)
        .await
        .map_err(database_error)?;

    Ok(Json(json!({
        "student_id": student_id,
        "service_id": service_id,
        "already_claimed": claimed
    })))
}
