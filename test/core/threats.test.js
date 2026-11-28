import test from 'node:test';
import assert from 'node:assert/strict';
import { lossMoves, threatProfiles, rivalHistory, UTILITY } from '../../src/core/threats.js';

let n = 0;
function game(result, { opp = ['Xxx', 'Yyy'], moves = {}, sheet = [], who = 'Rival' } = {}) {
	n++;
	return {
		roomid: 'battle-' + n, ts: n, side: 'p1', opp: 'p2', result,
		players: { p1: { name: 'Me', id: 'me' }, p2: { name: who, id: who.toLowerCase() } },
		roster: { p1: [{ species: 'Aaa' }], p2: opp.map(species => ({ species })) },
		teams: { p1: [], p2: sheet },
		moves: { p1: {}, p2: moves },
	};
}
const many = (k, r, o) => Array.from({ length: k }, () => game(r, o));

test('lossMoves: moves common in losses but not wins, with explanation', () => {
	const g = [...many(4, 'loss', { moves: { Xxx: { 'Fake Out': 1, Surf: 2 } } }), ...many(4, 'win', { moves: { Xxx: { Surf: 1 } } })];
	const r = lossMoves(g);
	assert.deepEqual(r.map(x => x.move), ['Fake Out']);
	assert.equal(r[0].lossPct, 1);
	assert.equal(r[0].winPct, 0);
	assert.equal(r[0].note, UTILITY['Fake Out']);
	assert.deepEqual(lossMoves(many(2, 'loss', { moves: { Xxx: { 'Fake Out': 1 } } })), []);
});

test('threatProfiles: ranks by losses and summarises sets from sheets', () => {
	const sheet = [{ species: 'Boss', item: 'Choice Scarf', ability: 'Intimidate', moves: ['Fake Out', 'Close Combat'], teraType: 'Fire' }];
	const g = [...many(4, 'loss', { opp: ['Boss', 'Yyy'], sheet }), ...many(1, 'win', { opp: ['Boss', 'Yyy'], sheet }), ...many(5, 'win', { opp: ['Other', 'Yyy'] })];
	const t = threatProfiles(g, { minN: 3 });
	assert.equal(t[0].species, 'Boss');
	assert.deepEqual([t[0].record.w, t[0].record.l, t[0].on], [1, 4, 5]);
	assert.equal(t[0].items[0].name, 'Choice Scarf');
	assert.equal(t[0].tera[0].name, 'Fire');
	assert.ok(t[0].utility.some(u => u.move === 'Fake Out'));
	assert.ok(t.every(x => x.record.l > 0));
	assert.ok(Math.abs(t[0].lossShare - 1) < 1e-9);
});

test('rivalHistory: finds an opponent by id, case-insensitive', () => {
	const g = [game('win', { who: 'Rival' }), game('loss', { who: 'Rival' }), game('win', { who: 'Other' })];
	const h = rivalHistory(g, ' rival ');
	assert.deepEqual([h.record.w, h.record.l, h.games.length], [1, 1, 2]);
	assert.equal(h.games[0].roomid, g[1].roomid);
	assert.equal(rivalHistory(g, 'nobody'), null);
	assert.equal(rivalHistory(g, ''), null);
});
