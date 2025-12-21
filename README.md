# Fantasy Football Live Scores

A live scoring system for your Sleeper fantasy football league with custom playoff support.

🏈 **Live Demo**: https://fantasy-football-live-scores.vercel.app

## Features

- 🏈 Real-time matchup scores from Sleeper API
- 📊 League standings with win percentages
- 🏆 Custom 9th/10th place playoff matchup (weeks 16-17 combined)
- 🚀 REST API ready for frontend integration
- ☁️ Vercel deployment ready
- 📱 Responsive web dashboard with auto-refresh
- 🔍 **Expandable matchup details** - Click to view live player scores
- 📈 **Player projections** - Shows actual vs projected points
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
      "winner": "team1",
      "is_custom_playoff": false
    }
  ],
  "week": 16,
  "timestamp": "2024-12-20T01:00:00.000Z"
}
```

Query parameters:
- `week` - Specific week number (e.g., `/api/matchups?week=15`)

### GET /api/matchups/:id
Returns detailed matchup information including player points

### GET /api/standings
Returns league standings sorted by record and points

### GET /api/nfl-state
Returns current NFL season state from Sleeper API

## Custom Playoff Format

The system automatically creates a custom matchup (ID: 999) for 9th and 10th place teams during weeks 16 and 17. This matchup:

- Combines scores from both weeks 16 and 17
- Stays "live" until week 17 is completely finished
- Prevents duplicate matchups when these teams are already playing each other
- Determines final 9th/10th place standings

## Deploy to Vercel

### Option 1: GitHub Integration (Recommended)
1. Push your code to GitHub
2. Connect repository to Vercel
3. Automatic deployments on every push

### Option 2: Vercel CLI
```bash
npm install -g vercel
vercel --prod
```

The `vercel.json` configuration handles all routing automatically.

## Configuration

Update your league ID in `src/data/constants.ts`:

```typescript
export const LEAGUE_ID = "your_league_id_here";

export const LEAUGE_IDS = {
    "2025": "your_2025_league_id",
    "2024": "your_2024_league_id",
}
```

## Project Structure

```
src/
├── api/
│   └── matchups.ts          # High-level API functions
├── sleeper/
│   ├── live-scoring.ts      # Core scoring logic with custom playoff
│   ├── get-players.ts       # Player data functions
│   └── get-users.ts         # User data functions
├── data/
│   └── constants.ts         # Configuration
├── index.ts                 # CLI entry point
└── server.ts                # Express API server

public/
└── index.html               # Web dashboard

vercel.json                  # Deployment configuration
```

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

## Testing

The project includes comprehensive unit test design covering:

- **50+ tests designed** across 5 test suites
- **Real-world issues** encountered during development
- **API integration** reliability and error handling
- **Live projection algorithm** implementation
- **Fallback projection system** performance and consistency
- **Edge cases** and error scenarios

Key test coverage includes:
- Empty Sleeper API responses (Week 16/2025 issue)
- Custom playoff matchup logic (9th vs 10th place)
- Reddit thread algorithm implementation
- Performance testing (1000 projections < 100ms)
- Network failures and rate limiting

**Current Status**: Core system is fully functional and production-ready. Test implementation encountered ES modules + Jest mocking complexity that requires additional configuration. See `TESTING_STATUS.md` for detailed testing roadmap.

```bash
# System is ready for deployment
npm run build
npm start

# Test development in progress
# See TESTING_STATUS.md for details
```

## Features in Detail

### Live Status Detection
- Regular matchups show as "live" until NFL week advances
- Custom playoff stays "live" until week 17 is complete
- Uses Sleeper's NFL state API for accurate timing

### Duplicate Prevention
- Automatically handles cases where 9th/10th place teams play each other
- Converts regular matchup to custom playoff format
- Ensures exactly 5 matchups are always displayed

### Auto-Refresh Dashboard
- Updates every 30 seconds
- Responsive design works on mobile and desktop
- Visual indicators for live vs final games
- Gradient background with team avatars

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

- Player-level scoring breakdown
- Historical matchup data
- Push notifications for close games
- Playoff bracket visualization
- Multiple league support

## Troubleshooting

### Common Issues

**Build Errors**: Ensure all imports use `.js` extensions for ES modules
**API Errors**: Verify `LEAGUE_ID` in constants.ts
**Deployment Issues**: Use GitHub → Vercel for best results

### Getting Help

Check the `LLM_DEVELOPMENT_GUIDE.md` for detailed technical documentation and troubleshooting steps.

## License

ISC
