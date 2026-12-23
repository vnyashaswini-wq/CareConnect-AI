from flask import Blueprint, jsonify, request

from models import Notification, db

notifications_bp = Blueprint("notifications", __name__)


@notifications_bp.route("/api/notifications", methods=["GET"])
def list_notifications():
    items = Notification.query.order_by(Notification.created_at.desc()).limit(100).all()
    unread = sum(1 for n in items if not n.is_read)
    return jsonify(
        {
            "notifications": [n.to_dict() for n in items],
            "unread_count": unread,
            "total": len(items),
        }
    )


@notifications_bp.route("/api/notifications/mark-read", methods=["POST"])
def mark_notifications_read():
    data = request.get_json(silent=True) or {}
    notif_id = data.get("id")
    if notif_id:
        notif = db.session.get(Notification, int(notif_id))
        if not notif:
            return jsonify({"error": "Notification not found"}), 404
        notif.is_read = True
    else:
        Notification.query.filter_by(is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"status": "ok"})
