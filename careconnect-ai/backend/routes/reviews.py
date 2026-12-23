from flask import Blueprint, current_app, jsonify, request

from models import Assessment, ClinicianReview, db

reviews_bp = Blueprint("reviews", __name__)

VALID_PRIORITIES = {"RED", "YELLOW", "GREEN", "GREY"}
VALID_STATUSES = {"Pending Review", "In Review", "Reviewed", "Escalated", "Discharged"}


@reviews_bp.route("/api/reviews", methods=["POST"])
def create_review():
    data = request.get_json(silent=True) or {}
    assessment_id = data.get("assessment_id")
    clinician_notes = (data.get("clinician_notes") or "").strip()
    reviewed_priority = (data.get("reviewed_priority") or "").strip().upper()
    review_status = (data.get("review_status") or "Reviewed").strip()
    clinician_name = (data.get("clinician_name") or "Dr. Demo Clinician").strip()

    if not assessment_id:
        return jsonify({"error": "assessment_id is required"}), 400
    assessment = db.session.get(Assessment, int(assessment_id))
    if not assessment:
        return jsonify({"error": "Assessment not found"}), 404
    if not clinician_notes:
        return jsonify({"error": "Clinician notes are required"}), 400
    if reviewed_priority not in VALID_PRIORITIES:
        return jsonify({"error": f"reviewed_priority must be one of {sorted(VALID_PRIORITIES)}"}), 400
    if review_status not in VALID_STATUSES:
        review_status = "Reviewed"

    review = ClinicianReview(
        assessment_id=assessment.id,
        clinician_name=clinician_name,
        clinician_notes=clinician_notes,
        reviewed_priority=reviewed_priority,
        review_status=review_status,
    )
    # Only an explicit clinician decision may change the assessment priority
    assessment.priority = reviewed_priority
    assessment.review_status = review_status

    db.session.add(review)
    db.session.commit()

    socketio = current_app.extensions.get("socketio")
    if socketio:
        socketio.emit("dashboard_updated", {"reason": "clinician_review", "assessment_id": assessment.id})

    return jsonify(
        {
            "review": review.to_dict(),
            "assessment": assessment.to_dict(include_patient=True, include_reviews=True),
        }
    ), 201


@reviews_bp.route("/api/reviews/<int:assessment_id>", methods=["GET"])
def get_reviews(assessment_id: int):
    assessment = db.session.get(Assessment, assessment_id)
    if not assessment:
        return jsonify({"error": "Assessment not found"}), 404
    reviews = (
        ClinicianReview.query.filter_by(assessment_id=assessment_id)
        .order_by(ClinicianReview.reviewed_at.desc())
        .all()
    )
    return jsonify({"reviews": [r.to_dict() for r in reviews]})
