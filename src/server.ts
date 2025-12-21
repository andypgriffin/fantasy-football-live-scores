import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { getCurrentMatchups, getMatchupDetails, getLeagueStandings, getMatchupDetailsAPI, getProjectionsTest } from './api/matchups.js';
import { getCurrentWeek } from './sleeper/live-scoring.js';
import axios from 'axios';
import { API_URL } from './data/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/current-week', async (req, res) => {
    try {
        const week = await getCurrentWeek();
        res.json({ week });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch current week' });
    }
});

app.get('/api/nfl-state', async (req, res) => {
    try {
        const response = await axios.get(`${API_URL}/state/nfl`);
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch NFL state' });
    }
});

app.get('/api/matchups', async (req, res) => {
    try {
        const week = req.query.week ? parseInt(req.query.week as string) : undefined;
        const matchups = await getCurrentMatchups(week);
        const currentWeek = week || await getCurrentWeek();
        
        // Debug: Get NFL state
        const nflResponse = await axios.get(`${API_URL}/state/nfl`);
        const nflState = nflResponse.data;
        
        res.json({ 
            matchups, 
            week: currentWeek,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error fetching matchups:', error);
        res.status(500).json({ error: 'Failed to fetch matchups' });
    }
});

app.get('/api/matchups/:id/details', async (req, res) => {
    try {
        const matchupId = parseInt(req.params.id);
        const week = req.query.week ? parseInt(req.query.week as string) : undefined;
        const details = await getMatchupDetailsAPI(matchupId, week);
        
        if (!details) {
            return res.status(404).json({ error: 'Matchup details not found' });
        }
        
        res.json({ details });
    } catch (error) {
        console.error('Error fetching matchup details:', error);
        res.status(500).json({ error: 'Failed to fetch matchup details' });
    }
});

app.get('/api/matchups/:id', async (req, res) => {
    try {
        const matchupId = parseInt(req.params.id);
        const week = req.query.week ? parseInt(req.query.week as string) : undefined;
        const matchup = await getMatchupDetails(matchupId, week);
        
        if (!matchup) {
            return res.status(404).json({ error: 'Matchup not found' });
        }
        
        res.json({ matchup });
    } catch (error) {
        console.error('Error fetching matchup details:', error);
        res.status(500).json({ error: 'Failed to fetch matchup details' });
    }
});

app.get('/api/standings', async (req, res) => {
    try {
        const standings = await getLeagueStandings();
        res.json({ standings });
    } catch (error) {
        console.error('Error fetching standings:', error);
        res.status(500).json({ error: 'Failed to fetch standings' });
    }
});

// Test endpoint for new projection system
app.get('/api/projections/test', async (req, res) => {
    try {
        const week = req.query.week ? parseInt(req.query.week as string) : 16;
        const result = await getProjectionsTest(week);
        res.json(result);
    } catch (error) {
        console.error('Error testing projections:', error);
        res.status(500).json({ error: 'Failed to test projections' });
    }
});

// For Vercel deployment
if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => {
        console.log(`🚀 Server running at http://localhost:${port}`);
        console.log(`📊 API endpoints:`);
        console.log(`   GET /api/matchups - Current week matchups`);
        console.log(`   GET /api/matchups?week=16 - Specific week matchups`);
        console.log(`   GET /api/matchups/:id - Matchup details`);
        console.log(`   GET /api/standings - League standings`);
        console.log(`   GET /api/current-week - Current NFL week`);
        console.log(`   GET /api/projections/test - Test new projection system`);
    });
}

export default app;