// A small always-available "Analyzer" button that appears whenever the Analyzer tab is closed, so it can be
// reopened without reloading Showdown. Hidden while the tab is open. Safe to call with no DOM (tests).

const BTN_ID = 'sa-launcher';
const CSS = `
#${BTN_ID}{position:fixed;left:10px;bottom:10px;z-index:99999;display:none;padding:5px 10px;cursor:pointer;
font:12px/1.2 Verdana,sans-serif;font-weight:bold;color:#fff;background:#3d6ea8;border:1px solid #2b5282;border-radius:14px;
box-shadow:0 1px 5px rgba(0,0,0,.35)}
#${BTN_ID}:hover{background:#4a80c0}
`;

/**
 * isOpen(): is the tab currently mounted? open(): bring it back. Returns {refresh, destroy}.
 * refresh() re-evaluates shortly after (the client removes closed rooms from the DOM asynchronously); a slow
 * poll also covers closes we get no callback for.
 */
export function startLauncher({ isOpen, open, win = globalThis, pollMs = 2000 }) {
	const doc = win.document;
	if (!doc || typeof doc.createElement !== 'function') return { refresh() {}, destroy() {} };
	let btn = null;
	let timer = null;
	const ensure = () => {
		if (btn || !doc.body) return;
		const style = doc.createElement('style');
		style.textContent = CSS;
		btn = doc.createElement('button');
		btn.id = BTN_ID;
		btn.type = 'button';
		btn.textContent = 'Analyzer';
		btn.title = 'Open the Showdown Analyzer';
		btn.addEventListener('click', () => {
			try {
				open();
			} catch (err) {
				console.error('[Showdown Analyzer] reopen failed', err);
			}
		});
		doc.body.appendChild(style);
		doc.body.appendChild(btn);
	};
	const apply = () => {
		ensure();
		if (btn) btn.style.display = isOpen() ? 'none' : 'block';
	};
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
