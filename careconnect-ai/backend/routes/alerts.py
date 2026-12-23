from flask import Blueprint, current_app, jsonify, request

from models import EmergencyAlert, db, utc_now

alerts_bp = Blueprint("alerts", __name__)


@alerts_bp.route("/api/alerts", methods=["GET"])
def list_alerts():
    status = (request.args.get("status") or "").strip().lower()
    query = EmergencyAlert.query.order_by(EmergencyAlert.created_at.desc())
    if status == "active":
        query = query.filter_by(status="Active")
    elif status == "acknowledged":
        query = query.filter_by(status="Acknowledged")

    alerts = [a.to_dict() for a in query.all()]
    # Sort Active alerts first, then newest
    alerts.sort(key=lambda a: a["created_at"] or "", reverse=True)
    alerts.sort(key=lambda a: 0 if a["status"] == "Active" else 1)
    return jsonify({"alerts": alerts, "total": len(alerts)})


@alerts_bp.route("/api/alerts/<int:alert_id>/acknowledge", methods=["POST"])
def acknowledge_alert(alert_id: int):
    alert = db.session.get(EmergencyAlert, alert_id)
    if not alert:
        return jsonify({"error": "Emergency alert not found"}), 404

    data = request.get_json(silent=True) or {}
    clinician = (data.get("acknowledged_by") or "On-Call Clinician").strip()

    alert.status = "Acknowledged"
    alert.acknowledged_by = clinician
    alert.acknowledged_at = utc_now()
    db.session.commit()

    socketio = current_app.extensions.get("socketio")
    if socketio:
        socketio.emit("alert_acknowledged", {"alert": alert.to_dict()})
        socketio.emit("dashboard_updated", {"reason": "alert_acknowledged", "alert_id": alert.id})

    return jsonify({"alert": alert.to_dict()})
