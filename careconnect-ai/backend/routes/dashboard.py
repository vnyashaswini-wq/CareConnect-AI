from collections import Counter, defaultdict
from flask import Blueprint, jsonify

from models import Assessment, ChatSession, EmergencyAlert, Notification, Patient

dashboard_bp = Blueprint("dashboard", __name__)


def _latest_assessments_by_patient():
    patients = Patient.query.all()
    latest = []
    for p in patients:
        if p.assessments:
            latest.append(max(p.assessments, key=lambda a: a.created_at))
    return patients, latest


@dashboard_bp.route("/api/dashboard/stats", methods=["GET"])
def dashboard_stats():
    patients, latest_assessments = _latest_assessments_by_patient()
    priority_counts = Counter(a.priority for a in latest_assessments)
    pending_reviews = sum(
        1 for a in latest_assessments if a.review_status == "Pending Review"
    )
    active_alerts = EmergencyAlert.query.filter_by(status="Active").count()
    total_alerts = EmergencyAlert.query.count()
    unread_notifications = Notification.query.filter_by(is_read=False).count()
    total_sessions = ChatSession.query.count()

    return jsonify(
        {
            "total_patients": len(patients),
            "critical_patients": priority_counts.get("RED", 0),
            "urgent_patients": priority_counts.get("YELLOW", 0),
            "non_urgent_patients": priority_counts.get("GREEN", 0),
            "needs_review_patients": priority_counts.get("GREY", 0),
            "pending_reviews": pending_reviews,
            "active_alerts": active_alerts,
            "total_alerts": total_alerts,
            "unread_notifications": unread_notifications,
            "total_chat_sessions": total_sessions,
        }
    )


@dashboard_bp.route("/api/dashboard/analytics", methods=["GET"])
def dashboard_analytics():
    patients, latest_assessments = _latest_assessments_by_patient()

    # 1. Priority distribution
    p_counts = Counter(a.priority for a in latest_assessments)
    priority_distribution = [
        {"name": "Critical (RED)", "priority": "RED", "value": p_counts.get("RED", 0), "color": "#EF4444"},
        {"name": "Urgent (YELLOW)", "priority": "YELLOW", "value": p_counts.get("YELLOW", 0), "color": "#F59E0B"},
        {"name": "Non-Urgent (GREEN)", "priority": "GREEN", "value": p_counts.get("GREEN", 0), "color": "#10B981"},
        {"name": "Needs Review (GREY)", "priority": "GREY", "value": p_counts.get("GREY", 0), "color": "#64748B"},
    ]

    # 2. Daily patient registrations
    reg_by_day = defaultdict(int)
    for p in patients:
        day_key = p.created_at.strftime("%Y-%m-%d") if p.created_at else "Unknown"
        reg_by_day[day_key] += 1
    daily_registrations = [
        {"date": day, "patients": count}
        for day, count in sorted(reg_by_day.items())
    ]

    # 3. Emergency alert trends by day
    alerts = EmergencyAlert.query.all()
    alerts_by_day = defaultdict(lambda: {"active": 0, "acknowledged": 0, "total": 0})
    for a in alerts:
        day_key = a.created_at.strftime("%Y-%m-%d") if a.created_at else "Unknown"
        alerts_by_day[day_key]["total"] += 1
        if a.status == "Active":
            alerts_by_day[day_key]["active"] += 1
        else:
            alerts_by_day[day_key]["acknowledged"] += 1
    alert_trends = [
        {"date": day, **vals} for day, vals in sorted(alerts_by_day.items())
    ]

    # 4. Review status breakdown
    r_counts = Counter(a.review_status for a in latest_assessments)
    review_status = [
        {"name": status, "value": count} for status, count in r_counts.items()
    ]

    return jsonify(
        {
            "priority_distribution": priority_distribution,
            "daily_registrations": daily_registrations,
            "alert_trends": alert_trends,
            "review_status": review_status,
        }
    )
