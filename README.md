# Fantasy Football Live Scores

A live scoring system for your Sleeper fantasy football league with custom playoff support.

## Features

- 🏈 Real-time matchup scores from Sleeper API
- 📊 League standings with win percentages
- 🏆 Custom 9th/10th place playoff matchup (weeks 16-17 combined)
- 🚀 REST API ready for frontend integration
- ☁️ Vercel deployment ready

## Quick Start

### Install Dependencies
```bash
npm install
```

### Run Locally

**CLI Version (Console Output):**
```bash
npm run dev
```

**API Server:**
```bash
npm run server
```

The server will start at `http://localhost:3000`

## API Endpoints

### GET /api/current-week
Returns the current NFL week
```json
{ "week": 16 }
```

### GET /api/matchups
Returns current week matchups with live scores
```json
{
  "matchups": [
    {
      "matchup_id": 1,
      "week": 16,
      "team1": {
        "name": "Team Name",
        "avatar": "avatar_id",
        "points": 125.5,
        "record": "10-5"
      },
      "team2": { ... },
      "status": "live",
      "winner": "team1"
    }
  ],
  "week": 16
}
```

Query parameters:
- `week` - Specific week number (e.g., `/api/matchups?week=15`)

### GET /api/matchups/:id
Returns detailed matchup information including player points

### GET /api/standings
Returns league standings sorted by record and points

## Custom Playoff Format

The system automatically creates a custom matchup (ID: 999) for 9th and 10th place teams during weeks 16 and 17. This matchup combines scores from both weeks to determine the final placement.

## Deploy to Vercel

1. Install Vercel CLI:
```bash
npm i -g vercel
```

2. Deploy:
```bash
vercel
```

3. Follow the prompts to deploy your project

The `vercel.json` configuration is already set up for serverless deployment.

## Configuration

Update your league ID in `src/data/constants.ts`:

```typescript
export const LEAGUE_ID = "your_league_id_here";
```

## Project Structure

```
src/
├── api/
│   └── matchups.ts          # High-level API functions
├── sleeper/
│   ├── live-scoring.ts      # Core scoring logic
│   ├── get-players.ts       # Player data functions
│   ├── get-users.ts         # User data functions
│   └── live-scores.ts       # Legacy matchup functions
├── data/
│   └── constants.ts         # Configuration
├── index.ts                 # CLI entry point
└── server.ts                # Express API server

## Next Steps

### Add a Frontend

The API is ready for any frontend framework:

- **React/Next.js**: Create a dashboard with live-updating scores
- **Vue/Nuxt**: Build a responsive matchup viewer
- **Vanilla JS**: Simple HTML page with fetch calls

Example fetch:
```javascript
fetch('https://your-app.vercel.app/api/matchups')
  .then(res => res.json())
  .then(data => console.log(data.matchups));
```

### Suggested Features

- Auto-refresh scores every 30 seconds
- Player-level scoring breakdown
- Historical matchup data
- Push notifications for close games
- Playoff bracket visualization

## License

ISC
