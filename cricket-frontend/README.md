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
- Playwright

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

## Automated End-to-End Testing

The frontend uses Playwright for automated browser-based
testing against a real backend and an isolated MongoDB
test database.

The E2E test suite contains 151 passing tests.

### Test Coverage

- Application smoke tests
- E2E environment verification
- Reusable test data fixtures
- Public website navigation
- Dashboard and match directory
- Tournament, team, and player profiles
- Search, filters, and responsive layouts
- Admin CRUD operations
- Playing XI selection and locking
- Tournament and match lifecycle operations
- Toss and innings initialization
- Ball-by-ball scoring
- Extras and dismissal handling
- Batsman and bowler replacement
- Delivery history and transactional undo
- Innings and match completion
- Scorer recovery and data integrity
- Public live score synchronization
- Full-stack tournament workflow and analytics

### E2E Environment Architecture

| Component | Development | E2E Testing |
|---|---|---|
| Frontend port | 5173 | 5174 |
| Backend port | 8000 | 8001 |
| Database | cricket-management | cricket-management-test |
| Environment file | Backend .env | Backend .env.e2e |

The E2E environment is intentionally isolated from the
normal development environment.

Playwright automatically starts and stops the dedicated
frontend and backend servers.

### E2E Setup

Install the backend and frontend dependencies before
running the browser tests.

From the frontend directory, install Chromium:

```bash
npx playwright install chromium
```

Create a dedicated MongoDB Atlas database user:

```text
Username: cricket-e2e-user
Database: cricket-management-test
Role: readWrite
```

Restrict this database user to the test database only.

Create the following file inside the backend directory:

```text
cricket-backend/.env.e2e
```

Configure the dedicated test database connection:

```env
E2E_MONGODB_URI=mongodb+srv://cricket-e2e-user:<password>@<cluster>/cricket-management-test?retryWrites=true&w=majority
```

Replace the placeholders with the appropriate
credentials and Atlas cluster hostname.

Ensure that MongoDB Atlas network access permits
connections from your testing environment.

Keep the frontend API base URL configured as:

```env
VITE_API_BASE_URL=/api
```

Never commit actual database credentials or the
`.env.e2e` file.

### Database Safety

The E2E environment implements multiple safeguards:

- Dedicated database name validation
- Dedicated database username validation
- Separate backend environment configuration
- Connected database identity verification
- Frontend proxy verification
- Explicit database reset confirmation
- Automated database cleanup before the test suite
- Reusable test data fixtures
- Sequential test execution using one worker

The reset utility deletes test records from the
dedicated E2E database.

Never configure the E2E environment to use a
development or production database.

### Running Tests

Run the complete E2E suite:

```bash
npm run test:e2e
```

Run a specific test file:

```bash
npm run test:e2e -- tests/e2e/smoke.spec.js
```

Run tests in a visible browser:

```bash
npm run test:e2e:headed
```

Open Playwright UI mode:

```bash
npm run test:e2e:ui
```

View the latest HTML test report:

```bash
npm run test:e2e:report
```

### Test Artifacts

Playwright generates diagnostic artifacts for failed
tests, including:

- Screenshots
- Video recordings
- Execution traces
- HTML test reports

Generated test artifacts are excluded from Git.

### Manual Test Database Reset

When necessary, run the following command from the
backend directory:

```bash
npm run reset:e2e -- --confirm-e2e-reset
```

This operation deletes records from the isolated
test database.

A manual reset is not required before a normal
Playwright test run because global setup performs
the cleanup automatically.

Do not perform a manual reset while tests are running.

### Final Regression Results

| Verification | Result |
|---|---|
| Backend automated tests | 37/37 passed |
| Playwright E2E tests | 151/151 passed |
| Total automated tests | 188/188 passed |
| Frontend ESLint | Passed |
| Frontend production build | Passed |
| Manual MVP acceptance testing | Passed |

The complete Playwright suite was executed successfully
in approximately 10.5 minutes using Chromium.

## Development Status

- Public website: Completed
- Admin management panel: Completed
- Live scorer console: Completed
- Public score synchronization: Completed
- Backend and frontend integration: Completed
- Manual end-to-end MVP acceptance testing: Passed
- Isolated E2E testing environment: Implemented
- Automated backend testing: 37 tests passed
- Automated Playwright testing: 151 tests passed
- Full-stack workflow testing: Passed
- ESLint verification: Passed
- Production build verification: Passed
- Functional MVP: Completed
- Authentication and authorization: Deferred
- Multiple-scorer management: Deferred
- Advanced cricket rules: Deferred
- Production hardening and deployment: Pending