# Cricket Management System — Frontend

A React-based frontend for managing and exploring cricket
tournaments, matches, teams, players and performance analytics.

## Technology Stack

- React.js
- Vite
- React Router
- Axios
- Lucide React
- CSS
- ESLint

## Public Website Features

- Cricket dashboard
- Live, upcoming and completed matches
- Match search and tournament filters
- Tournament directory and details
- Match Centre with detailed scorecards
- Batting and bowling scorecards
- Fall of wickets and partnership analytics
- Team profiles
- Searchable player directory
- Player performance statistics
- Tournament points table
- Net Run Rate standings
- Tournament leaderboards

## Frontend Architecture

```text
src/
├── api/
├── components/
├── hooks/
├── layouts/
├── pages/
├── styles/
└── utils/
```

## Getting Started

Install dependencies:

```bash
npm ci
```

Create the environment file:

```bash
cp .env.example .env
```

Start the backend server on port 8000.

Start the frontend:

```bash
npm run dev
```

Frontend URL:

http://localhost:5173

## Environment Variables

```env
VITE_API_BASE_URL=/api
```

The Vite development proxy forwards API requests to:

http://localhost:8000

## Code Quality

```bash
npm run lint
```

## Production Build

```bash
npm run build
```

Build output is generated inside the `dist` directory.

Preview the production build:

```bash
npm run preview
```

Production hosting must provide SPA route fallback and
appropriate backend API routing.

## Development Status

- Public website: Implemented
- Admin management panel: Pending
- Live scorer console: Pending
- Production deployment: Pending