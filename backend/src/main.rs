mod db;
mod dining;
mod meals;
mod models;
mod students;

use axum::{
    Json, Router,
    routing::{get, patch, post},
};

use serde_json::{Value, json};
use tokio::net::TcpListener;

// ==========================================
// HEALTH CHECK
// ==========================================

async fn health() -> Json<Value> {
    Json(json!({
        "status": "success",
        "message": "Aether backend is running!"
    }))
}

// ==========================================
// MAIN APPLICATION
// ==========================================

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let pool = db::connect_db().await?;

    let app = Router::new()
        // ==================================
        // HEALTH
        // ==================================
        .route("/health", get(health))
        // ==================================
        // STUDENT MANAGEMENT
        // ==================================
        .route(
            "/students",
            get(students::get_all_students).post(students::add_student),
        )
        .route(
            "/students/{id}",
            get(students::get_student_by_id).put(students::update_student),
        )
        .route(
            "/students/{id}/status",
            patch(students::update_student_status),
        )
        .route(
            "/students/statistics",
            get(students::get_student_statistics),
        )
        // ==================================
        // DEPARTMENTS AND PROGRAMS
        // ==================================
        .route("/departments", get(students::get_departments))
        .route("/programs", get(students::get_programs))
        .route(
            "/departments/{id}/programs",
            get(students::get_department_programs),
        )
        // ==================================
        // DINING ENTITLEMENTS
        // ==================================
        .route(
            "/students/{id}/dining-entitlement",
            get(dining::get_dining_entitlement)
                .post(dining::enroll_student_for_dining)
                .put(dining::renew_dining_entitlement),
        )
        // ==================================
        // MEAL SERVICES
        // ==================================
        .route("/meals/current", get(dining::get_current_meal_service))
        .route(
            "/students/{id}/meal-eligibility/{service_id}",
            get(dining::check_meal_eligibility),
        )
        // ==================================
        // MEAL CLAIMS
        // ==================================
        .route("/meals/claim", post(meals::claim_meal))
        .route(
            "/students/{id}/meal-history",
            get(meals::get_student_meal_history),
        )
        .route(
            "/students/{id}/meal-claimed/{service_id}",
            get(meals::has_claimed_meal),
        )
        .with_state(pool);

    let listener = TcpListener::bind("127.0.0.1:3000").await?;

    println!("====================================");
    println!("Aether Backend");
    println!("Server: http://127.0.0.1:3000");
    println!("====================================");

    axum::serve(listener, app).await?;

    Ok(())
}
