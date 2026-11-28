// A small always-available "Analyzer" button that appears whenever the Analyzer tab is closed, so it can be
// reopened without reloading Showdown. Hidden while the tab is open. Safe to call with no DOM (tests).

const BTN_ID = 'sa-launcher';
const CSS = `
#${BTN_ID}{display:none}
#${BTN_ID}.sa-launch-float{position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:99999;list-style:none}
#${BTN_ID} a{cursor:pointer}
`;
// Where to put the button, best first: the client's top tab bar (classic and /beta both render a .tabbar
// with a <ul> of tabs). Falls back to a small fixed button at the top centre of the page.
const HOSTS = ['#header .tabbar.maintabbar ul', '#header .tabbar ul', '.tabbar.maintabbar ul', '.tabbar ul'];

function findHost(doc) {
	for (const sel of HOSTS) {
		const el = doc.querySelector(sel);
		if (el) return el;
	}
	return null;
}

/**
 * isOpen(): is the tab currently mounted? open(): bring it back. Returns {refresh, destroy}.
 * refresh() re-evaluates shortly after (the client removes closed rooms from the DOM asynchronously); a slow
 * poll also covers closes we get no callback for.
 */
export function startLauncher({ isOpen, open, win = globalThis, pollMs = 1000 }) {
	const doc = win.document;
	if (!doc || typeof doc.createElement !== 'function') return { refresh() {}, destroy() {} };
	let btn = null;
	let styled = false;
	const build = () => {
		if (btn) return;
		// same markup the client uses for its own tabs, so it inherits their look
		btn = doc.createElement('li');
		btn.id = BTN_ID;
		const b = doc.createElement('a');
		b.className = 'button roomtab';
		b.setAttribute('role', 'button');
		b.setAttribute('tabindex', '0');
		b.title = 'Open the Showdown Analyzer';
		const icon = doc.createElement('i');
		icon.className = 'fa fa-bar-chart';
		const label = doc.createElement('span');
		label.textContent = 'Analyzer';
		b.appendChild(icon);
		b.appendChild(doc.createTextNode(' '));
		b.appendChild(label);
		const go = e => {
			e.preventDefault();
			e.stopPropagation();
			try {
				open();
			} catch (err) {
				console.error('[Showdown Analyzer] reopen failed', err);
			}
		};
		b.addEventListener('click', go);
		b.addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && go(e));
		btn.appendChild(b);
	};
	// the client rewrites its tab bar (classic: tabbar.innerHTML), which drops our node, so re-attach every pass
	const place = () => {
		if (!doc.body) return;
		if (!styled) {
			const style = doc.createElement('style');
			style.textContent = CSS;
			doc.body.appendChild(style);
			styled = true;
		}
		build();
		const host = findHost(doc);
		const want = host || doc.body;
		btn.className = host ? '' : 'sa-launch-float';
		if (btn.parentNode !== want) want.appendChild(btn);
	};
	const apply = () => {
		place();
		if (btn) btn.style.display = isOpen() ? 'none' : displayFor(btn);
	};
	const displayFor = el => (el.className.indexOf('sa-launch-float') >= 0 ? 'block' : 'inline-block');
	const refresh = () => {
		apply();
		setTimeout(apply, 150);
	};
	const poll = typeof setInterval === 'function' ? setInterval(apply, pollMs) : null;
	if (poll && poll.unref) poll.unref();
	if (doc.body) apply();
	else doc.addEventListener('DOMContentLoaded', apply, { once: true });
	return {
		refresh,
		destroy() {
			if (poll) clearInterval(poll);
			if (btn) btn.remove();
		},
	};
}
