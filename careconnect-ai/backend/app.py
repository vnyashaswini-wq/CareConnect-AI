from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_socketio import SocketIO

from config import Config, FRONTEND_DIST_DIR
from models import db
from routes.alerts import alerts_bp
from routes.assessments import assessments_bp
from routes.chat import chat_bp
from routes.dashboard import dashboard_bp
from routes.health import health_bp
from routes.notifications import notifications_bp
from routes.patients import patients_bp
from routes.reviews import reviews_bp


def create_app(config_class=Config):
    app = Flask(__name__, static_folder=None)
    app.config.from_object(config_class)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", "*")}},
        supports_credentials=False,
    )
    db.init_app(app)

    socketio = SocketIO(
        app,
        cors_allowed_origins="*",
        async_mode="threading",
    )
    app.extensions["socketio"] = socketio

    # Register API blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(patients_bp)
    app.register_blueprint(assessments_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(alerts_bp)
    app.register_blueprint(reviews_bp)
    app.register_blueprint(notifications_bp)

    # Serve the built React frontend (frontend/dist) from the same Flask server
    dist_dir = Path(app.config.get("FRONTEND_DIST_DIR", FRONTEND_DIST_DIR)).resolve()

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path: str):
        if path == "api" or path.startswith("api/") or path.startswith("socket.io"):
            return jsonify({"error": "Endpoint not found"}), 404

        if not dist_dir.exists():
            return (
                jsonify(
                    {
                        "message": "CareConnect AI API is running. Frontend build not found at frontend/dist.",
                        "hint": "Run 'npm run build' inside frontend/ to serve the unified app from this server.",
                        "health": "/api/health",
                    }
                ),
                200,
            )

        requested = (dist_dir / path).resolve()
        if path and requested.is_file() and dist_dir in requested.parents:
            return send_from_directory(dist_dir, path)

        index_file = dist_dir / "index.html"
        if index_file.is_file():
            return send_from_directory(dist_dir, "index.html")
        return jsonify({"error": "Frontend build index.html not found"}), 404

    @app.errorhandler(404)
    def handle_404(_err):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Endpoint not found"}), 404
        index_file = dist_dir / "index.html"
        if index_file.is_file():
            return send_from_directory(dist_dir, "index.html")
        return jsonify({"error": "Endpoint not found"}), 404

    @app.errorhandler(500)
    def handle_500(_err):
        db.session.rollback()
        return jsonify({"error": "Internal server error"}), 500

    with app.app_context():
        db.create_all()
        if not app.config.get("TESTING"):
            from seed import seed_database
            seed_database(force=False)

    return app


app = create_app()
socketio = app.extensions["socketio"]


if __name__ == "__main__":
    socketio.run(
        app,
        host="0.0.0.0",
        port=app.config.get("PORT", 5000),
        debug=app.config.get("DEBUG", True),
        allow_unsafe_werkzeug=True,
    )
