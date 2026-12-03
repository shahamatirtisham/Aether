use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::PgPool;

use crate::models::{DiningEntitlementRecord, NewDiningEntitlement, UpdateDiningEntitlement};

// ==========================================
// MEAL SERVICE MODEL
// ==========================================

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct CurrentMealService {
    pub service_id: i64,
    pub meal_code: String,
    pub opens_at: String,
    pub closes_at: String,
}

// ==========================================
// 1. REGISTER DINING ENTITLEMENT
// ==========================================

pub async fn enroll_student_for_dining(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
    Json(request): Json<NewDiningEntitlement>,
) -> (StatusCode, Json<Value>) {
    if request.approved_by <= 0 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "Invalid staff ID"})),
        );
    }

    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(e) => {
            eprintln!("{e}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({"error": "Database transaction failed"})),
            );
        }
    };

    let result = sqlx::query(
        "INSERT INTO aether.dining_entitlements
         (student_id, valid_until, approved_by)
         SELECT s.student_id, $2::timestamptz, st.staff_id
         FROM aether.students s
         JOIN aether.staff_users st ON st.staff_id = $3
         WHERE s.student_id = $1
           AND s.registry_status = 'active'
           AND st.is_active = TRUE",
    )
    .bind(&student_id)
    .bind(request.valid_until.as_deref())
    .bind(request.approved_by)
    .execute(&mut *tx)
    .await;

    match result {
        Ok(result) if result.rows_affected() == 1 => {}

        Ok(_) => {
            let _ = tx.rollback().await;
            return (
                StatusCode::NOT_FOUND,
                Json(json!({
                    "error": "Student or active approving staff not found"
                })),
            );
        }

        Err(e) => {
            let code = e
                .as_database_error()
                .and_then(|db| db.code())
                .map(|c| c.to_string());

            let _ = tx.rollback().await;

            if code.as_deref() == Some("23505") {
                return (
                    StatusCode::CONFLICT,
                    Json(json!({
                        "error": "Dining entitlement already exists"
                    })),
                );
            }

            eprintln!("{e}");
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({
                    "error": "Could not create entitlement"
                })),
            );
        }
    }

    let audit = sqlx::query("SELECT aether.f_write_audit($1, $2, $3, $4, $5)")
        .bind("DINING_ENTITLEMENT_CREATED")
        .bind("dining_entitlement")
        .bind(json!({"student_id": student_id}))
        .bind(json!({"valid_until": request.valid_until}))
        .bind("New dining entitlement approved")
        .execute(&mut *tx)
        .await;

    if let Err(e) = audit {
        eprintln!("{e}");
        let _ = tx.rollback().await;
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({"error": "Audit logging failed"})),
        );
    }

    if let Err(e) = tx.commit().await {
        eprintln!("{e}");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({"error": "Transaction commit failed"})),
        );
    }

    (
        StatusCode::CREATED,
        Json(json!({
            "status": "success",
            "message": "Dining enrollment created",
            "student_id": student_id
        })),
    )
}

// ==========================================
// 2. GET DINING ENTITLEMENT
// ==========================================

pub async fn get_dining_entitlement(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
) -> Result<Json<Value>, StatusCode> {
    let record = sqlx::query_as::<_, DiningEntitlementRecord>(
        "SELECT
            student_id,
            valid_from::text AS valid_from,
            valid_until::text AS valid_until,
            approved_by,
            CASE
                WHEN valid_from > statement_timestamp()
                    THEN 'scheduled'
                WHEN valid_until IS NOT NULL
                    AND valid_until <= statement_timestamp()
                    THEN 'expired'
                ELSE 'active'
            END AS status
         FROM aether.dining_entitlements
         WHERE student_id = $1",
    )
    .bind(&student_id)
    .fetch_optional(&pool)
    .await
    .map_err(|e| {
        eprintln!("{e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(json!({
        "status": "success",
        "entitlement": record
    })))
}

// ==========================================
// 3. RENEW DINING ENTITLEMENT
// ==========================================

pub async fn renew_dining_entitlement(
    State(pool): State<PgPool>,
    Path(student_id): Path<String>,
    Json(request): Json<UpdateDiningEntitlement>,
) -> (StatusCode, Json<Value>) {
    if request.reason.trim().is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "Renewal reason is required"})),
        );
    }

    let mut tx = match pool.begin().await {
        Ok(tx) => tx,
        Err(e) => {
            eprintln!("{e}");
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({"error": "Could not start transaction"})),
            );
        }
    };

    let old_value = sqlx::query_scalar::<_, Option<String>>(
        "SELECT valid_until::text
         FROM aether.dining_entitlements
         WHERE student_id = $1
         FOR UPDATE",
    )
    .bind(&student_id)
    .fetch_optional(&mut *tx)
    .await;

    let old_value = match old_value {
        Ok(Some(value)) => value,
        Ok(None) => {
            let _ = tx.rollback().await;
            return (
                StatusCode::NOT_FOUND,
                Json(json!({"error": "Dining entitlement not found"})),
            );
        }
        Err(e) => {
            eprintln!("{e}");
            let _ = tx.rollback().await;
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({"error": "Could not retrieve entitlement"})),
            );
        }
    };

    let update = sqlx::query(
        "UPDATE aether.dining_entitlements
         SET valid_until = $1::timestamptz
         WHERE student_id = $2",
    )
    .bind(request.valid_until.as_deref())
    .bind(&student_id)
    .execute(&mut *tx)
    .await;

    if let Err(e) = update {
        eprintln!("{e}");
        let _ = tx.rollback().await;
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "Could not renew entitlement"})),
        );
    }

    let audit = sqlx::query("SELECT aether.f_write_audit($1, $2, $3, $4, $5)")
        .bind("DINING_ENTITLEMENT_RENEWED")
        .bind("dining_entitlement")
        .bind(json!({"student_id": student_id}))
        .bind(json!({
            "valid_until": {
                "old": old_value,
                "new": request.valid_until
            }
        }))
        .bind(&request.reason)
        .execute(&mut *tx)
        .await;

    if let Err(e) = audit {
        eprintln!("{e}");
        let _ = tx.rollback().await;
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({"error": "Audit logging failed"})),
        );
    }

    if let Err(e) = tx.commit().await {
        eprintln!("{e}");
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({"error": "Could not commit renewal"})),
        );
    }

    (
        StatusCode::OK,
        Json(json!({
            "status": "success",
            "message": "Dining entitlement renewed",
            "student_id": student_id
        })),
    )
}

// ==========================================
// 4. GET CURRENT MEAL SERVICE
// ==========================================

pub async fn get_current_meal_service(
    State(pool): State<PgPool>,
) -> Result<Json<Value>, StatusCode> {
    let services = sqlx::query_as::<_, CurrentMealService>(
        "SELECT
            service_id,
            meal_code,
            opens_at::text AS opens_at,
            closes_at::text AS closes_at
         FROM aether.f_current_meal_service()",
    )
    .fetch_all(&pool)
    .await
    .map_err(|e| {
        eprintln!("{e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })?;

    Ok(Json(json!({
        "status": "success",
        "count": services.len(),
        "current_services": services
    })))
}

// ==========================================
// 5. CHECK STUDENT MEAL ELIGIBILITY
// ==========================================

pub async fn check_meal_eligibility(
    State(pool): State<PgPool>,
    Path((student_id, service_id)): Path<(String, i64)>,
) -> (StatusCode, Json<Value>) {
    if service_id <= 0 {
        return (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "Invalid service ID"})),
        );
    }

    let eligibility =
        match sqlx::query_scalar::<_, String>("SELECT aether.f_meal_eligibility($1, $2)")
            .bind(&student_id)
            .bind(service_id)
            .fetch_one(&pool)
            .await
        {
            Ok(result) => result,

            Err(e) => {
                eprintln!("{e}");
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({"error": "Eligibility check failed"})),
                );
            }
        };

    let status = match eligibility.as_str() {
        "ELIGIBLE" => StatusCode::OK,
        "DUPLICATE" | "WINDOW_CLOSED" => StatusCode::CONFLICT,
        "STUDENT_NOT_FOUND" | "SERVICE_NOT_FOUND" => StatusCode::NOT_FOUND,
        "STUDENT_INACTIVE" | "INELIGIBLE" => StatusCode::FORBIDDEN,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    };

    (
        status,
        Json(json!({
            "student_id": student_id,
            "service_id": service_id,
            "eligibility": eligibility,
            "can_receive_meal": eligibility == "ELIGIBLE"
        })),
    )
}
