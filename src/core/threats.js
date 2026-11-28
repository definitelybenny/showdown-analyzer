// Threat scouting: what the opposing Pokemon actually run (from open team sheets), which of their moves show up
// in your losses, and your history against a specific opponent. Pure; no DOM.
import { isDecided, keyOf, record, DEFAULT_MIN_MATCHUP } from './stats.js';
import { toID } from './names.js';

const oppOf = g => g.opp || ((g.side || 'p1') === 'p1' ? 'p2' : 'p1');

// Moves that change how a game plays out, with a short reason a new player can act on.
export const UTILITY = {
	'Fake Out': 'flinches one of your Pokemon on turn 1',
	'Trick Room': 'reverses speed order',
	Tailwind: 'doubles their team\'s speed',
	Taunt: 'stops your support moves',
	'Icy Wind': 'lowers your speed',
	'Parting Shot': 'weakens your attacker and switches out',
	'Follow Me': 'redirects your attacks',
	'Rage Powder': 'redirects your attacks',
	'Helping Hand': 'boosts their partner\'s attack',
	'Spore': 'puts a target to sleep',
	'Will-O-Wisp': 'burns your physical attackers',
	'Encore': 'locks your Pokemon into one move',
	'Wide Guard': 'blocks spread moves',
	'Imprison': 'blocks moves you share',
};

const bumpMap = (m, k) => m.set(k, (m.get(k) || 0) + 1);
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n).map(([name, count]) => ({ name, count }));

/** Opposing moves that appear in more of your losses than your wins: [{move, lossGames, winGames, lossPct, winPct}]. */
export function lossMoves(games, { minLosses = 3, limit = 6 } = {}) {
	const dec = (games || []).filter(isDecided);
	const losses = dec.filter(g => g.result === 'loss');
	const wins = dec.filter(g => g.result === 'win');
	if (losses.length < minLosses) return [];
	const count = list => {
		const m = new Map();
		for (const g of list) {
			const seen = new Set();
			for (const mv of Object.values((g.moves && g.moves[oppOf(g)]) || {})) for (const name of Object.keys(mv)) seen.add(name);
			seen.forEach(n => bumpMap(m, n));
		}
		return m;
	};
	const lm = count(losses);
	const wm = count(wins);
	return [...lm]
		.map(([move, lossGames]) => {
			const winGames = wm.get(move) || 0;
			return { move, lossGames, winGames, lossPct: lossGames / losses.length, winPct: wins.length ? winGames / wins.length : 0, note: UTILITY[move] || '' };
		})
		.filter(r => r.lossGames >= minLosses && r.lossPct - r.winPct >= 0.15)
		.sort((a, b) => (b.lossPct - b.winPct) - (a.lossPct - a.winPct) || b.lossGames - a.lossGames)
		.slice(0, limit);
}

/**
 * Opposing Pokemon ranked by how many of your losses they were in, each with what they usually run.
 * Rows: {key, species, on, record{w,l,n,rate}, lossShare, items[], abilities[], moves[], tera[], utility[], sheets}
 */
export function threatProfiles(games, { minN = DEFAULT_MIN_MATCHUP, limit = 8 } = {}) {
	const dec = (games || []).filter(isDecided);
	const losses = dec.filter(g => g.result === 'loss').length;
	const rows = new Map();
	for (const g of dec) {
		const o = oppOf(g);
		const sheet = new Map(((g.teams && g.teams[o]) || []).map(t => [keyOf(t.species), t]));
		const used = (g.moves && g.moves[o]) || {};
		const usedBy = new Map(Object.entries(used).map(([sp, mv]) => [keyOf(sp), mv]));
		for (const k of new Set(((g.roster && g.roster[o]) || []).map(r => keyOf(r.species)))) {
			let r = rows.get(k);
			if (!r) rows.set(k, (r = { key: k, species: k, games: [], items: new Map(), abilities: new Map(), moves: new Map(), tera: new Map(), sheets: 0 }));
			r.games.push(g);
			const t = sheet.get(k);
			if (t) {
				r.sheets++;
				r.species = t.species;
				if (t.item) bumpMap(r.items, t.item);
				if (t.ability) bumpMap(r.abilities, t.ability);
				if (t.teraType) bumpMap(r.tera, t.teraType);
				for (const m of t.moves || []) bumpMap(r.moves, m);
			} else {
				for (const m of Object.keys(usedBy.get(k) || {})) bumpMap(r.moves, m);
			}
		}
	}
	return [...rows.values()]
		.map(r => {
			const rec = record(r.games);
			const moves = top(r.moves, 4);
			return {
				key: r.key, species: r.species, on: r.games.length, record: rec, sheets: r.sheets,
				lossShare: losses ? rec.l / losses : 0,
				items: top(r.items, 2), abilities: top(r.abilities, 1), moves, tera: top(r.tera, 2),
				utility: [...r.moves.keys()].filter(m => UTILITY[m]).map(m => ({ move: m, why: UTILITY[m] })),
			};
		})
		.filter(r => r.on >= minN && r.record.l > 0)
		.sort((a, b) => b.record.l - a.record.l || a.record.rate - b.record.rate || b.on - a.on)
		.slice(0, limit);
}

/** Your games against one opponent (by player id): {name, record, games[] newest first}, or null if never met. */
export function rivalHistory(games, name) {
	const id = toID(name);
	if (!id) return null;
	const hit = (games || []).filter(g => g.players && g.players[oppOf(g)] && g.players[oppOf(g)].id === id)
		.sort((a, b) => (b.ts || 0) - (a.ts || 0));
	if (!hit.length) return null;
	return { name: hit[0].players[oppOf(hit[0])].name || name, record: record(hit), games: hit };
}
