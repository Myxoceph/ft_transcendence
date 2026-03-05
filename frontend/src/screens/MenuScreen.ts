import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { Button } from '../components/Button.js';
import { animLoop } from '../utils/dom.js';
import { clearToken, BASE_URL, apiGetUnreadCount, apiGetFriendRequests } from '../utils/api.js';
import { i18n } from '../core/i18n.js';

export class MenuScreen {
	private router: Router;
	private element: HTMLDivElement;
	private cancelAnim: (() => void) | null = null;
	private keyHandler: ((e: KeyboardEvent) => void) | null = null;
	_unsubUnread: (() => void) | null = null;
	_unsubPending: (() => void) | null = null;
	private _unsubI18n: (() => void) | null = null;
	private _container: HTMLElement | null = null;
	private stars: Star[] = [];
	private canvas: HTMLCanvasElement | null = null;
	private _inPlay = false;
	private _menuEl: HTMLDivElement | null = null;

	constructor(router: Router) {
		this.router = router;
		this.element = document.createElement('div');
	}

	mount(container: HTMLElement): void {
		this._unsubI18n?.();
		this._unsubI18n = null;
		this._container = container;
		this.element.innerHTML = '';
		this.element.className = [
			'relative',
			'w-full',
			'h-full',
			'flex',
			'flex-col',
			'items-center',
			'justify-center',
			'overflow-hidden',
			'bg-[#1F1135]',
		].join(' ');

		this.canvas = document.createElement('canvas');
		this.canvas.className = 'absolute inset-0 w-full h-full pointer-events-none';
		this.element.appendChild(this.canvas);
		this.initStars();

		const content = document.createElement('div');
		content.className = [
			'relative z-10',
			'flex',
			'flex-col',
			'items-center',
			'gap-8',
			'w-full',
			'max-w-xl',
			'px-6',
		].join(' ');

		content.appendChild(this.buildLogo());

		const subtitle = document.createElement('p');
		subtitle.className =
			'font-mono text-xs text-purple-500 tracking-[0.5em] uppercase animate-pulse';
		subtitle.textContent = i18n.t('menu_insert_coin');
		content.appendChild(subtitle);

		const menu = document.createElement('div');
		menu.className = 'flex flex-col gap-3 w-full mt-4';
		this._menuEl = menu;
		this._renderMenuButtons();
		content.appendChild(menu);

		const footer = document.createElement('div');
		footer.className = 'flex justify-between items-center w-full mt-8';

		const user = state.get('authUser');

		const profileWidget = document.createElement('button');
		profileWidget.className = [
			'flex items-center gap-2 cursor-pointer focus:outline-none group',
			'hover:opacity-80 transition-opacity duration-150',
		].join(' ');
		profileWidget.title = 'Edit Profile';
		profileWidget.addEventListener('click', () => this.router.navigate('/edit-profile'));

		const avatarEl = document.createElement('div');
		avatarEl.className = [
			'w-7 h-7 rounded-full overflow-hidden flex-shrink-0',
			'border-2 border-purple-700 group-hover:border-purple-400',
			'transition-colors duration-150',
		].join(' ');
		const avatarImg = document.createElement('img');
		avatarImg.src = user?.avatar_url
			? `${BASE_URL}${user.avatar_url}`
			: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyOCIgaGVpZ2h0PSIyOCIgdmlld0JveD0iMCAwIDI4IDI4Ij48cmVjdCB3aWR0aD0iMjgiIGhlaWdodD0iMjgiIGZpbGw9IiMzYjIxNmYiLz48Y2lyY2xlIGN4PSIxNCIgY3k9IjExIiByPSI1IiBmaWxsPSIjNmQyOGQ5Ii8+PGVsbGlwc2UgY3g9IjE0IiBjeT0iMjIiIHJ4PSI4IiByeT0iNSIgZmlsbD0iIzZkMjhkOSIvPjwvc3ZnPg==';
		avatarImg.alt = 'avatar';
		avatarImg.className = 'w-full h-full object-cover';
		avatarImg.onerror = () => {
			avatarImg.src =
				'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyOCIgaGVpZ2h0PSIyOCIgdmlld0JveD0iMCAwIDI4IDI4Ij48cmVjdCB3aWR0aD0iMjgiIGhlaWdodD0iMjgiIGZpbGw9IiMzYjIxNmYiLz48Y2lyY2xlIGN4PSIxNCIgY3k9IjExIiByPSI1IiBmaWxsPSIjNmQyOGQ5Ii8+PGVsbGlwc2UgY3g9IjE0IiBjeT0iMjIiIHJ4PSI4IiByeT0iNSIgZmlsbD0iIzZkMjhkOSIvPjwvc3ZnPg==';
		};
		avatarEl.appendChild(avatarImg);

		const nameEl = document.createElement('span');
		nameEl.className =
			'font-pixel text-[8px] text-purple-400 group-hover:text-purple-200 truncate max-w-[120px] transition-colors duration-150';
		nameEl.textContent = user?.username ?? user?.email?.split('@')[0] ?? 'PLAYER';

		profileWidget.append(avatarEl, nameEl);

		const centerLabel = document.createElement('span');
		centerLabel.className = 'font-mono text-xs text-purple-800';
		centerLabel.textContent = 'FT_TRANSCENDENCE';

		const logoutBtn = document.createElement('button');
		logoutBtn.textContent = i18n.t('menu_logout');
		logoutBtn.className = [
			'font-pixel text-[8px] text-purple-700',
			'hover:text-red-400 transition-colors duration-150',
			'cursor-pointer focus:outline-none',
		].join(' ');
		logoutBtn.addEventListener('click', () => {
			clearToken();
			state.set('authUser', null);
			this.router.navigate('/auth');
		});

		footer.append(profileWidget, centerLabel, logoutBtn);
		content.appendChild(footer);

		this.element.appendChild(content);
		container.appendChild(this.element);

		this.startAnimation();

		this.keyHandler = this.handleKey.bind(this);
		window.addEventListener('keydown', this.keyHandler);

		this._unsubI18n = i18n.on(() => {
			this._unsubUnread?.();
			this._unsubUnread = null;
			this.cancelAnim?.();
			this.cancelAnim = null;
			if (this.keyHandler) {
				window.removeEventListener('keydown', this.keyHandler);
				this.keyHandler = null;
			}
			if (this._container) this.mount(this._container);
		});
	}

	unmount(): void {
		this.cancelAnim?.();
		this.cancelAnim = null;
		if (this.keyHandler) {
			window.removeEventListener('keydown', this.keyHandler);
			this.keyHandler = null;
		}
		this._unsubUnread?.();
		this._unsubUnread = null;
		this._unsubPending?.();
		this._unsubPending = null;
		this._unsubI18n?.();
		this._unsubI18n = null;
		this.element.remove();
	}

	private navigate(route: string): void {
		if (route === '/game') {
			state.set('gameMode', 'local');
			state.resetScore('PLAYER 1', 'PLAYER 2');
		} else if (route === '/game/online') {
			state.set('gameMode', 'online');
			state.resetScore();
			this.router.navigate('/game');
			return;
		}
		this.router.navigate(route);
	}

	private handleKey(e: KeyboardEvent): void {
		if (this._inPlay) {
			if (e.key === '1') this.navigate('/game');
			else if (e.key === '2') this.navigate('/game/online');
			else if (e.key === '3') this.navigate('/tournament/online');
			else if (e.key === 'Escape' || e.key === '4') {
				this._inPlay = false;
				this._renderMenuButtons();
			}
		} else {
			if (e.key === '1') {
				this._inPlay = true;
				this._renderMenuButtons();
			} else if (e.key === '2') this.navigate('/profile');
			else if (e.key === '3') this.navigate('/settings');
		}
	}

	private _renderMenuButtons(): void {
		const menu = this._menuEl;
		if (!menu) return;
		this._unsubUnread?.();
		this._unsubUnread = null;
		this._unsubPending?.();
		this._unsubPending = null;
		menu.innerHTML = '';

		if (this._inPlay) {
			// ── Back label ──────────────────────────────────────────────
			const playOpts = [
				{ shortcut: '[1]', labelKey: 'menu_local', handler: () => this.navigate('/game') },
				{ shortcut: '[2]', labelKey: 'menu_online', handler: () => this.navigate('/game/online') },
				{
					shortcut: '[3]',
					labelKey: 'menu_tournament',
					handler: () => this.navigate('/tournament/online'),
				},
			] as const;

			playOpts.forEach((opt, i) => {
				const btn = new Button({
					text: i18n.t(opt.labelKey),
					shortcut: opt.shortcut,
					onClick: opt.handler,
					fullWidth: true,
					variant: i < 2 ? 'primary' : 'secondary',
					id: `menu-play-btn-${i}`,
				});
				menu.appendChild(btn.render());
			});

			const divider = document.createElement('div');
			divider.className = 'border-t border-purple-900/50 my-1';
			menu.appendChild(divider);

			const backBtn = new Button({
				text: i18n.t('menu_back'),
				shortcut: '[ESC]',
				onClick: () => {
					this._inPlay = false;
					this._renderMenuButtons();
				},
				fullWidth: true,
				variant: 'secondary',
				id: 'menu-btn-back',
			});
			menu.appendChild(backBtn.render());
		} else {
			// ── Top-level options ─────────────────────────────────────────
			const playBtn = new Button({
				text: i18n.t('menu_play'),
				shortcut: '[1]',
				onClick: () => {
					this._inPlay = true;
					this._renderMenuButtons();
				},
				fullWidth: true,
				variant: 'primary',
				id: 'menu-btn-0',
			});
			menu.appendChild(playBtn.render());

			// Social button with unread badge
			const socialBtnEl = new Button({
				text: i18n.t('menu_chat'),
				shortcut: '[2]',
				onClick: () => this.navigate('/profile'),
				fullWidth: true,
				variant: 'secondary',
				id: 'menu-btn-1',
			}).render();
			const socialWrap = document.createElement('div');
			socialWrap.className = 'relative w-full';
			socialWrap.appendChild(socialBtnEl);
			const badge = document.createElement('span');
			badge.id = 'chat-unread-badge';
			badge.className =
				'absolute top-0 right-0 -mt-1 -mr-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-[8px] font-pixel text-white items-center justify-center hidden';
			socialWrap.appendChild(badge);
			menu.appendChild(socialWrap);

			const updateBadge = (count: number) => {
				if (count > 0) {
					badge.textContent = count > 99 ? '99+' : String(count);
					badge.classList.remove('hidden');
					badge.classList.add('flex');
				} else {
					badge.classList.add('hidden');
					badge.classList.remove('flex');
				}
			};
			apiGetUnreadCount()
				.then(({ count }) => {
					state.set('unreadCount', count);
					updateBadge(count);
				})
				.catch(() => {});
			this._unsubUnread = state.on('unreadCount', updateBadge);

			// Friend request exclamation badge
			const reqDot = document.createElement('span');
			reqDot.id = 'social-req-dot';
			reqDot.className =
				'absolute top-0 left-0 -mt-1 -ml-1 w-[14px] h-[14px] rounded-full bg-yellow-400 text-[7px] font-pixel text-black items-center justify-center hidden';
			reqDot.textContent = '!';
			socialWrap.appendChild(reqDot);
			const updateReqDot = (count: number) => {
				if (count > 0) {
					reqDot.classList.remove('hidden');
					reqDot.classList.add('flex');
				} else {
					reqDot.classList.add('hidden');
					reqDot.classList.remove('flex');
				}
			};
			updateReqDot(state.get('pendingRequestCount'));
			apiGetFriendRequests()
				.then(({ incoming }) => {
					state.set('pendingRequestCount', incoming.length);
					updateReqDot(incoming.length);
				})
				.catch(() => {});
			this._unsubPending = state.on('pendingRequestCount', updateReqDot);

			const settingsBtn = new Button({
				text: i18n.t('menu_settings'),
				shortcut: '[3]',
				onClick: () => this.navigate('/settings'),
				fullWidth: true,
				variant: 'secondary',
				id: 'menu-btn-2',
			});
			menu.appendChild(settingsBtn.render());
		}
	}

	private buildLogo(): HTMLDivElement {
		const wrap = document.createElement('div');
		wrap.className = 'text-center select-none';

		const title = document.createElement('h1');
		title.className = [
			'font-pixel',
			'text-4xl',
			'text-transparent',
			'bg-clip-text',
			'bg-gradient-to-b from-purple-300 via-purple-500 to-purple-800',
			'tracking-widest',
			'leading-loose',
			'neon-glow-text',
			'glitch',
		].join(' ');
		title.textContent = 'PONG';
		title.setAttribute('data-text', 'PONG');

		const sub = document.createElement('div');
		sub.className = 'font-pixel text-xs text-purple-500 tracking-[0.8em] mt-2';
		sub.textContent = '3000';

		wrap.appendChild(title);
		wrap.appendChild(sub);
		return wrap;
	}

	private initStars(): void {
		this.stars = Array.from(
			{ length: 120 },
			() =>
				new Star(
					Math.random() * window.innerWidth,
					Math.random() * window.innerHeight,
					Math.random() * 1.5 + 0.5,
					Math.random() * 0.8 + 0.2
				)
		);
	}

	private startAnimation(): void {
		if (!this.canvas) return;
		const ctx = this.canvas.getContext('2d');
		if (!ctx) return;

		const resize = () => {
			if (this.canvas) {
				this.canvas.width = this.element.clientWidth || window.innerWidth;
				this.canvas.height = this.element.clientHeight || window.innerHeight;
			}
		};
		resize();
		window.addEventListener('resize', resize);

		this.cancelAnim = animLoop((dt) => {
			if (!this.canvas || !ctx) return;
			ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

			for (const star of this.stars) {
				star.update(dt, this.canvas!.width, this.canvas!.height);
				star.draw(ctx);
			}
		});
	}
}

class Star {
	constructor(
		public x: number,
		public y: number,
		private speed: number,
		private opacity: number
	) {}

	update(dt: number, w: number, h: number): void {
		this.y += this.speed * (dt / 16);
		if (this.y > h) {
			this.y = 0;
			this.x = Math.random() * w;
		}
	}

	draw(ctx: CanvasRenderingContext2D): void {
		ctx.save();
		ctx.globalAlpha = this.opacity;
		ctx.fillStyle = '#c084fc';
		ctx.fillRect(Math.round(this.x), Math.round(this.y), 2, 2);
		ctx.restore();
	}
}
