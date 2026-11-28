import test from 'node:test';
import assert from 'node:assert/strict';
import { coach } from '../../src/core/coach.js';

let n = 0;
const sp = list => list.map(species => ({ species }));
function game(result, { mine = ['Aaa', 'Bbb', 'Ccc', 'Ddd', 'Eee', 'Fff'], picks = ['Aaa', 'Bbb', 'Ccc', 'Ddd'], leads = ['Aaa', 'Bbb'], opp = ['Xxx', 'Yyy', 'Zzz', 'Www', 'Vvv', 'Uuu'], reviewed = false } = {}) {
	n++;
	return {
		roomid: 'battle-' + n, ts: n, side: 'p1', opp: 'p2', result, reviewed,
		roster: { p1: sp(mine), p2: sp(opp) },
		picks: { p1: sp(picks), p2: sp(opp.slice(0, 4)) },
		leads: { p1: sp(leads), p2: sp(opp.slice(0, 2)) },
		mega: { p1: [], p2: [] }, tera: { p1: [], p2: [] },
	};
}
const many = (k, result, o) => Array.from({ length: k }, () => game(result, o));

test('few games: asks for more play and flags unreviewed losses', () => {
	const r = coach([game('win', { reviewed: true }), game('loss')]);
	assert.deepEqual(r.map(i => i.id), ['review', 'starter']);
	assert.equal(r[0].roomid, 'battle-2');
	assert.match(r[1].title, /8 more games/);
});

test('reviewed games do not trigger the review nudge', () => {
	const r = coach(many(3, 'loss', { reviewed: true }));
	assert.equal(r.some(i => i.id === 'review'), false);
});

test('worst matchup needs a real sample and a low win rate', () => {
	const g = [...many(6, 'win', { reviewed: true }), ...many(4, 'loss', { opp: ['Boss', 'Yyy', 'Zzz', 'Www', 'Vvv', 'Uuu'], reviewed: true })];
	const r = coach(g);
	const w = r.find(i => i.id === 'worst-matchup');
	assert.ok(w, JSON.stringify(r.map(i => i.id)));
	assert.match(w.title, /Boss/);
	assert.equal(coach(g, { minMatchup: 5 }).some(i => i.id === 'worst-matchup'), false);
});

test('lead gap: Pokemon that wins when leading but loses from the back', () => {
	const lead = many(5, 'win', { leads: ['Aaa', 'Bbb'], reviewed: true });
	const back = many(5, 'loss', { leads: ['Ccc', 'Ddd'], picks: ['Ccc', 'Ddd', 'Aaa', 'Bbb'], reviewed: true });
	const r = coach([...lead, ...back]);
	const gap = r.find(i => i.id === 'lead-gap');
	assert.ok(gap);
	assert.match(gap.title, /leads/);
});

test('never-brought Pokemon is called out; advice is capped', () => {
	const r = coach(many(12, 'win', { reviewed: true }), { limit: 2 });
	assert.ok(r.length <= 2);
	assert.ok(coach(many(12, 'win', { reviewed: true })).some(i => i.id === 'bench'));
});
