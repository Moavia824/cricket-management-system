# Cricket Management System

A cricket tournament management and live scoring platform built using Node.js, Express.js, MongoDB, and Mongoose.

The backend supports tournament administration, team and player management, ball-by-ball scoring, match results, scorecards, and cricket analytics.

## Features

- Tournament, team, player, and match management
- Match scheduling, toss, and Playing XI selection
- Innings initialization and lifecycle management
- Ball-by-ball scoring with extras and wicket tracking
- Strike rotation and bowler selection
- Delivery history and undo functionality
- Duplicate delivery prevention using client event identifiers
- Automatic match result calculation
- Detailed batting and bowling scorecards
- Partnership and fall-of-wickets analytics
- Player batting and bowling statistics
- Tournament leaderboards
- Points table and Net Run Rate calculation
- Public dashboard API
- Soft deletion and relational integrity checks
- Centralized error handling and input validation
- Compound database indexes and query execution analysis

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | REST API development |
| MongoDB Atlas | Cloud database |
| Mongoose | Data modeling and validation |
| dotenv | Environment configuration |
| Node.js Test Runner | Automated unit testing |
| Postman | Manual API testing |
| Git and GitHub | Version control |

## Project Structure

```text
cricket-backend/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   └── utils/
├── tests/
├── server.js
├── package.json
└── .env.example
```

## Database Architecture

The application uses six primary MongoDB collections:

- Tournament
- Team
- Player
- Match
- Innings
- BallEvent

Relationships are maintained using MongoDB ObjectId references. Ball events preserve delivery-level scoring history, while innings documents maintain current scoring state.

Analytics are derived from match, innings, and delivery records.

Database transactions are used for critical scoring and lifecycle operations.

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/Moavia824/cricket-management-system.git
cd cricket-management-system/cricket-backend
```

### 2. Install dependencies

Use a supported Node.js version, preferably Node.js 22 or later.

```bash
npm ci
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Update MONGODB_URI in the .env file using your own MongoDB connection string.

A MongoDB replica set or compatible Atlas cluster is required for transactional operations.

### 4. Start the backend

```bash
npm start
```

The backend runs at:

```text
http://localhost:8000
```

### 5. Run automated tests

```bash
npm test
```

## API Reference

### Resource Management

The following resources support standard CRUD operations:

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
4. Configure Playing XI and start the match with toss details.
5. Initialize the striker, non-striker, and opening bowler.
6. Record deliveries, extras, and wickets.
7. Select subsequent batsmen and bowlers.
8. Complete the first innings.
9. Initialize and score the second innings.
10. Complete the match and calculate the result.
11. Retrieve scorecards and tournament analytics.

## Testing

The current automated test suite contains 29 passing unit tests covering:

- Match result calculation
- Scorecard calculations
- Partnership and fall-of-wickets analysis
- Tournament points table and Net Run Rate

Manual API testing has also been performed using Postman.

Database indexes have been inspected using MongoDB execution plans to verify indexed query execution.

## Current Limitations

- Supports limited-overs cricket with T20, ODI, and Custom formats.
- Full international cricket rule coverage is not yet implemented.
- Test cricket, DLS, Super Overs, and advanced dismissal scenarios are not supported.
- Authentication and role-based authorization are pending.
- Comprehensive concurrent-request and load testing is pending.

The backend is intended for local development and is not yet ready for unrestricted public deployment.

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
- [ ] React frontend
- [ ] Backend and frontend integration
- [ ] Authentication and authorization
- [ ] Production hardening and deployment

## Developer

Moavia Siddiqui

GitHub: https://github.com/Moavia824