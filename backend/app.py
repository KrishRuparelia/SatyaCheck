from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import (JWTManager, create_access_token,
                                jwt_required, get_jwt_identity)
from pymongo import MongoClient
from datetime import datetime, timedelta
from groq import Groq
import bcrypt, nltk, re, json, requests, spacy
from nltk.tokenize import word_tokenize, sent_tokenize
from nltk.tag import pos_tag
from nltk.corpus import stopwords
from textblob import TextBlob
from langdetect import detect
from config import MONGO_URI, JWT_SECRET_KEY, GROQ_API_KEY, FACT_CHECK_KEY

# ── NLTK downloads ────────────────────────────────────────────────────────────
nltk.download('punkt',                      quiet=True)
nltk.download('punkt_tab',                  quiet=True)
nltk.download('averaged_perceptron_tagger', quiet=True)
nltk.download('maxent_ne_chunker',          quiet=True)
nltk.download('words',                      quiet=True)
nltk.download('stopwords',                  quiet=True)
nltk.download('brown',                      quiet=True)

# ── Module-level singletons ───────────────────────────────────────────────────
nlp_model   = spacy.load("en_core_web_sm")
groq_client = Groq(api_key=GROQ_API_KEY)
STOPWORDS   = set(stopwords.words('english'))

# ── Flask + MongoDB init ──────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)
app.config["JWT_SECRET_KEY"]           = JWT_SECRET_KEY
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=30)
JWTManager(app)

client   = MongoClient(MONGO_URI)
db       = client.fakenews
users    = db.users
analyses = db.analyses


# ══════════════════════════════════════════════════════════════════════════════
# WORD LISTS
# ══════════════════════════════════════════════════════════════════════════════

HEDGE_WORDS = [
    "allegedly", "reportedly", "sources say", "claims", "rumoured",
    "unverified", "said to", "believed to", "could be", "possibly",
    "perhaps", "speculation", "according to some", "might be"
]

CLICKBAIT_PATTERNS = [
    r"you won't believe",
    r"shocking(ly)?",
    r"\d+ reasons",
    r"what (they|the media) (don't|won't) tell",
    r"the truth about",
    r"exposed",
    r"wake up",
    r"share before (it'?s?|this is) deleted",
    r"mainstream media won't",
    r"they don't want you to know",
]

EMOTION_WORDS = {
    "fear":            ["danger", "threat", "deadly", "crisis", "panic",
                        "catastrophe", "terrifying", "horrific", "beware"],
    "outrage":         ["disgusting", "corrupt", "shameful", "unacceptable",
                        "infuriating", "scandal", "betrayal", "criminal"],
    "urgency":         ["breaking", "just in", "urgent", "act now", "immediately",
                        "last chance", "before it's too late", "right now"],
    "false certainty": ["100%", "proven", "undeniable", "absolute truth",
                        "fact:", "nobody can deny", "confirmed by all"],
}

SOURCE_MAP = {
    "health":   [{"name": "WHO",        "url": "https://who.int"},
                 {"name": "PIB Health", "url": "https://pib.gov.in"}],
    "finance":  [{"name": "RBI",        "url": "https://rbi.org.in"},
                 {"name": "Mint",       "url": "https://livemint.com"}],
    "politics": [{"name": "PIB",        "url": "https://pib.gov.in"},
                 {"name": "Lok Sabha",  "url": "https://loksabha.nic.in"}],
    "science":  [{"name": "Nature",     "url": "https://nature.com"},
                 {"name": "ISRO",       "url": "https://isro.gov.in"}],
}

# ── TRUSTED NEWS DOMAINS ──────────────────────────────────────────────────────
TRUSTED_DOMAINS = {
    # International
    "bbc.com", "bbc.co.uk", "reuters.com", "apnews.com",
    "theguardian.com", "nytimes.com", "washingtonpost.com",
    "bloomberg.com", "economist.com", "npr.org", "time.com",
    "forbes.com", "wsj.com", "aljazeera.com",
    # India
    "thehindu.com", "hindustantimes.com", "indianexpress.com",
    "ndtv.com", "timesofindia.com", "livemint.com",
    "sandeshpress.com", "divyabhaskar.com", "dnaindia.com",
    "scroll.in", "thewire.in", "firstpost.com",
    "business-standard.com", "deccanherald.com",
    "telegraphindia.com", "outlookindia.com",
}

def is_trusted_domain(url: str) -> bool:
    try:
        from urllib.parse import urlparse
        host = urlparse(url).netloc.lower().lstrip("www.")
        return any(host == d or host.endswith("." + d) for d in TRUSTED_DOMAINS)
    except Exception:
        return False


# ══════════════════════════════════════════════════════════════════════════════
# HELPER FUNCTIONS
# ══════════════════════════════════════════════════════════════════════════════

def suggest_sources(text):
    lower = text.lower()
    for topic, sources in SOURCE_MAP.items():
        if topic in lower:
            return sources
    return [{"name": "PIB Fact Check", "url": "https://factcheck.pib.gov.in"}]


def fact_check(query: str) -> list:
    """Google Fact Check API — returns up to 3 claim verdicts."""
    if not FACT_CHECK_KEY:
        print("no key here")
        return []
    try:
        res = requests.get(
            "https://factchecktools.googleapis.com/v1alpha1/claims:search",
            params={"query": query[:200], "key": FACT_CHECK_KEY},
            timeout=10
        )
        results = []
        for c in res.json().get("claims", [])[:3]:
            review = c.get("claimReview", [{}])[0]
            results.append({
                "claim":   c.get("text", ""),
                "verdict": review.get("textualRating", ""),
                "source":  review.get("publisher", {}).get("name", ""),
                "url":     review.get("url", "")
            })
        print(f"Fact Check ran — query: '{query}' — results: {len(results)}")
        return results
    except Exception as e:
        print(f"Fact Check error: {e}")
        return []


def groq_score(text: str) -> dict | None:
    """
    Primary AI scorer — uses Groq (always available via API key).
    Returns a structured dict or None if it fails.
    """
    prompt = f"""You are an expert misinformation analyst. Analyze the article below and return ONLY a valid JSON object — no explanation, no markdown.

Article:
{text[:3000]}

Return exactly this JSON shape:
{{
  "score": <integer 0 to 100>,
  "verdict": "<credible | suspicious | misleading | satire | opinion>",
  "reasoning": "<one concise sentence explaining the score>",
  "emotionFlags": [<only pick applicable from: "emotional_manipulation", "unverified_claims", "missing_sources", "fear", "propaganda", "satire", "opinion_as_fact", "editorial_standards", "fact_based_reporting", "verified_outlet">],
  "clickbait": <true or false>,
  "hedgeLevel": "<none | low | medium | high>",
  "keywords": [<5 to 8 real topic words from article, NOT nav/UI text>],
  "entities": [
    {{"text": "<name>", "type": "<PERSON|ORG|GPE|LOC|DATE|EVENT>"}}
  ],
  "suggestedSources": [
    {{"name": "<source name>", "url": "<full https url>"}}
  ]
}}

Scoring guide:
- 80-100: Neutral tone, named sources, verifiable facts
- 60-79:  Mostly factual, minor opinion or sensationalism
- 40-59:  Noticeable bias, weak sourcing, emotional framing
- 20-39:  Strong manipulation, unverified claims
- 0-19:   Clear misinformation or fabricated content

For suggestedSources: recommend 2-3 authoritative sources relevant to the article topic. Always include a working https:// URL."""
    try:
        res = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=800,
            timeout=15,
        )
        raw   = res.choices[0].message.content.strip()
        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            return json.loads(match.group())
    except Exception:
        pass
    return None


def ollama_score(text: str) -> dict | None:
    """
    Optional secondary AI scorer — runs only if Ollama is available locally.
    Failure is fully silent — no impact on response if not running.
    """
    prompt = f"""You are an expert misinformation analyst. Analyze the article below and return ONLY a valid JSON object — no explanation, no markdown, no extra text.

Article:
{text[:3000]}

Return exactly this JSON shape:
{{
  "score": <integer 0 to 100, where 100 = fully credible and 0 = clear misinformation>,
  "verdict": "<one of: credible | suspicious | misleading | satire | opinion>",
  "reasoning": "<one concise sentence explaining the score>",
  "flags": [<zero or more of: "unverified_claims", "emotional_manipulation", "missing_sources", "logical_fallacy", "clickbait_headline", "propaganda", "satire", "opinion_as_fact", "no_named_sources", "contradicts_known_facts">],
  "keywords": [<5 to 8 real topic keywords extracted from the article content, NOT from navigation or UI text>],
  "entities": [
    {{"text": "<entity name>", "type": "<PERSON|ORG|GPE|LOC|DATE|EVENT>"}}
  ]
}}

Scoring guide:
- 80-100: Neutral tone, named sources, verifiable facts, no manipulation
- 60-79:  Mostly factual but some opinion or minor sensationalism
- 40-59:  Noticeable bias, weak sourcing, emotional framing
- 20-39:  Strong manipulation, unverified claims, missing sources
- 0-19:   Clear misinformation, propaganda, or fabricated content"""
    try:
        res = requests.post(
            "http://localhost:11434/api/generate",
            json={"model": "llama3.2:3b", "prompt": prompt, "stream": False},
            timeout=8
        )
        raw   = res.json().get("response", "")
        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            return json.loads(match.group())
    except Exception:
        pass    # Ollama not running — silently skip
    return None


def groq_chat(article: str, question: str, analysis: dict) -> str:
    try:
        res = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": f"""You are a fact-checking assistant helping a user understand a news article.

Article: {article[:2000]}

Analysis results:
- Credibility score: {analysis.get('credibilityScore')}/100
- Verdict: {analysis.get('verdict')}
- Emotion flags: {analysis.get('emotionFlags')}
- Reasoning: {analysis.get('reasoning')}

User question: {question}

Answer concisely, neutrally, and in plain language. Do not repeat the question.
"""}],
            timeout=15,
        )
        return res.choices[0].message.content
    except Exception as e:
        return f"AI chat is currently unavailable: {str(e)}"


def groq_summarize(text: str) -> str:
    """
    Summarizes an article using Groq — only called when word count > 100.
    Returns a plain-English summary of 3-5 sentences, or "" on failure.
    """
    prompt = f"""You are a neutral news summarizer. Read the article below and write a concise summary of 3 to 5 sentences in plain English.
Focus only on the key facts: who, what, when, where, and why. Do not add opinions, warnings, or analysis.
Return ONLY the summary text — no headings, no bullet points, no markdown.

Article:
{text[:3000]}"""
    try:
        res = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=300,
            timeout=15,
        )
        return res.choices[0].message.content.strip()
    except Exception:
        return ""


# ══════════════════════════════════════════════════════════════════════════════
# CORE NLP PIPELINE
# ══════════════════════════════════════════════════════════════════════════════

def analyze_text(text: str) -> dict:

    # 1. Language detection
    try:
        lang = detect(text)
    except Exception:
        lang = "en"

    # 2. Translate to English if needed
    working = text
    if lang != "en":
        try:
            working = str(TextBlob(text).translate(to="en"))
        except Exception:
            pass

    lower    = working.lower()
    tokens   = word_tokenize(working)
    pos_tags = pos_tag(tokens)

    # 3. spaCy NER — Signal A: entity richness (0-40)
    doc      = nlp_model(working[:5000])
    entities = [(e.text, e.label_) for e in doc.ents]
    entity_score = min(len(set(e[1] for e in entities)) * 8, 40)

    # 4. Sentiment extremity penalty — Signal B (0-20)
    polarity        = abs(TextBlob(working).sentiment.polarity)
    sentiment_score = max(20 - int(polarity * 20), 0)

    # NLP base score (entity richness + sentiment + fixed base)
    nlp_score = int(entity_score + sentiment_score + 30)
    nlp_score = max(0, min(nlp_score, 100))

    # 5. Sentence analysis — worst (most polar) sentence
    sentences  = sent_tokenize(working)
    worst_sent = max(sentences,
                     key=lambda s: abs(TextBlob(s).sentiment.polarity),
                     default="")

    # 6. Keyword extraction
    top_keywords = list(dict.fromkeys([
        w for w, tag in pos_tags
        if tag in ("NN", "NNS", "NNP", "NNPS")
        and w.lower() not in STOPWORDS
        and len(w) > 3
    ]))[:8]

    # ── AI SCORING LAYER ──────────────────────────────────────────────────────

    verdict   = ""
    reasoning = ""
    ai_score  = None
    ollama_ai_score = None

    # Init flags as empty before Groq call
    flags = []

    # Primary: Groq (60% weight — always runs)
    groq_result = groq_score(working)
    if groq_result:
        ai_score  = groq_result.get("score", nlp_score)
        verdict   = groq_result.get("verdict", "")
        reasoning = groq_result.get("reasoning", "")
        flags     = groq_result.get("emotionFlags", [])
        if groq_result.get("keywords"):
            top_keywords = groq_result["keywords"][:8]
        if groq_result.get("entities"):
            entities = [(e["text"], e["type"]) for e in groq_result["entities"][:10]]
        # Blend: 40% NLP + 60% Groq AI
        credibility = int(nlp_score * 0.4 + ai_score * 0.6)
    else:
        # Groq unavailable — fall back to pure NLP score
        credibility = nlp_score

    # Secondary: Ollama (optional boost — adds 10% if running)
    ollama_result = ollama_score(working)
    if ollama_result:
        ollama_ai_score = ollama_result.get("score", credibility)
        flags = list(set(flags + ollama_result.get("flags", [])))
        # Reblend: 40% NLP + 50% Groq + 10% Ollama
        if groq_result:
            credibility = int(nlp_score * 0.4 + ai_score * 0.5 + ollama_ai_score * 0.1)
        else:
            credibility = int(nlp_score * 0.6 + ollama_ai_score * 0.4)

    # ── FACT CHECK — multi-query strategy ────────────────────────────────────
    fact_results = []
    queries = [
        top_keywords[0] if top_keywords else "",
        " ".join(top_keywords[:2]) if len(top_keywords) >= 2 else "",
        " ".join([e[0] for e in entities[:2]]),
    ]
    seen = set()
    for q in queries:
        if q.strip():
            for item in fact_check(q):
                key = item.get("claim", "")[:60]
                if key not in seen:
                    seen.add(key)
                    fact_results.append(item)
        if len(fact_results) >= 3:
            break

    # Each false verdict = -10 pts, maximum penalty capped at -30
    false_verdicts = sum(
        1 for fc in fact_results
        if any(w in fc.get("verdict", "").lower()
               for w in ["false", "misleading", "incorrect", "fake", "pants on fire"])
    )
    fact_penalty = min(false_verdicts * 10, 30)
    credibility  = max(0, credibility - fact_penalty)

    credibility = max(0, min(credibility, 100))

    # ── SUMMARIZER ────────────────────────────────────────────────────────────
    word_count = len(working.split())
    summary    = groq_summarize(working) if word_count > 100 else ""

    return {
        "credibilityScore": credibility,
        "summary":          summary,
        "emotionFlags":     flags,
        "language":         lang,
        "verdict":          verdict,
        "reasoning":        reasoning,
        "worstSentence":    worst_sent,
        "topKeywords":      top_keywords,
        "namedEntities":    [{"text": e[0], "type": e[1]} for e in entities[:10]],
        "factCheckResults": fact_results,
        "suggestedSources": groq_result.get("suggestedSources", []) if groq_result else [],
        "clickbait":        groq_result.get("clickbait", False) if groq_result else False,
        "hedgeLevel":       groq_result.get("hedgeLevel", "none") if groq_result else "none",
        "breakdown": {
            "entityScore":    entity_score,
            "sentimentScore": sentiment_score,
            "nlpScore":       nlp_score,
            "groqAiScore":    ai_score,
            "ollamaAiScore":  ollama_ai_score,
            "factPenalty":    fact_penalty,
        }
    }


# ══════════════════════════════════════════════════════════════════════════════
# AUTH ROUTES
# ══════════════════════════════════════════════════════════════════════════════

@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.json
    if not data or not data.get("email") or not data.get("password") or not data.get("name"):
        return jsonify({"error": "name, email and password are required"}), 400
    if users.find_one({"email": data["email"]}):
        return jsonify({"error": "Email already exists"}), 400
    hashed = bcrypt.hashpw(data["password"].encode(), bcrypt.gensalt())
    result = users.insert_one({
        "name":     data["name"],
        "email":    data["email"],
        "password": hashed
    })
    return jsonify({"token": create_access_token(identity=str(result.inserted_id))}), 201


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.json
    if not data or not data.get("email") or not data.get("password"):
        return jsonify({"error": "email and password are required"}), 400
    user = users.find_one({"email": data["email"]})
    if not user or not bcrypt.checkpw(data["password"].encode(), user["password"]):
        return jsonify({"error": "Invalid credentials"}), 401
    return jsonify({"token": create_access_token(identity=str(user["_id"]))}), 200


# ══════════════════════════════════════════════════════════════════════════════
# ANALYZE ROUTE
# ══════════════════════════════════════════════════════════════════════════════

@app.route("/api/analyze", methods=["POST"])
@jwt_required()
def analyze():
    user_id   = get_jwt_identity()
    data      = request.json
    text      = data.get("text", "").strip()
    input_url = data.get("url", "").strip()

    if not text and input_url:
        try:
            response = requests.get(
                input_url, timeout=10,
                headers={"User-Agent": "Mozilla/5.0"}
            )
            response.raise_for_status()
            html = response.text
            text = re.sub(r'<script[^>]*>.*?</script>', ' ', html, flags=re.DOTALL)
            text = re.sub(r'<style[^>]*>.*?</style>',   ' ', html, flags=re.DOTALL)
            text = re.sub(r'<[^>]+>', ' ', text)
            text = re.sub(r'\s+', ' ', text).strip()[:3000]
        except requests.exceptions.RequestException as e:
            return jsonify({"error": f"Could not fetch URL: {str(e)}"}), 400

    if not text:
        return jsonify({"error": "No text provided"}), 400

    result = analyze_text(text)

    # ── TRUSTED SOURCE OVERRIDE ───────────────────────────────────────────────
    if input_url and is_trusted_domain(input_url):
        result["credibilityScore"] = 95
        result["verdict"]          = "Verified Source"
        result["reasoning"]        = (
            "This article is from a globally or nationally recognized and "
            "editorially accountable news organization. Content may still "
            "contain opinion or analysis — read critically."
        )
        result["emotionFlags"]     = ["editorial_standards", "fact_based_reporting", "verified_outlet"]
        result["trustedSource"]    = True
    else:
        result["trustedSource"]    = False

    analyses.insert_one({
        "userId":    user_id,
        "inputText": text[:500],
        "inputUrl":  input_url or None,
        "createdAt": datetime.utcnow(),
        **result
    })

    return jsonify(result), 200


# ══════════════════════════════════════════════════════════════════════════════
# CHAT ROUTE
# ══════════════════════════════════════════════════════════════════════════════

@app.route("/api/chat", methods=["POST"])
@jwt_required()
def chat():
    data   = request.json
    answer = groq_chat(
        data.get("article", ""),
        data.get("question", ""),
        data.get("analysis", {})
    )
    return jsonify({"answer": answer}), 200


# ══════════════════════════════════════════════════════════════════════════════
# HISTORY ROUTE
# ══════════════════════════════════════════════════════════════════════════════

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


if __name__ == "__main__":
    app.run(debug=True, port=5000, use_reloader=False)