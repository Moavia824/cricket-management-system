# Cricket Management System

A full-stack cricket tournament management, live scoring,
and performance analytics platform built using the MERN stack.

The application provides three dedicated workspaces:

- Public Website
- Admin Management Panel
- Live Scoring Interface

## Project Status

The functional MVP is complete and has been validated
through manual acceptance testing and 188 passing
automated tests, including 37 backend tests and
151 Playwright end-to-end tests.

Authentication, authorization, multiple-scorer management,
advanced cricket rules, and production deployment are
deferred to future phases.

The application is intended for local development
and demonstration.

## Features

### Public Website

- Live, upcoming, and completed cricket matches
- Automatic score synchronization using HTTP polling
- Tournament directory and detailed tournament overview
- Match Centre with batting and bowling scorecards
- Partnership and fall-of-wickets analytics
- Team profiles and player directory
- Individual player performance statistics
- Tournament leaderboards
- Points table and Net Run Rate calculation
- Responsive user interface

### Admin Management Panel

- Administrative dashboard with resource statistics
- Tournament management
- Team and player management
- Match scheduling and management
- Playing XI selection and locking
- Player eligibility validation
- Tournament completion
- Match abandonment
- Form validation and backend error handling

### Live Scoring Interface

- Match selection and initialization
- Toss management
- Opening batsman and bowler selection
- Ball-by-ball scoring
- Boundary tracking
- Extras and supported dismissal recording
- Automatic strike rotation
- Next batsman and bowler selection
- Bowling quota validation
- Over-wise delivery history
- Transactional undo functionality
- Duplicate delivery prevention
- Pending delivery recovery
- Innings completion and target assignment
- Run chase tracking
- Automatic match result calculation

### Backend and Data Integrity

- RESTful API architecture
- MVC-based project structure
- MongoDB ObjectId relationships
- Soft deletion and relational integrity checks
- Centralized error handling
- Input and business-rule validation
- Transactional scoring operations
- Compound database indexes
- Database query optimization
- Cricket analytics and result calculation

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, React Router |
| UI | CSS, Lucide React |
| API Communication | Axios, REST APIs |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Configuration | dotenv |
| Testing | Node.js Test Runner, Playwright, Postman |
| Code Quality | ESLint |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[Public Website]
    B[Admin Management Panel]
    C[Live Scoring Interface]

    A --> D[React Frontend]
    B --> D
    C --> D

    D --> E[Axios API Client]
    E --> F[Express REST API]
    F --> G[Controllers and Middleware]
    G --> H[Business Logic and Services]
    H --> I[Mongoose Models]
    I --> J[(MongoDB Atlas)]
```

The frontend consumes REST APIs exposed by the backend.

The backend remains responsible for scoring calculations,
business-rule enforcement, data validation, match lifecycle
management, and analytics.

## Project Structure

```text
Cricket-Management-System/
├── cricket-backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   ├── tests/
│   ├── test-utils/
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── cricket-frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── styles/
│   │   └── utils/
│   ├── tests/
│   │   └── e2e/
│   │       ├── helpers/
│   │       ├── global-setup.js
│   │       └── *.spec.js
│   ├── playwright.config.js
│   ├── vite.config.js
│   ├── package.json
│   └── .env.example
│
└── README.md
```

## Database Architecture

The application uses six primary MongoDB collections:

- Tournament
- Team
- Player
- Match
- Innings
- BallEvent

Relationships are maintained using MongoDB ObjectId references.

Ball events preserve delivery-level scoring history, while
innings documents maintain current scoring state.

Analytics are derived from match, innings, and delivery records.

Database transactions are used for critical scoring and
lifecycle operations.

## Getting Started

### Prerequisites

- Compatible Node.js and npm versions
- MongoDB Atlas account or compatible MongoDB replica set
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Moavia824/cricket-management-system.git
cd cricket-management-system
```

### 2. Configure the backend

```bash
cd cricket-backend
npm ci
cp .env.example .env
```

Configure the following environment variables:

```env
PORT=8000
MONGODB_URI=your_mongodb_connection_string
```

A MongoDB replica set or compatible Atlas cluster is required
for transactional operations.

Start the backend:

```bash
npm start
```

Backend URL:

```text
http://localhost:8000
```

### 3. Configure the frontend

Open a separate terminal from the project root.

```bash
cd cricket-frontend
npm ci
cp .env.example .env
```

Configure the frontend environment variable:

```env
VITE_API_BASE_URL=/api
```

Start the frontend:

```bash
npm run dev
```

The Vite development proxy forwards API requests to
the backend running on port 8000.

## Application Workspaces

| Workspace | Local URL |
|---|---|
| Public Website | http://localhost:5173/ |
| Admin Panel | http://localhost:5173/admin |
| Scorer Workspace | http://localhost:5173/scorer |

## API Reference

### Resource Management

| Resource | Endpoint |
|---|---|
| Tournaments | /api/tournaments |
| Teams | /api/teams |
| Players | /api/players |
| Matches | /api/matches |

Supported CRUD methods:

- GET / — List records
- POST / — Create a record
- GET /:id — Retrieve a record
- PUT /:id — Update a record
- DELETE /:id — Soft-delete a record, subject to business rules

### Match Lifecycle

| Method | Endpoint |
|---|---|
| POST | /api/matches/:id/start |
| PUT | /api/matches/:id/lineup |
| POST | /api/matches/:id/abandon |
| GET | /api/matches/:id/scorecard |
| POST | /api/tournaments/:id/complete |

### Innings and Scoring

| Method | Endpoint |
|---|---|
| GET | /api/innings/match/:id |
| GET | /api/innings/:id |
| POST | /api/innings/:id/setup |
| POST | /api/innings/:id/bowler |
| POST | /api/innings/:id/batsman |
| POST | /api/innings/:id/deliveries |
| GET | /api/innings/:id/deliveries |
| POST | /api/innings/:id/undo |
| POST | /api/innings/:id/complete |

### Analytics and Dashboard

| Method | Endpoint |
|---|---|
| GET | /api/dashboard |
| GET | /api/players/:id/batting-stats |
| GET | /api/players/:id/bowling-stats |
| GET | /api/tournaments/:id/leaderboards |
| GET | /api/tournaments/:id/points-table |

## Match Scoring Workflow

1. Create a tournament.
2. Register teams and players.
3. Schedule a match.
4. Configure and lock the Playing XI.
5. Start the match with toss details.
6. Initialize the opening batsmen and bowler.
7. Record deliveries, extras, and wickets.
8. Select subsequent batsmen and bowlers.
9. Complete the first innings.
10. Initialize and score the second innings.
11. Complete the innings and calculate the match result.
12. View public scorecards and tournament analytics.
13. Complete the tournament after all matches are resolved.

## Testing and Quality Assurance

The functional MVP has been validated through backend
automated tests, browser-based end-to-end tests, manual
acceptance testing, linting, and production build verification.

### Automated Test Results

| Test Suite | Tests | Result |
|---|---:|---|
| Backend automated tests | 37 | Passed |
| Playwright end-to-end tests | 151 | Passed |
| Total automated tests | 188 | Passed |

The complete Playwright regression suite was executed
using Chromium with one worker.

### Backend Automated Testing

```bash
cd cricket-backend
npm test
```

Backend test coverage includes:

- Match result calculation
- Batting and bowling scorecard calculations
- Partnerships and fall-of-wickets analytics
- Tournament points table and Net Run Rate
- E2E database configuration and safety validation

### Frontend Verification

```bash
cd cricket-frontend
npm run lint
npm run build
```

### Automated End-to-End Testing

The Playwright test suite covers:

- Application smoke tests
- Test environment verification
- Public website navigation and filtering
- Tournament, team, and player profiles
- Admin management and CRUD operations
- Playing XI selection and lifecycle validation
- Match initialization and toss management
- Ball-by-ball scoring
- Extras and wicket handling
- Strike rotation and player selection
- Transactional undo and delivery history
- Innings completion and match results
- Pending delivery recovery
- Public live score synchronization
- Complete tournament lifecycle and analytics integration

The E2E environment uses a dedicated MongoDB test database,
separate frontend and backend ports, reusable test data
fixtures, and automated database cleanup.

Detailed setup instructions are available in the
[Frontend Documentation](cricket-frontend/README.md).

### MVP Acceptance Testing

| Test Category | Result |
|---|---|
| Backend automated unit tests | Passed |
| Frontend ESLint | Passed |
| Frontend production build | Passed |
| Admin management operations | Passed |
| Match initialization | Passed |
| Ball-by-ball scoring | Passed |
| Extras and wicket handling | Passed |
| Undo and state recovery | Passed |
| Innings and match completion | Passed |
| Public live score synchronization | Passed |
| Scorecards and player analytics | Passed |
| Points table and Net Run Rate | Passed |
| Match abandonment | Passed |
| Tournament completion | Passed |
| Responsive layout | Passed |
| Data persistence | Passed |

End-to-end acceptance testing was performed manually
in the local development environment.

### End-to-End Test Scenario

A dedicated two-over custom tournament was used to validate
the complete match and tournament lifecycle.

| Parameter | Verified Result |
|---|---|
| First innings | 24/1 in 2.0 overs |
| Target | 25 runs |
| Second innings | 26/0 in 0.5 overs |
| Result | Delhi Titans won by 10 wickets |
| Winning team NRR | +19.200 |
| Losing team NRR | -19.200 |

A second scheduled match was abandoned to verify no-result
points allocation and tournament completion rules.

## Current Limitations

- Limited-overs cricket: T20, ODI, and Custom formats.
- Full international cricket rule coverage is not implemented.
- No multi-innings Test cricket, DLS, or Super Over.
- Simplified extras and dismissal combinations.
- No free-hit enforcement or run-out scoring.
- No simultaneous multiple-scorer management.
- No WebSocket-based score streaming.
- Authentication and authorization are not implemented.
- Comprehensive concurrency and load testing are pending.
- Production deployment is pending.

## Security and Deployment

The functional MVP is intended for local development
and demonstration.

Authentication, JWT, role-based authorization, and
multiple-scorer management are intentionally deferred.

The admin and scorer workspaces and their backend
management APIs are currently unprotected.

Do not expose the unrestricted backend or management
workspaces to the public internet.

Any public deployment must enforce read-only access
through the backend or trusted infrastructure until
proper authentication and authorization are implemented.

Hiding frontend routes or management controls does
not secure backend APIs.

Database credentials must remain outside version control.
Development and E2E testing must use separate databases
and appropriately restricted database users.

The current MVP has not undergone a comprehensive
production security, concurrency, or load-testing audit.

## Development Roadmap

- [x] Core backend architecture
- [x] Tournament, team, player, and match management
- [x] Ball-by-ball scoring engine
- [x] Match result engine
- [x] Scorecards and partnership analytics
- [x] Player statistics and tournament leaderboards
- [x] Points table and Net Run Rate
- [x] Public dashboard API
- [x] Database query optimization
- [x] Data integrity and lifecycle management
- [x] React frontend architecture
- [x] Backend and frontend integration
- [x] Public website
- [x] Admin management panel
- [x] Live scoring interface
- [x] Public score synchronization
- [x] End-to-end MVP acceptance testing
- [ ] Authentication and authorization
- [ ] Multiple-scorer management
- [ ] Advanced cricket rule support
- [x] Automated backend testing
- [x] Isolated E2E testing environment
- [x] Automated end-to-end testing
- [x] Full-stack workflow testing
- [x] Final MVP regression testing
- [ ] Production hardening and deployment

## Additional Documentation

- [Frontend Documentation](cricket-frontend/README.md)

## Developer

**Moavia Siddiqui**

GitHub: https://github.com/Moavia824