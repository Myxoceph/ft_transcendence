export function $<T extends HTMLElement>(selector: string, root: Document | Element = document): T {
	const el = root.querySelector<T>(selector);
	if (!el) throw new Error(`Element not found: "${selector}"`);
	return el;
}

export function $maybe<T extends HTMLElement>(
	selector: string,
	root: Document | Element = document
): T | null {
	return root.querySelector<T>(selector);
}

export function $$<T extends HTMLElement>(
	selector: string,
	root: Document | Element = document
): T[] {
	return Array.from(root.querySelectorAll<T>(selector));
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	attrs: Partial<{ [key: string]: string | boolean | null }> = {},
	...children: (HTMLElement | string)[]
): HTMLElementTagNameMap[K] {
	const el = document.createElement(tag);
	for (const [key, val] of Object.entries(attrs)) {
		if (val === null || val === undefined) continue;
		if (key === 'className') {
			el.className = String(val);
		} else if (key === 'innerHTML') {
			el.innerHTML = String(val);
		} else if (typeof val === 'boolean') {
			if (val) el.setAttribute(key, '');
		} else {
			el.setAttribute(key, String(val));
		}
	}
	for (const child of children) {
		if (typeof child === 'string') el.appendChild(document.createTextNode(child));
		else el.appendChild(child);
	}
	return el;
}

export function clearElement(el: HTMLElement): void {
	while (el.firstChild) el.removeChild(el.firstChild);
}

export function mount(target: HTMLElement, ...nodes: HTMLElement[]): void {
	clearElement(target);
	nodes.forEach((n) => target.appendChild(n));
}

export function addClasses(el: HTMLElement, ...classes: string[]): void {
	classes.flatMap((c) => c.trim().split(/\s+/)).forEach((c) => el.classList.add(c));
}

export function removeClasses(el: HTMLElement, ...classes: string[]): void {
	classes.flatMap((c) => c.trim().split(/\s+/)).forEach((c) => el.classList.remove(c));
}

export function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export function validateAlias(alias: string): string | null {
	const trimmed = alias.trim();
	if (trimmed.length < 3) return 'Minimum 3 characters';
	if (trimmed.length > 12) return 'Maximum 12 characters';
	if (!/^[a-zA-Z0-9_\-]+$/.test(trimmed)) return 'Letters, digits, _ or - only';
	return null;
}

export function debounce<T extends (...args: unknown[]) => void>(fn: T, ms: number): T {
	let timer: ReturnType<typeof setTimeout>;
	return ((...args: unknown[]) => {
		clearTimeout(timer);
		timer = setTimeout(() => fn(...args), ms);
	}) as T;
}

export function animLoop(fn: (dt: number) => void): () => void {
	let last = performance.now();
	let id: number;
	const step = (now: number) => {
		fn(now - last);
		last = now;
		id = requestAnimationFrame(step);
	};
	id = requestAnimationFrame(step);
	return () => cancelAnimationFrame(id);
}
