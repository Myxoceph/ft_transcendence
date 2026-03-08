export function escapeHtml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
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
