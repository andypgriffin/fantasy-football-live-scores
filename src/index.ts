import { getCurrentMatchups, getLeagueStandings } from "./api/matchups.js";
import { getCurrentWeek } from "./sleeper/live-scoring.js";

async function main() {
    try {
        console.log("🏈 Fantasy Football Live Scores");
        console.log("================================");
        
        const currentWeek = await getCurrentWeek();
        console.log(`\n📅 Current NFL Week: ${currentWeek}`);
        
        // Get current matchups
        const matchups = await getCurrentMatchups();
        
        console.log(`\n🏆 Week ${currentWeek} Matchups:`);
        console.log("--------------------------------");
        
        matchups.forEach(matchup => {
            const status = matchup.status === 'final' ? '✅' : '🔴';
            const customLabel = matchup.is_custom_playoff ? ' (9th/10th Place Playoff)' : '';
            
            console.log(`${status} Matchup ${matchup.matchup_id}${customLabel}`);
            console.log(`   ${matchup.team1.name} (${matchup.team1.record}): ${matchup.team1.points}`);
            console.log(`   ${matchup.team2.name} (${matchup.team2.record}): ${matchup.team2.points}`);
            
            if (matchup.winner) {
                const winnerName = matchup.winner === 'team1' ? matchup.team1.name : 
                                 matchup.winner === 'team2' ? matchup.team2.name : 'Tie';
                console.log(`   🏆 Winner: ${winnerName}`);
            }
            console.log();
        });
        
        // Get league standings
        console.log("\n📊 League Standings:");
        console.log("--------------------");
        
        const standings = await getLeagueStandings();
        standings.forEach(team => {
            console.log(`${team.rank}. ${team.name} - ${team.record} (${team.win_percentage}%) - ${team.points_for.toFixed(1)} PF`);
        });
        
    } catch (error) {
        console.error("❌ Error fetching live scores:", error);
    }
}

main();