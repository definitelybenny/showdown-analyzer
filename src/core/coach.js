// "What to work on": turns the stats into a few plain-language suggestions. Pure; no DOM.
// Every insight is gated by a sample-size rule so a handful of games never produces confident advice.
//
// insight: {id, tone: 'good'|'warn'|'info', title, body, roomid?}   (roomid = a game to open)
import { usage, opposing, bestWorst, bestLeads, record, isDecided, DEFAULT_MIN_SAMPLE, DEFAULT_MIN_MATCHUP } from './stats.js';

export const MIN_GAMES_FOR_COACH = 10;
const pc = x => Math.round(x * 100) + '%';
const games = n => `${n} game${n === 1 ? '' : 's'}`;

export function coach(all, { minN = DEFAULT_MIN_SAMPLE, minMatchup = DEFAULT_MIN_MATCHUP, limit = 5 } = {}) {
	const list = all || [];
	const out = [];
	const dec = list.filter(isDecided);
	const rec = record(list);

	// the review habit comes first: it is the cheapest way to improve and needs no sample size
	const unreviewed = list.filter(g => g.result === 'loss' && !g.reviewed).sort((a, b) => (b.ts || 0) - (a.ts || 0));
	if (unreviewed.length) {
		out.push({
			id: 'review', tone: 'warn', roomid: unreviewed[0].roomid,
			title: `${unreviewed.length} loss${unreviewed.length === 1 ? '' : 'es'} not reviewed yet`,
			body: 'Open your most recent loss, look at what the opponent brought, and write one sentence about what you would change. That habit improves results faster than any stat.',
		});
	}

	if (dec.length < MIN_GAMES_FOR_COACH) {
		out.push({
			id: 'starter', tone: 'info',
			title: `Play ${MIN_GAMES_FOR_COACH - dec.length} more game${MIN_GAMES_FOR_COACH - dec.length === 1 ? '' : 's'} to unlock team advice`,
			body: `Win rates from ${games(dec.length)} swing too much to trust. Until then, review your games and read the Guide tab.`,
		});
		return out.slice(0, limit);
	}

	const u = usage(list);
	const opp = opposing(list);

	// a Pokemon that does much better or worse when it leads
	let gap = null;
	for (const r of u.rows) {
		const nonN = r.win.n - r.leadWin.n;
		if (r.leadWin.n < minN || nonN < minN) continue;
		const diff = r.leadWin.rate - (r.win.w - r.leadWin.w) / nonN;
		if (Math.abs(diff) >= 0.25 && (!gap || Math.abs(diff) > Math.abs(gap.diff))) gap = { r, diff, nonN, nonRate: (r.win.w - r.leadWin.w) / nonN };
	}
	if (gap) {
		const better = gap.diff > 0;
		out.push({
			id: 'lead-gap', tone: 'info',
			title: `${gap.r.species} wins more ${better ? 'when it leads' : 'from the back'}`,
			body: `${pc(better ? gap.r.leadWin.rate : gap.nonRate)} leading (${games(better ? gap.r.leadWin.n : gap.nonN)}) vs ${pc(better ? gap.nonRate : gap.r.leadWin.rate)} ${better ? 'in the back' : 'leading'} (${games(better ? gap.nonN : gap.r.leadWin.n)}). Try ${better ? 'leading with it more often' : 'keeping it in the back'}.`,
		});
	}

	// worst matchup with a real sample
	const worst = bestWorst(opp.rows, { minN: minMatchup, limit: 1 }).worst[0];
	if (worst && worst.rate <= 0.34) {
		out.push({
			id: 'worst-matchup', tone: 'warn',
			title: `You struggle against ${worst.species}`,
			body: `${worst.w}-${worst.l} in ${games(worst.n)} when it was on their team. Check the Matchups tab and look at what they run with it.`,
		});
	}

	// a Pokemon you keep bringing that is losing
	const drag = u.rows.filter(r => r.brought >= minN && r.win.hi < 0.5).sort((a, b) => a.win.hi - b.win.hi)[0];
	if (drag) {
		out.push({
			id: 'weak-mon', tone: 'warn',
			title: `${drag.species} is losing more than it wins`,
			body: `${drag.win.w}-${drag.win.l} across ${games(drag.brought)} brought. Consider a different set, a different partner, or a swap.`,
		});
	}

	// a Pokemon on the team that never gets brought
	const bench = u.rows.filter(r => r.on >= minN && r.brought === 0).sort((a, b) => b.on - a.on)[0];
	if (bench) {
		out.push({
			id: 'bench', tone: 'info',
			title: `${bench.species} never gets brought`,
			body: `It was on your team for ${games(bench.on)} and you never picked it. If it does not fit your plan, a replacement could help.`,
		});
	}

	const bl = bestLeads(list, { minN: Math.max(3, minN - 2), limit: 1 })[0];
	if (bl && bl.rate >= 0.6 && bl.lo > 0.35) {
		out.push({
			id: 'best-lead', tone: 'good',
			title: `${bl.pair.join(' + ')} is your best lead`,
			body: `${bl.w}-${bl.l} in ${games(bl.n)}. Use it when you are unsure.`,
		});
	}

	if (!out.some(i => i.tone !== 'info') && rec.n >= MIN_GAMES_FOR_COACH) {
		out.push({
			id: 'overall', tone: rec.rate >= 0.5 ? 'good' : 'info',
			title: `${rec.w}-${rec.l} overall (${pc(rec.rate)})`,
			body: 'No clear weak spot stands out yet. Keep reviewing losses and the patterns will show up.',
		});
	}

	const order = { warn: 0, info: 1, good: 2 };
	return out.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, limit);
}
