import sys
import logging
import os
from dotenv import load_dotenv

# Force UTF-8 on Windows terminal to prevent UnicodeEncodeError on movie titles
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Must run before any other import that reads env vars
load_dotenv(override=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

_key = os.getenv("TMDB_API_KEY", "")
if _key:
    logger.info("TMDB API Key Loaded: YES  |  Length: %d", len(_key))
else:
    logger.error("TMDB API Key Loaded: NO — add TMDB_API_KEY to .env and restart")

from flask import Flask, send_from_directory

app = Flask(__name__)
app.config.from_object("config.Config")

REACT_DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frontend", "dist")

from routes.api import api_bp
from routes.watchlist import wl_bp
from database.db import init_db

with app.app_context():
    init_db()

app.register_blueprint(api_bp, url_prefix="/api")
app.register_blueprint(wl_bp)

# Keep Jinja fallback routes only if React build does not exist yet
if not os.path.isfile(os.path.join(REACT_DIST, "index.html")):
    from routes.home import home_bp
    app.register_blueprint(home_bp)


# Always serve React SPA from frontend/dist if built
@app.route("/assets/<path:filename>")
def react_assets(filename):
    return send_from_directory(os.path.join(REACT_DIST, "assets"), filename)


@app.route("/sw.js")
def service_worker():
    sw_dir = REACT_DIST if os.path.isfile(os.path.join(REACT_DIST, "sw.js")) else app.static_folder
    return send_from_directory(sw_dir, "sw.js", mimetype="application/javascript")


@app.route("/manifest.json")
def manifest():
    m_dir = REACT_DIST if os.path.isfile(os.path.join(REACT_DIST, "manifest.json")) else app.static_folder
    return send_from_directory(m_dir, "manifest.json", mimetype="application/manifest+json")


if os.path.isfile(os.path.join(REACT_DIST, "index.html")):
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_react(path):
        if path.startswith("api/") or path.startswith("static/"):
            return ("Not Found", 404)
        candidate = os.path.join(REACT_DIST, path)
        if path and os.path.isfile(candidate):
            return send_from_directory(REACT_DIST, path)
        return send_from_directory(REACT_DIST, "index.html")
else:
    @app.route("/offline")
    def offline_page():
        from flask import render_template
        return render_template("offline.html")

if __name__ == "__main__":
    app.run(debug=app.config["DEBUG"])
