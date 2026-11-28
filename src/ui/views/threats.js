// Threats: opposing Pokemon that beat you, what they run (from open team sheets), their moves that show up in
// your losses, and a lookup of your history against one opponent.
import { h, chip, pokeIcon, winRate, emptyState, resultBadge, fmtDate, shortFormat, tip, btn } from '../components.js';
import { lossMoves, threatProfiles, rivalHistory } from '../../core/threats.js';

const names = list => list.map(x => x.name).join(', ');

function profileCard(r, minN) {
	const runs = [names(r.items), names(r.abilities)].filter(Boolean).join(' · ');
	return h(
		'li',
		{ class: 'sa-card' },
		h(
			'div',
			{ class: 'sa-row' },
			pokeIcon(r.species),
			h('div', { class: 'sa-grow' }, h('div', { class: 'sa-title', text: r.species }), h('div', { class: 'sa-sub', text: `${r.record.w}-${r.record.l} against it, on their team ${r.on} times` })),
			winRate(r.record, minN),
		),
		r.sheets
			? h('div', { class: 'sa-mon-moves', text: [runs, r.moves.length ? 'Moves: ' + names(r.moves) : '', r.tera.length ? 'Tera: ' + names(r.tera) : ''].filter(Boolean).join(' | ') })
			: h('div', { class: 'sa-sub', text: 'No team sheet seen for this one. Moves shown are only what it used.' }),
		r.utility.length ? h('div', { class: 'sa-row', style: 'margin-top:4px;flex-wrap:wrap' }, r.utility.map(u => chip(u.move, { title: u.why }))) : null,
	);
}

function rivalPanel(c) {
	const ui = c.state.ui;
	const input = h('input', { type: 'text', placeholder: 'Opponent username', 'aria-label': 'Opponent username', value: ui.rival || '' });
	const go = () => {
		ui.rival = input.value.trim();
		c.actions.render();
	};
	input.addEventListener('keydown', e => e.key === 'Enter' && (e.preventDefault(), go()));
	const res = ui.rival ? rivalHistory(c.all, ui.rival) : null;
	return h(
		'div',
		{ class: 'sa-card' },
		h('b', { text: 'Played them before?' }),
		h('div', { class: 'sa-row', style: 'margin-top:4px' }, input, btn('Look up', go)),
		ui.rival && !res ? h('div', { class: 'sa-sub', text: `No games against ${ui.rival} yet.` }) : null,
		res
			? [
				h('div', { class: 'sa-sub', style: 'margin-top:6px', text: `${res.name}: ${res.record.w}-${res.record.l} in ${res.games.length} game${res.games.length === 1 ? '' : 's'}` }),
				...res.games.slice(0, 8).map(g => h('div', { class: 'sa-mini' }, resultBadge(g.result), h('span', { class: 'sa-grow sa-sub', text: `${fmtDate(g.ts)} · ${shortFormat(g.format)}` }), btn('Open', () => c.actions.openGame(g.roomid), { class: 'sa-small' }))),
			]
			: null,
	);
}

export function renderThreats(c) {
	if (!c.all.length) return emptyState('No games yet', 'Play a few VGC games. Once you have lost some, this page shows which opposing Pokemon and moves beat you.');
	const profiles = threatProfiles(c.games, { minN: c.minMatchup });
	const moves = lossMoves(c.games);
	return h(
		'div',
		{},
		h('div', { class: 'sa-note', text: 'This page looks at your losses and asks what the other side kept doing. It gets better with open team sheets and more games.' }),
		h('h3', { class: 'sa-h3' }, 'Moves that keep showing up when you lose', h('span', { class: 'sa-h3-sub', text: 'needs 3+ losses' })),
		moves.length
			? h('div', { class: 'sa-card' }, moves.map(m => h('div', { class: 'sa-mini' },
				h('span', { class: 'sa-grow' }, h('b', { text: m.move }), m.note ? h('span', { class: 'sa-sub', text: ' - ' + m.note }) : null),
				h('span', { class: 'sa-sub', text: `${Math.round(m.lossPct * 100)}% of losses vs ${Math.round(m.winPct * 100)}% of wins` }))))
			: h('div', { class: 'sa-sub', text: 'Nothing stands out yet. This needs at least 3 losses and a move that shows up much more in them than in your wins.' }),
		h('h3', { class: 'sa-h3' }, 'Pokemon that beat you', h('span', { class: 'sa-h3-sub' }, tip('faded', 'low n'), ` = fewer than ${c.minMatchup} games`)),
		profiles.length ? h('ul', { class: 'sa-list' }, profiles.map(r => profileCard(r, c.minMatchup))) : h('div', { class: 'sa-sub', text: `No opposing Pokemon has beaten you ${c.minMatchup} or more times yet.` }),
		h('h3', { class: 'sa-h3', text: 'Opponent history' }),
		rivalPanel(c),
	);
}
