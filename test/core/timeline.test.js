import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLog } from '../../src/core/parser.js';
import { keyMoments, hasTimeline } from '../../src/core/timeline.js';
import { fixtureIds, loadFixture, Dex } from '../helpers.js';

const parse = (suffix, me) => parseLog(loadFixture(fixtureIds().find(i => i.endsWith(suffix))).log, { me, dex: Dex });

test('parser records timeline events with turns', () => {
	const g = parse('2708057022', 'ReanSchwarzer_VGC');
	assert.ok(hasTimeline(g));
	const types = new Set(g.events.map(e => e.type));
	for (const t of ['faint', 'protect', 'weather', 'side', 'mega']) assert.ok(types.has(t), t);
	const f = g.events.find(e => e.type === 'faint' && e.mon === 'Golisopod');
	assert.deepEqual([f.turn, f.side, f.by, f.move], [2, 'p2', 'Staraptor', 'Close Combat']);
	assert.ok(g.events.every(e => e.turn >= 0 && e.turn <= g.turns));
	// weather upkeep lines are not events
	assert.ok(g.events.filter(e => e.type === 'weather').length < 10);
});

test('key moments: perspective, KO counts, first blood', () => {
	const g = parse('2708057022', 'ReanSchwarzer_VGC');
	const k = keyMoments(g);
	assert.equal(g.side, 'p1');
	assert.deepEqual(k.summary.kos, { me: 1, opp: 4 });
	assert.deepEqual([k.summary.firstBlood.mine, k.summary.firstBlood.mon], [false, 'Golisopod']);
	assert.ok(k.moments.some(m => m.kind === 'faint' && m.tone === 'good' && /^Their Golisopod fainted \(to your Staraptor's Close Combat\)/.test(m.text)));
	assert.ok(k.moments.some(m => /Sandstorm started \(your Tyranitar's Sand Stream\)/.test(m.text)));
	assert.ok(k.moments.some(m => /Tailwind went up on your side/.test(m.text)));
	// the same game from the other side flips tone and wording
	const flip = keyMoments({ ...g, side: 'p2', opp: 'p1' });
	assert.ok(flip.moments.some(m => m.tone === 'bad' && /^Your Golisopod fainted/.test(m.text)));
});

test('all fixtures produce moments without throwing', () => {
	for (const id of fixtureIds()) {
		const g = parseLog(loadFixture(id).log, { me: loadFixture(id).p1 || '', dex: Dex });
		const k = keyMoments(g);
		assert.ok(Array.isArray(k.moments) && Array.isArray(k.prompts), id);
	}
});

test('review prompts: early loss and failed double Protect', () => {
	const g = { side: 'p1', result: 'loss', turns: 5, teams: { p1: [{ moves: ['Protect'], teraType: 'Fire' }] }, events: [
		{ turn: 2, type: 'faint', side: 'p1', mon: 'Aaa', by: 'Bbb', move: 'Surf' },
		{ turn: 3, type: 'protect', side: 'p1', mon: 'Ccc', move: 'Protect' },
		{ turn: 4, type: 'protect', side: 'p1', mon: 'Ccc', move: 'Protect' },
	] };
	const k = keyMoments(g);
	assert.ok(k.prompts.some(p => /lost Aaa on turn 2/.test(p)));
	assert.ok(k.prompts.some(p => /two turns in a row/.test(p)));
	assert.ok(k.prompts.some(p => /never Terastallized/.test(p)));
	assert.ok(k.moments.some(m => m.tone === 'warn'));
	assert.deepEqual(keyMoments({ side: 'p1' }).moments, []);
});
