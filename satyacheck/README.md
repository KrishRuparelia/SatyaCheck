# SatyaCheck — Chrome Extension Frontend

Misinformation detector Chrome extension built with React + Vite.

---

## Setup

```bash
npm install
```

### Development (web preview at localhost:5173)

```bash
npm run dev
```

### Build extension

```bash
npm run build
```

This outputs to the `extension/` folder.

---

## Load in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder
5. Click the SatyaCheck icon in the toolbar

---

## Project structure

```
satyacheck/
  public/
    manifest.json       ← Chrome extension manifest
    icon.png            ← Add your 128×128 icon here
  src/
    main.jsx            ← React entry point
    App.jsx             ← Router + Protected route
    storage.js          ← chrome.storage.local wrappers (async)
    api.js              ← All Axios calls to the backend
    styles/
      global.css        ← Design system (colors, fonts, components)
    components/
      Navbar.jsx        ← Top nav (hidden on login page)
      ScoreCard.jsx     ← Reusable credibility result card
    pages/
      Login.jsx         ← Register + Login (combined)
      Home.jsx          ← Analyze text or URL
      History.jsx       ← Last 20 results
  index.html
  vite.config.js        ← builds to extension/ with stable filenames
  package.json
```

---

## Key decisions

### chrome.storage.local vs localStorage

All token reads/writes go through `src/storage.js`, which uses
`chrome.storage.local` when running inside the extension and falls back to
`localStorage` during `npm run dev`. You never need to touch this directly —
`api.js` calls it automatically before each protected request.

### Token expiry

JWT tokens expire after 1 hour (Flask-JWT-Extended default). If a protected
route returns a 401, the user sees an error prompting them to log in again.
The extension does not auto-refresh tokens.

### Backend URL

The backend URL is set in `src/api.js`:

```js
const BASE = 'http://127.0.0.1:5000/api'
```

Change this if your backend is deployed elsewhere.

---

## Adding the icon

Place a **128×128 PNG** named `icon.png` in the `public/` folder before building.
Without it the extension will load but show a blank icon in Chrome.
