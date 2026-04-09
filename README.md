# SatyaCheck

AI-powered fake-news detection platform.  
The **backend** is a Flask REST API using Groq (LLaMA 3.3), MongoDB, NLTK, spaCy, and Google Fact Check.  
The **frontend** is a React + Vite SPA that talks to it over REST.

---

## Prerequisites

| Tool | Version |
|------|---------|
| Python | 3.10 + |
| pip | latest |
| Node.js | 18 + |
| npm | 9 + (bundled with Node) |
| MongoDB | Atlas (cloud) or local instance |

> Verify installs: `python --version` · `node -v` · `npm -v`

---

## 1 — Clone the repo

```bash
git clone <your-repo-url>
cd <repo-folder>
```

---

## 2 — Backend Setup

### 2a — Create & activate a virtual environment

```bash
# Create
python -m venv .venv

# Activate — macOS / Linux
source .venv/bin/activate

# Activate — Windows
.venv\Scripts\activate
```

### 2b — Install Python dependencies

```bash
pip install -r requirements.txt
```

Then install the two packages **not** in `requirements.txt`:

```bash
# Groq SDK
pip install groq

# spaCy + English model
pip install spacy
python -m spacy download en_core_web_sm
```

### 2c — Create the `.env` file

Create a `.env` file in the **root of the project** (same level as `app.py`):

```env
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/fakenews?retryWrites=true&w=majority
JWT_SECRET_KEY=some_long_random_secret_string
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx
FACT_CHECK_KEY=AIzaSy_xxxxxxxxxxxxxxxxxxxxxxxx
```

**Where to get each key:**

| Key | Where |
|-----|-------|
| `MONGO_URI` | [MongoDB Atlas](https://cloud.mongodb.com) → Connect → Drivers |
| `JWT_SECRET_KEY` | Any random string — generate one: `python -c "import secrets; print(secrets.token_hex(32))"` |
| `GROQ_API_KEY` | [console.groq.com](https://console.groq.com) → API Keys |
| `FACT_CHECK_KEY` | [Google Cloud Console](https://console.cloud.google.com) → Enable "Fact Check Tools API" → Credentials |

> **`FACT_CHECK_KEY` is optional.** If left blank, the fact-check step is silently skipped and everything else works normally.

### 2d — Run the backend

```bash
python app.py
```

The API will be live at **`http://127.0.0.1:5000`**. Keep this terminal open.

---

## 3 — Frontend Setup

Open a **new terminal** (keep the backend running in the first one).

### 3a — Install Node dependencies

```bash
npm install
```

### 3b — Start the dev server

```bash
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | ❌ | Create account |
| POST | `/api/auth/login` | ❌ | Login, returns JWT |
| POST | `/api/analyze` | ✅ JWT | Analyze text or URL |
| POST | `/api/chat` | ✅ JWT | Ask questions about an article |
| GET | `/api/history` | ✅ JWT | Fetch last 20 analyses |

---

## Project Structure

```
app.py              ← Flask app + all route handlers
config.py           ← Loads .env variables
requirements.txt    ← Python dependencies
.env                ← YOUR secrets (never commit this)

main.jsx            ← React entry point
App.jsx             ← Router + route definitions
api.js              ← Axios calls to the Flask backend
storage.js          ← Token persistence helpers

Home.jsx            ← Landing / analysis input page
Login.jsx           ← Login & register
ScoreCard.jsx       ← Results / credibility score UI
History.jsx         ← Past analyses list
Chatbot.jsx         ← Ask-questions-about-article chat
Navbar.jsx          ← Top navigation bar

global.css          ← Global styles
index.html          ← HTML shell (Vite entry)
vite_config.js      ← Vite configuration
package.json        ← Node dependencies & scripts
```

---

## Available Frontend Scripts

| Command | What it does |
|---------|-------------|
| `npm run dev` | Start local dev server with hot-reload |
| `npm run build` | Build optimised production bundle → `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `ModuleNotFoundError: spacy` | Run `pip install spacy && python -m spacy download en_core_web_sm` |
| MongoDB connection error | Check your `MONGO_URI` and whitelist your IP in Atlas → Network Access → Add IP |
| `groq.AuthenticationError` | Double-check `GROQ_API_KEY` in `.env` |
| NLTK data missing | They auto-download on first run — ensure you have internet on first launch |
| Blank page / API errors in browser | Make sure the Flask backend is running on port 5000 before opening the frontend |
| CORS errors in browser console | Ensure `flask-cors` is installed and the backend is running |
| Port 5000 already in use | Change `port=5000` in `app.py` and update the `BASE` URL in `api.js` to match |
| Port 5173 already in use | Vite auto-picks the next free port — check the terminal output for the correct URL |
| Changes not reflecting | Hard-refresh (`Ctrl+Shift+R` / `Cmd+Shift+R`) or restart `npm run dev` |