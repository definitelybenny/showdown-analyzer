// Plain-language definitions for the terms the Analyzer uses. Shown as hover tips and on the Guide tab.
// Keys are lower-case labels as they appear in the UI.

export const GLOSSARY = [
	['bo3', 'Best of 3', 'A set of up to three games. The first player to win two wins the set. Tournament and ladder Bo3 formats use it so one bad game does not decide everything.'],
	['ots', 'Open team sheet (OTS)', 'Both players can see each other\'s full team (items, abilities, moves, Tera type) before the battle. The Analyzer saves the sheet so you can study what you faced.'],
	['brought', 'Brought', 'The Pokemon you actually took into a battle (VGC: you choose 4 of your 6). "Brought 7/10" means you brought it in 7 of the 10 games where it was on your team.'],
	['lead', 'Lead', 'The two Pokemon you start the battle with. Your lead decides the first turns, so it matters a lot in doubles.'],
	['lead win', 'Lead win rate', 'Your win rate in games where that Pokemon was in your starting two.'],
	['mega', 'Mega Evolution', 'A once-per-battle transformation that needs a held Mega Stone. "Mega win" is your win rate in games you Mega Evolved that Pokemon.'],
	['mega win', 'Mega win rate', 'Your win rate in games where you Mega Evolved that Pokemon.'],
	['tera', 'Terastallization', 'A once-per-battle change of type (where the format allows it). "Tera win" is your win rate in games you Terastallized that Pokemon.'],
	['tera win', 'Tera win rate', 'Your win rate in games where you Terastallized that Pokemon.'],
	['win rate', 'Win rate', 'Wins divided by decided games (wins + losses). Ties, forfeits-before-start and unfinished games are left out.'],
	['record', 'Record', 'Wins-losses over the games that match your current filters.'],
	['decided', 'Decided games', 'Games with a clear win or loss. Only these are counted in win rates and usage.'],
	['n', 'Sample size (N)', 'How many games a number is based on. With few games a win rate swings wildly: 2-0 is 100% but tells you almost nothing.'],
	['low n', 'Low sample', 'Faded numbers are based on fewer games than the threshold in Settings. Treat them as a hint, not a fact.'],
	['interval', '95% interval', 'The range your true win rate is likely to be in, given how many games you played. A wide range means "not enough games to tell".'],
	['wilson', 'Wilson interval', 'The method used for the 95% interval. It behaves sensibly with small samples. Sorting by its low bound ranks things by how sure we are, not just raw percentage.'],
	['attendance', 'Attendance', 'How often an opposing Pokemon was brought when it was on their team.'],
	['matchup', 'Matchup', 'How you do against a specific opposing Pokemon or team.'],
	['reviewed', 'Reviewed', 'A checkbox you tick after studying a game. Reviewing losses is the fastest way to improve.'],
	['rating', 'Rating change', 'How many ladder points the game moved your rating (Elo-style). Only rated games have one.'],
];

const BY_KEY = new Map(GLOSSARY.map(([k, term, def]) => [k, { term, def }]));

/** {term, def} for a UI label ("Lead win", "Mega"...), or null. */
export function lookup(label) {
	return BY_KEY.get(String(label || '').trim().toLowerCase().replace(/[:?]+$/, '')) || null;
}

export const READING_TIPS = [
	['Small numbers lie', 'A 100% win rate over 2 games is noise. Look for the faded "low N" marker and wait for at least 5 games before changing your team.'],
	['Compare, do not judge', 'A Pokemon with a low win rate might just be the one you bring into your hardest matchups. Check Leads and Matchups before dropping it.'],
	['Start with your losses', 'Open a lost game, scan the opposing team sheet, and ask: what did I not expect? Tick Reviewed and write one sentence in Notes.'],
	['Change one thing at a time', 'Use the My team filter to compare versions of your team. If you change three things, you will not know which one helped.'],
];
