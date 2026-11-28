// Turns a parsed game's raw `events` into readable key moments and a few review prompts. Pure; no DOM.
// Perspective comes from the game record (g.side / g.opp), defaulting to p1 vs p2.

const WEATHER = {
	RainDance: 'Rain', PrimordialSea: 'Heavy rain', SunnyDay: 'Sun', DesolateLand: 'Harsh sun', Sandstorm: 'Sandstorm',
	Hail: 'Hail', Snow: 'Snow', Snowscape: 'Snow', DeltaStream: 'Strong winds', none: 'Clear skies',
};
const PROTECTS = new Set(['Protect', 'Detect', 'Spiky Shield', "King's Shield", 'Baneful Bunker', 'Silk Trap', 'Burning Bulwark', 'Obstruct', 'Max Guard']);

export function hasTimeline(g) {
	return !!g && Array.isArray(g.events) && g.events.length > 0;
}

/**
 * @returns {{moments: {turn, tone: 'good'|'bad'|'warn'|'info', kind, text}[], summary: {...}, prompts: string[]}}
 */
export function keyMoments(g) {
	const me = g.side || 'p1';
	const events = (g && g.events) || [];
	const who = (side, mon) => (side === me ? `your ${mon}` : `their ${mon}`);
	const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
	const moments = [];
	const add = (e, tone, kind, text) => moments.push({ turn: e.turn, tone, kind, text });

	const faints = { me: 0, opp: 0 };
	let diff = 0;
	let firstBlood = null;
	let swing = null;
	const protectTurns = new Map(); // side/mon -> last protect turn

	for (const e of events) {
		const mine = e.side === me;
		if (e.type === 'faint') {
			const cause = e.from ? ` (${e.from})` : e.by ? ` (to ${e.by === e.mon ? 'itself' : (mine ? 'their ' : 'your ') + e.by}'s ${e.move})` : '';
			if (mine) faints.me++;
			else faints.opp++;
			const prev = diff;
			diff += mine ? -1 : 1;
			if (!firstBlood) firstBlood = { turn: e.turn, mine, mon: e.mon };
			if (prev <= 0 && diff > 0) swing = { turn: e.turn, side: 'me' };
			else if (prev >= 0 && diff < 0) swing = { turn: e.turn, side: 'opp' };
			add(e, mine ? 'bad' : 'good', 'faint', `${cap(who(e.side, e.mon))} fainted${cause}.`);
		} else if (e.type === 'protect') {
			const key = e.side + '/' + e.mon;
			const last = protectTurns.get(key);
			protectTurns.set(key, e.turn);
			if (last !== undefined && e.turn - last === 1) add(e, 'warn', 'protect', `${cap(who(e.side, e.mon))} used ${e.move} two turns in a row, so the second one probably failed.`);
			else add(e, 'info', 'protect', `${cap(who(e.side, e.mon))} used ${e.move}.`);
		} else if (e.type === 'tera') {
			add(e, 'info', 'tera', `${cap(who(e.side, e.mon))} Terastallized${e.teraType ? ' into ' + e.teraType : ''}.`);
		} else if (e.type === 'mega') {
			add(e, 'info', 'mega', `${cap(who(e.side, e.mon))} Mega Evolved.`);
		} else if (e.type === 'weather') {
			const name = WEATHER[e.name] || e.name;
			const by = e.mon ? ` (${who(e.side, e.mon)}${e.from ? "'s " + e.from : ''})` : '';
			add(e, 'info', 'weather', e.name === 'none' ? 'Weather ended.' : `${name} started${by}.`);
		} else if (e.type === 'field') {
			const by = e.mon ? ` (${who(e.side, e.mon)}${e.from ? "'s " + e.from : ''})` : '';
			add(e, 'info', 'field', e.on ? `${e.name} started${by}.` : `${e.name} ended.`);
		} else if (e.type === 'side') {
			const owner = e.side === me ? 'your side' : 'their side';
			add(e, 'info', 'side', e.on ? `${e.name} went up on ${owner}.` : `${e.name} ended on ${owner}.`);
		}
	}

	const summary = { kos: faints, firstBlood, swing, turns: g.turns || 0 };
	return { moments, summary, prompts: reviewPrompts(g, events, { me, summary, who }) };
}

/** Plain-language questions to ask yourself about this game, from the events. */
function reviewPrompts(g, events, { me, summary }) {
	const out = [];
	const opp = me === 'p1' ? 'p2' : 'p1';
	const lost = g.result === 'loss';
	const fb = summary.firstBlood;
	if (fb && fb.mine && fb.turn <= 3) out.push(`You lost ${fb.mon} on turn ${fb.turn}. Was there a Protect, switch or different target that would have kept it alive for another turn?`);
	if (fb && !fb.mine && lost) out.push(`You got the first KO (${fb.mon} on turn ${fb.turn}) but still lost. Where did the game turn around?`);
	if (summary.swing && summary.swing.side === 'opp') out.push(`They took the lead in KOs on turn ${summary.swing.turn}. What was your plan going into that turn?`);
	const myProtects = events.filter(e => e.type === 'protect' && e.side === me).length;
	const sheet = (g.teams && g.teams[me]) || [];
	const hasProtect = sheet.some(s => (s.moves || []).some(m => PROTECTS.has(m)));
	if (lost && hasProtect && !myProtects && summary.turns >= 4) out.push('Your team carries Protect but you never used it this game. Would it have bought you a turn?');
	if (events.some(e => e.type === 'protect' && e.side === me && events.some(f => f.type === 'protect' && f.side === me && f.mon === e.mon && f.turn === e.turn + 1))) out.push('You protected the same Pokemon two turns in a row. The second Protect usually fails, so consider a different move.');
	const sheetHasTera = sheet.some(s => s.teraType);
	if (lost && sheetHasTera && !events.some(e => e.type === 'tera' && e.side === me)) out.push('Your team sheet lists Tera types but you never Terastallized. Was there a turn where it would have saved a Pokemon or won a KO?');
	const theirSpeed = events.find(e => (e.type === 'side' && e.on && e.side === opp && e.name === 'Tailwind') || (e.type === 'field' && e.on && e.name === 'Trick Room' && e.side === opp));
	if (lost && theirSpeed) out.push(`${theirSpeed.name} came up on their side on turn ${theirSpeed.turn}. Did you have a plan to deal with it (Fake Out, Taunt, Protect it out)?`);
	return out.slice(0, 4);
}
