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

## Admin Management Panel Features

- Admin dashboard with resource statistics
- Tournament management
- Team management
- Player management
- Match scheduling and management
- Tournament and team-based filtering
- Form validation and backend error handling
- Playing XI selection with player eligibility validation
- Playing XI locking
- Tournament completion
- Match abandonment with reason validation
- Responsive management interface

## Live Scoring Interface Features

- Scorer dashboard and match selection
- Toss management and match initialization
- Opening batsman and bowler selection
- Ball-by-ball scoring
- Boundary tracking
- Wide, no-ball, bye and leg-bye scoring
- Supported wicket and dismissal recording
- Fielder selection
- Next batsman and bowler selection
- Bowling quota validation
- Strike rotation and over management
- Recent deliveries and over-wise delivery history
- Transactional undo integration
- Idempotent delivery submission
- Pending delivery recovery
- Innings completion and automatic target assignment
- Required run rate tracking
- Automatic backend match result calculation
- Public score synchronization using HTTP polling

## Live Score Update Intervals

- Match Centre: 5 seconds during live matches
- Public dashboard: 10 seconds when live matches exist
- Matches directory: 15 seconds when live matches exist
- Tournament details: 20 seconds when live matches exist

Polling pauses when the browser tab is hidden.
Completed and abandoned individual match scorecards stop
automatic polling.

## Current Scoring Limitations

The initial MVP supports limited-overs cricket using
the existing backend business rules.

- T20, ODI and custom limited-overs formats
- Simplified extras and dismissal combinations
- No multi-innings Test match scoring
- No run-out or free-hit enforcement
- No Super Over or DLS calculation
- No simultaneous multiple-scorer management
- No WebSocket-based real-time streaming

Complete innings and match operations require explicit
confirmation. Completed innings cannot be undone.

Use only one scorer workspace per match during local
development.

## Local Development Workspaces

- Public website: http://localhost:5173/
- Admin panel: http://localhost:5173/admin
- Scorer workspace: http://localhost:5173/scorer

## Authentication and Deployment Limitations

Authentication, JWT, role-based access control and multiple
scorer management are intentionally deferred until after
the functional MVP.

The admin and scorer workspaces are intended for local
development only. These routes are not protected.

Public deployments must enforce read-only backend access
until proper authentication and authorization are implemented.

Hiding frontend management controls does not secure backend APIs.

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
- Admin management panel: Implemented
- Live scorer console: Implemented
- Public score synchronization: Implemented
- Authentication and authorization: Deferred
- Multiple scorer management: Deferred
- End-to-end integration testing: Pending
- Production deployment: Pending