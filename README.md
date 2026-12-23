# BDLLC Koogler Tracker

A live scoring system for your Sleeper fantasy football league with custom playoff support.

🏈 **Live Demo**: https://fantasy-football-live-scores.vercel.app

## Features

- 🏈 Real-time matchup scores from Sleeper API
- 📊 League standings with win percentages
- 🏆 The Koogler Bowl: 9th vs 10th place, weeks 16-17 combined
- 🗂️ Tabs for this season and last season's final results
- 🚀 REST API ready for frontend integration
- ☁️ Vercel deployment ready
- 📱 Responsive web dashboard with auto-refresh
- 🔍 **Expandable matchup details** - Click to view live player scores
- 📈 **Player projections** - Sleeper's projections, adjusted by game clock while live
- 🎯 **Live player status** - Real-time game status indicators
- 📅 **Dual-week playoff display** - Week 16 + Week 17 for custom playoff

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

**Web Dashboard:**
```bash
npm run server
```

The server will start at `http://localhost:3000`

## API Endpoints

| Endpoint | Returns |
|---|---|
| `GET /api/matchups` | Matchups, available seasons, and final results once week 17 is over |
| `GET /api/matchups/:id/details` | Both lineups with points, projections and game status |
| `GET /api/standings` | Standings by record, then points |
| `GET /api/current-week` | Current NFL week |
| `GET /api/nfl-state` | Sleeper's raw NFL state |

All matchup and standings endpoints accept `?season=2025` (this season or last season only).
Matchup endpoints also accept `?week=16`.

Matchup `status` is `upcoming`, `live` or `final`.

## The Koogler Bowl

In weeks 16 and 17 the app adds a matchup (ID 999) between 9th and 10th place:

- Combines scores from both weeks
- Stays live until every week 17 game is finished
- Replaces anything Sleeper scheduled for those two teams
- Ranking is by win percentage, then points for (including decimals)

## Deploy to Vercel

```bash
vercel --prod
```

Pushing to GitHub does not deploy on its own unless the repository is connected in the Vercel project's Git settings.

The `vercel.json` configuration handles all routing automatically.

## Configuration

Nothing to update between seasons. Sleeper creates a new league ID each year, and the app finds
it by looking through last year's members for the league that continues it. If that ever fails,
add the new ID to `LEAGUE_IDS` in `src/data/constants.ts`.

## Project Structure

```
src/
├── api/matchups.ts          # Builds API responses
├── api/headlines.ts         # Koogler Bowl joke headlines
├── sleeper/
│   ├── seasons.ts           # Finds each season's league and the default week
│   ├── games.ts             # NFL game status and live projections
│   ├── live-scoring.ts      # Matchups, Koogler Bowl, lineups
│   ├── projections.ts       # Sleeper projections
│   └── http.ts              # Cached requests
├── data/constants.ts        # Configuration
├── index.ts                 # CLI entry point
└── server.ts                # Express API server
public/index.html            # Web dashboard
tests/                       # Jest tests against a fake Sleeper API
```

See `KOOGLER_BOWL_NOTES.md` for the fix list and maintenance notes.

## Development

```bash
# Install dependencies
npm install

# Run CLI version
npm run dev

# Run web server
npm run server

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Next Steps

### Add a Frontend Framework

The API is ready for any frontend:

```javascript
// Example: Fetch current matchups
fetch('/api/matchups')
  .then(res => res.json())
  .then(data => {
    console.log(`${data.matchups.length} matchups for week ${data.week}`);
  });
```

### Suggested Enhancements

- Push notifications for close games
- Playoff bracket visualization
- Multiple league support

## Troubleshooting

### Common Issues

**Build Errors**: Ensure all imports use `.js` extensions for ES modules
**API Errors**: Verify `LEAGUE_IDS` in constants.ts
**Deployment Issues**: Check `vercel ls` for the latest deployment, and `vercel rollback` to undo one

## License

ISC
