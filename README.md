# CineMantra — React + Node.js Edition

CineMantra is a full-stack cinema discovery app built with **React (Vite + React Router)** and **Node.js (Express + built-in `node:sqlite`)** — zero Python/Flask required.

## Tech Stack
- **Frontend**: React 18, Vite 6, React Router 6, Firebase Auth
- **Backend**: Node.js + Express 4 (`server/`)
- **Database**: SQLite via built-in `node:sqlite` (`cinemantra.db`)
- **APIs**: TMDB, YouTube Data API v3, Serper, Google Gemini

## Environment Variables (`.env`)
```env
TMDB_API_KEY=your_tmdb_key
GEMINI_API_KEY=your_gemini_key
YOUTUBE_API_KEY=your_youtube_key
SERPER_API_KEY=your_serper_key
PORT=5000
```

## Scripts
```powershell
# Install dependencies
npm install

# Run frontend + backend together (hot reload)
npm run dev

# Build React app for production
npm run build

# Start single production server (serves dist/ + /api/*)
npm start
```
