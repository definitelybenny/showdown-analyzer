// Guide: how to read the Analyzer, plus the glossary. Static content, no data needed.
import { h } from '../components.js';
import { GLOSSARY, READING_TIPS } from '../glossary.js';

export function renderGuide() {
	return h(
		'div',
		{},
		h('h3', { class: 'sa-h3', text: 'Getting started' }),
		h('ol', {}, [
			'Play VGC games on Showdown while logged in. They are saved automatically.',
			'After a loss, open it in Games, look at what they brought, tick Reviewed and add a note.',
			'After about 10 games, check Usage and Matchups for patterns.',
		].map(t => h('li', { text: t }))),
		h('h3', { class: 'sa-h3', text: 'How to read the numbers' }),
		h('ul', {}, READING_TIPS.map(([a, b]) => h('li', {}, h('b', { text: a + '. ' }), b))),
		h('h3', { class: 'sa-h3', text: 'Glossary' }),
		h('dl', { class: 'sa-glossary' }, GLOSSARY.map(([, term, def]) => [h('dt', { text: term }), h('dd', { text: def })])),
	);
}
