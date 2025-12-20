# LLM Development Guide for Fantasy Football Live Scores

> **IMPORTANT**: If you are an LLM working on this project, please update this document with any changes, additions, or improvements you make. This helps maintain continuity for future AI assistants.

## Project Overview

This is a **Fantasy Football Live Scoring System** that integrates with the Sleeper API to provide real-time matchup data with a custom playoff format. The system supports a unique 9th/10th place playoff that spans weeks 16-17.

## Architecture

### Core Components

1. **Sleeper API Integration** (`src/sleeper/`)
   - `live-scoring.ts` - Main scoring logic with TypeScript interfaces
   - `get-users.ts` - Fetches league users
   - `get-players.ts` - NFL player data (with caching)
   - `live-scores.ts` - Legacy matchup functions

2. **API Layer** (`src/api/`)
   - `matchups.ts` - High-level API functions that format data for frontend consumption

3. **Server** (`src/server.ts`)
   - Express.js server with REST endpoints
   - Serves static HTML frontend
   - CORS enabled for external frontend integration

4. **Frontend** (`public/index.html`)
   - Vanilla JS/HTML/CSS dashboard
   - Auto-refreshing live scores
   - Responsive design

### Key Data Flow

```
Sleeper API → live-scoring.ts → api/matchups.ts → server.ts → Frontend
```

## Configuration

### League Settings (`src/data/constants.ts`)
```typescript
export const LEAGUE_ID = "1252641737180991488"; // Current league
export const LEAUGE_IDS = {
    "2025": "1252641737180991488",
    "2024": "1124775528692629504",
}
```

**⚠️ Update these IDs when working with different leagues**

## Custom Playoff Logic

The system automatically creates a **custom 9th/10th place matchup** during weeks 16-17:

### How it Works:
1. Sorts all rosters by win percentage, then by total points
2. Identifies 9th and 10th place teams
3. Creates matchup ID 999 with combined scores from weeks 16 and 17
4. Marks as `is_custom_playoff: true`

### Implementation Location:
- `createCustomPlayoffMatchup()` in `src/sleeper/live-scoring.ts`
- Triggered when `currentWeek === 16 || currentWeek === 17`

## API Endpoints

| Endpoint | Description | Response |
|----------|-------------|----------|
| `GET /api/current-week` | Current NFL week | `{ "week": 16 }` |
| `GET /api/matchups` | Current week matchups | Array of matchup objects |
| `GET /api/matchups?week=N` | Specific week matchups | Array of matchup objects |
| `GET /api/matchups/:id` | Detailed matchup info | Single matchup object |
| `GET /api/standings` | League standings | Array of team standings |

## Development Commands

```bash
# Install dependencies
npm install

# Run CLI version (console output)
npm run dev

# Run web server (localhost:3000)
npm run server

# Build for production
npm run build

# Start production server
npm start
```

## Deployment

### Vercel (Recommended)
```bash
npm install -g vercel
vercel
```

The `vercel.json` configuration routes all API calls to `src/server.ts`.

### Other Platforms
- Build with `npm run build`
- Start with `npm start`
- Ensure Node.js environment supports ES modules

## Common LLM Tasks & Solutions

### Adding New API Endpoints
1. Add function to `src/api/matchups.ts`
2. Add route to `src/server.ts`
3. Update this guide with new endpoint

### Modifying Scoring Logic
- Main logic in `processLiveScores()` function in `src/sleeper/live-scoring.ts`
- Custom playoff logic in `createCustomPlayoffMatchup()`

### Frontend Changes
- Single file: `public/index.html`
- Uses vanilla JS with fetch API
- Auto-refreshes every 30 seconds

### Debugging Common Issues

**TypeScript Errors:**
- Check imports use `.js` extension (ES modules requirement)
- Verify all interfaces are exported from `live-scoring.ts`

**API Errors:**
- Verify `LEAGUE_ID` in constants.ts
- Check Sleeper API status (they occasionally have outages)
- Ensure week number is valid (1-18 for regular season)

**Custom Playoff Not Showing:**
- Verify current week is 16 or 17
- Check that league has at least 10 teams
- Ensure roster sorting logic is correct

## TypeScript Interfaces

### Key Types (from `src/sleeper/live-scoring.ts`):
- `Matchup` - Raw Sleeper API matchup data
- `User` - Sleeper user/owner data  
- `Roster` - Team roster with settings
- `ProcessedMatchup` - Formatted matchup for frontend

### Frontend Types (from `src/api/matchups.ts`):
- `MatchupSummary` - Simplified matchup for display
- Includes winner detection and status

## Testing

### Manual Testing Checklist:
- [ ] CLI version shows current matchups (`npm run dev`)
- [ ] Server starts without errors (`npm run server`)
- [ ] API endpoints return valid JSON
- [ ] Frontend loads and displays data
- [ ] Custom playoff appears in weeks 16-17
- [ ] Auto-refresh works (check network tab)

### API Testing:
```bash
# Test endpoints locally
curl http://localhost:3000/api/current-week
curl http://localhost:3000/api/matchups
curl http://localhost:3000/api/standings
```

## Future Enhancement Ideas

### High Priority:
- Player-level scoring breakdown in matchup details
- Historical week data storage
- Push notifications for close games

### Medium Priority:
- Multiple league support
- Playoff bracket visualization
- Mobile app using the API

### Low Priority:
- Advanced analytics
- Trade analysis
- Waiver wire recommendations

## LLM Update Log

**Instructions for Future LLMs:**
When you make changes to this project, please add an entry below with:
- Date
- Changes made
- Reasoning
- Any new issues discovered

### Update History:

**2024-12-19 - Initial Creation (Kiro)**
- Created complete live scoring system
- Implemented custom 9th/10th place playoff logic
- Built REST API and web frontend
- Configured for Vercel deployment
- Added comprehensive documentation

---

**Next LLM: Please add your changes above this line**