/**
 * TouchControls.ts
 * Mobil cihazlar için dokunmatik kontrol butonları.
 * Oyun canvas'ı üzerinde HTML overlay olarak sol/sağ butonlar oluşturur.
 * Butonlara dokunulduğunda sentetik KeyboardEvent dispatch eder.
 */

// ─── Mobil algılama ────────────────────────────────────────────────────────────

export function isMobile(): boolean {
	return (
		('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
		window.innerWidth <= 1024
	);
}

// ─── Buton satır konfigürasyonu ────────────────────────────────────────────────

export interface TouchRowConfig {
	leftKey: string;    // event.key — sol buton basıldığında
	leftCode: string;   // event.code
	rightKey: string;   // event.key — sağ buton basıldığında
	rightCode: string;  // event.code
}

interface RowEntry {
	position: 'top' | 'bottom';
	config: TouchRowConfig;
}

// ─── TouchControls ─────────────────────────────────────────────────────────────

export class TouchControls {
	private overlay: HTMLDivElement | null = null;
	private activeKeys = new Map<string, boolean>();

	constructor(private rows: RowEntry[]) {}

	mount(container: HTMLElement): void {
		this.overlay = document.createElement('div');
		Object.assign(this.overlay.style, {
			position: 'absolute',
			inset: '0',
			pointerEvents: 'none',
			zIndex: '15',
			display: 'flex',
			flexDirection: 'column',
			justifyContent: 'space-between',
			padding: '16px 8px',
		});

		// Satırları sırala: top önce, bottom sonra
		const sorted = [...this.rows].sort((a, b) =>
			a.position === 'top' ? -1 : b.position === 'top' ? 1 : 0
		);

		// Eğer sadece bottom varsa üstte spacer ekle
		if (sorted.length === 1 && sorted[0].position === 'bottom') {
			const spacer = document.createElement('div');
			spacer.style.flex = '1';
			this.overlay.appendChild(spacer);
		}

		for (const row of sorted) {
			this.overlay.appendChild(this.createButtonRow(row.config));
			// İki satır arasında spacer
			if (sorted.indexOf(row) < sorted.length - 1) {
				const spacer = document.createElement('div');
				spacer.style.flex = '1';
				this.overlay.appendChild(spacer);
			}
		}

		container.appendChild(this.overlay);
	}

	private createButtonRow(config: TouchRowConfig): HTMLDivElement {
		const row = document.createElement('div');
		Object.assign(row.style, {
			display: 'flex',
			justifyContent: 'space-between',
			alignItems: 'center',
			pointerEvents: 'auto',
			padding: '0 16px',
		});

		const leftBtn = this.createButton('◀', config.leftKey, config.leftCode);
		const rightBtn = this.createButton('▶', config.rightKey, config.rightCode);

		row.appendChild(leftBtn);
		row.appendChild(rightBtn);

		return row;
	}

	private createButton(label: string, key: string, code: string): HTMLDivElement {
		const btn = document.createElement('div');
		Object.assign(btn.style, {
			width: '72px',
			height: '72px',
			borderRadius: '50%',
			background: 'rgba(128, 0, 255, 0.25)',
			border: '2px solid rgba(128, 0, 255, 0.5)',
			display: 'flex',
			alignItems: 'center',
			justifyContent: 'center',
			fontSize: '28px',
			color: 'rgba(200, 160, 255, 0.8)',
			userSelect: 'none',
			touchAction: 'none',
			transition: 'background 0.1s, transform 0.1s',
		});
		(btn.style as any).webkitUserSelect = 'none';
		(btn.style as any).webkitTouchCallout = 'none';
		(btn.style as any).webkitTapHighlightColor = 'transparent';
		btn.textContent = label;

		const press = (e: Event) => {
			e.preventDefault();
			e.stopPropagation();
			btn.style.background = 'rgba(128, 0, 255, 0.55)';
			btn.style.transform = 'scale(0.9)';
			if (!this.activeKeys.has(key)) {
				window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));
				this.activeKeys.set(key, true);
			}
		};

		const release = (e: Event) => {
			e.preventDefault();
			e.stopPropagation();
			btn.style.background = 'rgba(128, 0, 255, 0.25)';
			btn.style.transform = 'scale(1)';
			if (this.activeKeys.has(key)) {
				window.dispatchEvent(new KeyboardEvent('keyup', { key, code, bubbles: true }));
				this.activeKeys.delete(key);
			}
		};

		btn.addEventListener('touchstart', press, { passive: false });
		btn.addEventListener('touchend', release, { passive: false });
		btn.addEventListener('touchcancel', release, { passive: false });
		btn.addEventListener('contextmenu', (e) => e.preventDefault());

		return btn;
	}

	dispose(): void {
		// Basılı kalan tuşları serbest bırak
		for (const [key] of this.activeKeys) {
			const code = this.keyToCode(key);
			window.dispatchEvent(new KeyboardEvent('keyup', { key, code, bubbles: true }));
		}
		this.activeKeys.clear();
		this.overlay?.remove();
		this.overlay = null;
	}

	private keyToCode(key: string): string {
		if (key.length === 1 && /[a-zA-Z]/.test(key)) return `Key${key.toUpperCase()}`;
		if (key === ' ') return 'Space';
		if (/^\d$/.test(key)) return `Digit${key}`;
		return key;
	}
}
