from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from pymongo import MongoClient
from datetime import datetime
import bcrypt, nltk, re, requests
from langdetect import detect
from textblob import TextBlob
from config import MONGO_URI, JWT_SECRET_KEY

nltk.download('punkt', quiet=True)
nltk.download('averaged_perceptron_tagger', quiet=True)

app = Flask(__name__)
CORS(app)
app.config["JWT_SECRET_KEY"] = JWT_SECRET_KEY
JWTManager(app)

client = MongoClient(MONGO_URI)
db = client.fakenews
users = db.users
analyses = db.analyses


# ──────────────────────────────────────────
# NLP ENGINE
# ──────────────────────────────────────────

EMOTION_WORDS = {
    "fear":    ["danger", "threat", "deadly", "crisis", "panic", "attack"],
    "outrage": ["shocking", "disgusting", "corrupt", "scandal", "exposed"],
    "urgency": ["breaking", "just in", "act now", "urgent", "immediately"]
}

HEDGE_WORDS = ["allegedly", "reportedly", "sources say", "claims", "rumour", "unverified"]


def analyze_text(text):
    # 1. Detect language
    try:
        lang = detect(text)
    except Exception:
        lang = "en"

    # 2. Translate to English if needed
    working_text = text
    if lang != "en":
        try:
            working_text = str(TextBlob(text).translate(to="en"))
        except Exception:
            pass  # if translation fails, proceed with original

    blob = TextBlob(working_text)
    words = working_text.lower().split()
    total = max(len(words), 1)

    # 3. Credibility score (0–100)

    # Signal A: named entity density via noun phrases — max 40 pts
    entity_score = min(len(blob.noun_phrases) / total * 400, 40)

    # Signal B: hedging language penalty — max 30 pts
    hedge_count = sum(1 for w in HEDGE_WORDS if w in working_text.lower())
    hedge_score = max(30 - hedge_count * 10, 0)

    # Signal C: sentiment extremity penalty — max 30 pts
    polarity = abs(blob.sentiment.polarity)  # 0 = neutral, 1 = extreme
    sentiment_score = max(30 - int(polarity * 30), 0)

    credibility = int(entity_score + hedge_score + sentiment_score)

    # 4. Emotion flags
    flags = []
    lower = working_text.lower()
    for category, word_list in EMOTION_WORDS.items():
        if any(w in lower for w in word_list):
            flags.append(category)

    return {
        "credibilityScore": credibility,
        "emotionFlags": flags,
        "language": lang
    }


# ──────────────────────────────────────────
# SOURCE SUGGESTION
# ──────────────────────────────────────────

SOURCE_MAP = {
    "health":   [{"name": "WHO", "url": "https://who.int"}, {"name": "PIB Health", "url": "https://pib.gov.in"}],
    "finance":  [{"name": "RBI", "url": "https://rbi.org.in"}, {"name": "Mint", "url": "https://livemint.com"}],
    "politics": [{"name": "PIB", "url": "https://pib.gov.in"}, {"name": "Lok Sabha", "url": "https://loksabha.nic.in"}],
    "science":  [{"name": "Nature", "url": "https://nature.com"}, {"name": "ISRO", "url": "https://isro.gov.in"}],
}


def suggest_sources(text):
    lower = text.lower()
    for topic, sources in SOURCE_MAP.items():
        if topic in lower:
            return sources
    return [{"name": "PIB Fact Check", "url": "https://factcheck.pib.gov.in"}]


# ──────────────────────────────────────────
# AUTH ROUTES
# ──────────────────────────────────────────

@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.json

    if not data or not data.get("email") or not data.get("password") or not data.get("name"):
        return jsonify({"error": "name, email and password are required"}), 400

    if users.find_one({"email": data["email"]}):
        return jsonify({"error": "Email already exists"}), 400

    hashed = bcrypt.hashpw(data["password"].encode(), bcrypt.gensalt())
    result = users.insert_one({
        "name": data["name"],
        "email": data["email"],
        "password": hashed
    })

    token = create_access_token(identity=str(result.inserted_id))
    return jsonify({"token": token}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.json

    if not data or not data.get("email") or not data.get("password"):
        return jsonify({"error": "email and password are required"}), 400

    user = users.find_one({"email": data["email"]})
    if not user or not bcrypt.checkpw(data["password"].encode(), user["password"]):
        return jsonify({"error": "Invalid credentials"}), 401

    token = create_access_token(identity=str(user["_id"]))
    return jsonify({"token": token}), 200


# ──────────────────────────────────────────
# ANALYZE ROUTE
# ──────────────────────────────────────────

@app.route("/api/analyze", methods=["POST"])
@jwt_required()
def analyze():
    user_id = get_jwt_identity()
    data = request.json
    text = data.get("text", "").strip()
    input_url = data.get("url", "").strip()

    # If URL provided instead of text, fetch and strip HTML
    if not text and input_url:
        try:
            response = requests.get(input_url, timeout=10, headers={"User-Agent": "Mozilla/5.0"})
            response.raise_for_status()
            html = response.text
            text = re.sub(r'<[^>]+>', ' ', html)
            text = re.sub(r'\s+', ' ', text).strip()[:3000]  # cap at 3000 chars
        except requests.exceptions.RequestException as e:
            return jsonify({"error": f"Could not fetch URL: {str(e)}"}), 400

    if not text:
        return jsonify({"error": "No text provided"}), 400

    result = analyze_text(text)
    result["suggestedSources"] = suggest_sources(text)

    # Save to DB (store only a 500-char preview of the input)
    analyses.insert_one({
        "userId": user_id,
        "inputText": text[:500],
        "inputUrl": input_url or None,
        "createdAt": datetime.utcnow(),
        **result
    })

    return jsonify(result), 200


# ──────────────────────────────────────────
# HISTORY ROUTE
# ──────────────────────────────────────────

@app.route("/api/history", methods=["GET"])
@jwt_required()
def history():
    user_id = get_jwt_identity()
    records = list(analyses.find({"userId": user_id}).sort("createdAt", -1).limit(20))
    for r in records:
        r["_id"] = str(r["_id"])
        if r.get("createdAt"):
            r["createdAt"] = r["createdAt"].isoformat()
    return jsonify(records), 200


# ──────────────────────────────────────────
# ENTRY POINT
# ──────────────────────────────────────────

if __name__ == "__main__":
    app.run(debug=True, port=5000)