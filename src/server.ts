import express from 'express';
import type { Request, RequestHandler } from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { getLeagueStandings, getMatchupDetails, getMatchupsView } from './api/matchups.js';
import { BadRequestError, getNFLState } from './sleeper/seasons.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

function seasonParam(req: Request): string | undefined {
    return typeof req.query.season === 'string' ? req.query.season : undefined;
}

function weekParam(req: Request): number | undefined {
    if (req.query.week === undefined) return undefined;
    const week = Number(req.query.week);
    if (!Number.isInteger(week) || week < 1 || week > 18) throw new BadRequestError('week must be between 1 and 18');
    return week;
}

/** Runs an async handler, turning bad input into a 400 and anything else into a 500. */
function handle(what: string, handler: (...args: Parameters<RequestHandler>) => Promise<unknown>): RequestHandler {
    return async (req, res, next) => {
        try {
            await handler(req, res, next);
        } catch (error) {
            if (error instanceof BadRequestError) {
                res.status(400).json({ error: error.message });
                return;
            }
            console.error(`Error fetching ${what}:`, error);
            res.status(500).json({ error: `Failed to fetch ${what}` });
        }
    };
}

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/current-week', handle('current week', async (req, res) => {
    res.json({ week: (await getNFLState()).week });
}));

app.get('/api/nfl-state', handle('NFL state', async (req, res) => {
    res.json(await getNFLState());
}));

app.get('/api/matchups', handle('matchups', async (req, res) => {
    const view = await getMatchupsView(seasonParam(req), weekParam(req));
    res.json({ ...view, timestamp: new Date().toISOString() });
}));

// /details is what the dashboard calls; the bare path is kept as an alias
app.get(['/api/matchups/:id/details', '/api/matchups/:id'], handle('matchup details', async (req, res) => {
    const details = await getMatchupDetails(Number(req.params.id), seasonParam(req), weekParam(req));
    if (!details) {
        res.status(404).json({ error: 'Matchup not found' });
        return;
    }
    res.json({ details });
}));

app.get('/api/standings', handle('standings', async (req, res) => {
    res.json({ standings: await getLeagueStandings(seasonParam(req)) });
}));

// For Vercel deployment
if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => {
        console.log(`🚀 Server running at http://localhost:${port}`);
        console.log(`📊 API endpoints (all accept ?season=, matchups also ?week=):`);
        console.log(`   GET /api/matchups - Matchups`);
        console.log(`   GET /api/matchups/:id/details - Matchup details`);
        console.log(`   GET /api/standings - League standings`);
        console.log(`   GET /api/current-week - Current NFL week`);
    });
}

export default app;
