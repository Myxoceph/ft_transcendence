import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { i18n } from '../core/i18n.js';
import { Scoreboard } from '../components/Scoreboard.js';
import { Button } from '../components/Button.js';
import { getToken } from '../utils/api.js';
import { ChatService } from '../utils/ChatService.js';
import { isMobile } from '../game/engine/ui/TouchControls.js';
import { escapeHtml } from '../utils/dom.js';

export class GameScreen {
	private router: Router;
	private element: HTMLDivElement;
	private canvas: HTMLCanvasElement | null = null;
	private scoreboard: Scoreboard | null = null;
	private isPaused = false;
	private pauseOverlay: HTMLDivElement | null = null;
	private matchmakingOverlay: HTMLDivElement | null = null;
	private countdownOverlay: HTMLDivElement | null = null;
	private victoryOverlay: HTMLDivElement | null = null;
	private keyHandler: ((e: KeyboardEvent) => void) | null = null;
	private pongScoreHandler: ((e: Event) => void) | null = null;
	private pongGameOverHandler: ((e: Event) => void) | null = null;
	private pongCountdownHandler: ((e: Event) => void) | null = null;
	private onlineWaitingHandler: ((e: Event) => void) | null = null;
	private onlineMatchFoundHandler: ((e: Event) => void) | null = null;
	private onlineOpponentLeftHandler: ((e: Event) => void) | null = null;
	private onlineErrorHandler: ((e: Event) => void) | null = null;
	private onlineBothReadyHandler: ((e: Event) => void) | null = null;
	private unsubPause: (() => void) | null = null;
	private startOverlay: HTMLDivElement | null = null;
	private spaceStartHandler: ((e: KeyboardEvent) => void) | null = null;
	private onlineMatchInfoHandler: ((e: Event) => void) | null = null;
	private onlineOpponentId: number | null = null;
	private onlineRematchRequestedHandler: ((e: Event) => void) | null = null;
	private onlineInviteRestartHandler: ((e: Event) => void) | null = null;
	private gameHasEnded = false;
	private wasInviteGame = false;

	constructor(router: Router) {
		this.router = router;
		this.element = document.createElement('div');
	}

	mount(container: HTMLElement): void {
		this.onlineOpponentId = null;
		this.gameHasEnded = false;
		this.wasInviteGame = !!state.get('inviteRoomId');

		this.element.innerHTML = '';
		this.element.className = [
			'relative',
			'w-full',
			'h-full',
			'flex',
			'flex-col',
			'bg-[#0d0717]',
		].join(' ');

		this.scoreboard = new Scoreboard();
		const mode = state.get('gameMode');
		state.resetScore();

		this.element.appendChild(this.scoreboard.render());

		const gameArea = document.createElement('div');
		gameArea.id = 'game-container';
		gameArea.className = [
			'relative',
			'flex-1',
			'flex',
			'items-center',
			'justify-center',
			'overflow-hidden',
			'bg-black',
			'crt-screen',
		].join(' ');

		this.canvas = document.createElement('canvas');
		this.canvas.id = 'gameCanvas';
		if (isMobile()) {
			// Mobilde arena oranını koru (top-down: 12:20 = 3:5)
			this.canvas.className = 'max-w-full max-h-full block';
			this.canvas.style.aspectRatio = '3 / 5';
		} else {
			this.canvas.className = 'w-full h-full block';
		}
		this.canvas.setAttribute('aria-label', i18n.t('game_canvas_label'));
		gameArea.appendChild(this.canvas);

		this.pauseOverlay = this.buildPauseOverlay();
		gameArea.appendChild(this.pauseOverlay);

		if (mode === 'online') {
			const isInvite = !!state.get('inviteRoomId');
			this.matchmakingOverlay = this.buildMatchmakingOverlay(isInvite);
			if (isInvite) this.matchmakingOverlay.classList.remove('hidden');
			gameArea.appendChild(this.matchmakingOverlay);
		}

		this.countdownOverlay = this.buildCountdownOverlay();
		gameArea.appendChild(this.countdownOverlay);

		this.element.appendChild(gameArea);

		this.element.appendChild(this.buildControlsBar());

		container.appendChild(this.element);

		this.attachListeners();

		if (mode === 'local') {
			this.showStartOverlay();
		} else {
			this.dispatchGameStart();
		}
	}

	unmount(): void {
		this.hideStartOverlay();
		const isOnlineTournament = !!state.get('onlineTournament');
		if (this.gameHasEnded && this.onlineOpponentId !== null && !isOnlineTournament) {
			ChatService.sendPongLeave(this.onlineOpponentId);
		}
		this.detachListeners();
		this.scoreboard?.destroy();
		window.dispatchEvent(new CustomEvent('pong:stop'));
		this.canvas = null;
		this.element.remove();
		if (state.get('gameMode') === 'online') {
			ChatService.connect();
		}
	}

	private showStartOverlay(): void {
		this.startOverlay?.remove();
		this.startOverlay = this.buildStartOverlay();
		const container = this.element.querySelector('#game-container');
		if (container) container.appendChild(this.startOverlay);

		if (isMobile()) {
			// Mobil: overlay'a dokunarak başlat
			this.startOverlay.addEventListener('touchstart', (e: Event) => {
				e.preventDefault();
				this.hideStartOverlay();
				this.dispatchGameStart();
			}, { passive: false, once: true });
		} else {
			this.spaceStartHandler = (e: KeyboardEvent) => {
				if (e.code === 'Space') {
					e.preventDefault();
					this.hideStartOverlay();
					this.dispatchGameStart();
				}
			};
			window.addEventListener('keydown', this.spaceStartHandler);
		}
	}

	private hideStartOverlay(): void {
		if (this.spaceStartHandler) {
			window.removeEventListener('keydown', this.spaceStartHandler);
			this.spaceStartHandler = null;
		}
		this.startOverlay?.remove();
		this.startOverlay = null;
	}

	private buildStartOverlay(): HTMLDivElement {
		const overlay = document.createElement('div');
		overlay.className = [
			'absolute',
			'inset-0',
			'flex',
			'flex-col',
			'items-center',
			'justify-center',
			'bg-black/90',
			'z-30',
		].join(' ');

		const title = document.createElement('div');
		title.className =
			'font-pixel text-2xl text-purple-300 tracking-widest mb-4 neon-glow-text animate-pulse';
		title.textContent = i18n.t('game_ready');
		overlay.appendChild(title);

		const hint = document.createElement('div');
		hint.className = 'font-pixel text-sm text-purple-500 tracking-widest';
		hint.textContent = isMobile() ? i18n.t('game_tap_start') : i18n.t('game_press_space');
		overlay.appendChild(hint);

		return overlay;
	}

	private dispatchGameStart(): void {
		const mode = state.get('gameMode');
		const score = state.get('score');

		if (mode === 'online') {
			ChatService.disconnect();

			const playerName = state.get('authUser')?.username ?? 'Player';
			const token = getToken() ?? '';
			const inviteRoomId = state.get('inviteRoomId') ?? undefined;
			state.set('inviteRoomId', null);
			window.dispatchEvent(
				new CustomEvent('pong:start', {
					detail: { mode: 'online', playerName, token, inviteRoomId },
				})
			);
		} else {
			window.dispatchEvent(
				new CustomEvent('pong:start', {
					detail: {
						mode,
						player1: score.player1Name,
						player2: score.player2Name,
						settings: state.get('settings'),
					},
				})
			);
		}
	}

	private attachListeners(): void {
		this.keyHandler = this.handleKey.bind(this);
		window.addEventListener('keydown', this.keyHandler);

		this.pongScoreHandler = (e: Event) => {
			const { player, score } = (e as CustomEvent<{ player: 1 | 2; score: number }>).detail;
			state.merge('score', player === 1 ? { player1: score } : { player2: score });
		};
		window.addEventListener('pong:score', this.pongScoreHandler);

		this.pongGameOverHandler = (e: Event) => {
			const { winner } = (e as CustomEvent<{ winner: string }>).detail;
			this.gameHasEnded = true;
			this.matchmakingOverlay?.remove();
			ChatService.connect();
			this.showVictoryScreen(winner);
		};
		window.addEventListener('pong:gameOver', this.pongGameOverHandler);

		this.pongCountdownHandler = (e: Event) => {
			const { countdown } = (e as CustomEvent<{ countdown: number }>).detail;
			if (!this.countdownOverlay) return;
			const textEl = this.countdownOverlay.querySelector('#countdown-text') as HTMLElement | null;
			if (countdown > 0) {
				this.countdownOverlay.classList.remove('hidden');
				if (textEl) textEl.textContent = String(countdown);
			} else {
				this.countdownOverlay.classList.add('hidden');
			}
		};
		window.addEventListener('pong:countdown', this.pongCountdownHandler);

		this.onlineMatchInfoHandler = (e: Event) => {
			const { opponentId } = (e as CustomEvent<{ opponentId: number | null }>).detail;
			if (opponentId) this.onlineOpponentId = opponentId;
		};
		window.addEventListener('pong:online:matchFound', this.onlineMatchInfoHandler);

		this.onlineWaitingHandler = () => {
			if (this.matchmakingOverlay) this.matchmakingOverlay.classList.remove('hidden');
		};
		window.addEventListener('pong:online:waiting', this.onlineWaitingHandler);

		this.onlineMatchFoundHandler = (e: Event) => {
			const { playerNumber, opponentName } = (
				e as CustomEvent<{ playerNumber: 1 | 2; opponentName: string }>
			).detail;
			const myName = state.get('authUser')?.username?.toUpperCase() ?? 'YOU';
			if (playerNumber === 1) {
				state.merge('score', { player1Name: myName, player2Name: opponentName.toUpperCase() });
			} else {
				state.merge('score', { player1Name: opponentName.toUpperCase(), player2Name: myName });
			}
			if (this.matchmakingOverlay) {
				this.matchmakingOverlay.innerHTML = '';
				this.matchmakingOverlay.classList.remove('hidden');

				const vs = document.createElement('div');
				vs.className = 'font-pixel text-lg text-purple-300 tracking-widest mb-2';
				vs.textContent = `${i18n.t('tournament_vs')} ${opponentName.toUpperCase()}`;
				this.matchmakingOverlay.appendChild(vs);

				const ready = document.createElement('div');
				ready.className =
					'font-pixel text-2xl text-purple-200 tracking-widest mb-4 neon-glow-text animate-pulse';
				ready.textContent = i18n.t('game_ready');
				this.matchmakingOverlay.appendChild(ready);

				const hint = document.createElement('div');
				hint.className = 'font-pixel text-sm text-purple-500 tracking-widest';
				hint.textContent = isMobile() ? i18n.t('game_tap_start') : i18n.t('game_press_space');
				this.matchmakingOverlay.appendChild(hint);

				const doReady = () => {
					if (this.spaceStartHandler) {
						window.removeEventListener('keydown', this.spaceStartHandler);
						this.spaceStartHandler = null;
					}
					window.dispatchEvent(new CustomEvent('pong:online:playerReady'));
					if (this.matchmakingOverlay) {
						this.matchmakingOverlay.innerHTML = '';
						const spinner = document.createElement('div');
						spinner.className =
							'w-12 h-12 border-4 border-purple-700 border-t-purple-300 rounded-full animate-spin mb-6';
						this.matchmakingOverlay.appendChild(spinner);
						const waiting = document.createElement('div');
						waiting.className = 'font-pixel text-lg text-purple-300 tracking-widest';
						waiting.textContent = i18n.t('game_waiting_opponent');
						this.matchmakingOverlay.appendChild(waiting);
					}
				};

				if (isMobile()) {
					this.matchmakingOverlay.addEventListener('touchstart', (ev: Event) => {
						ev.preventDefault();
						doReady();
					}, { passive: false, once: true });
				} else {
					this.spaceStartHandler = (ev: KeyboardEvent) => {
						if (ev.code === 'Space') {
							ev.preventDefault();
							doReady();
						}
					};
					window.addEventListener('keydown', this.spaceStartHandler);
				}
			}
		};
		window.addEventListener('pong:online:matchFound', this.onlineMatchFoundHandler);

		this.onlineOpponentLeftHandler = () => {
			if (this.gameHasEnded) return;
			this.onlineOpponentId = null;
			this.showOnlineDisconnectOverlay(i18n.t('game_opponent_disconnected'));
		};
		window.addEventListener('pong:online:opponentLeft', this.onlineOpponentLeftHandler);

		this.onlineErrorHandler = (e: Event) => {
			const { message } = (e as CustomEvent<{ message: string }>).detail;
			this.showOnlineDisconnectOverlay(message ?? 'CONNECTION ERROR');
		};
		window.addEventListener('pong:online:error', this.onlineErrorHandler);

		this.onlineBothReadyHandler = () => {
			this.matchmakingOverlay?.classList.add('hidden');
		};
		window.addEventListener('pong:online:bothReady', this.onlineBothReadyHandler);

		this.onlineRematchRequestedHandler = () => {
			const btnEl = this.element.querySelector('.rematch-request-btn') as HTMLButtonElement | null;
			if (btnEl && !btnEl.disabled) {
				btnEl.textContent = i18n.t('game_opponent_wants_rematch');
				btnEl.classList.add('animate-pulse');
			}
		};
		window.addEventListener('pong:online:rematchRequested', this.onlineRematchRequestedHandler);

		this.onlineInviteRestartHandler = (e: Event) => {
			const { roomId } = (e as CustomEvent<{ roomId: string }>).detail;
			this.victoryOverlay?.remove();
			this.victoryOverlay = null;
			this.gameHasEnded = false;
			this.wasInviteGame = true;
			this.onlineOpponentId = null;
			state.set('inviteRoomId', roomId);
			const container = this.element.querySelector('#game-container');
			if (container) {
				this.matchmakingOverlay?.remove();
				this.matchmakingOverlay = this.buildMatchmakingOverlay(true);
				this.matchmakingOverlay.classList.remove('hidden');
				container.appendChild(this.matchmakingOverlay);
			}
			this.dispatchGameStart();
		};
		window.addEventListener('pong:online:inviteRestart', this.onlineInviteRestartHandler);

		this.unsubPause = state.on('isPaused', (paused) => {
			if (paused) this.showPause();
			else this.hidePause();
		});
	}

	private detachListeners(): void {
		if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
		if (this.pongScoreHandler) window.removeEventListener('pong:score', this.pongScoreHandler);
		if (this.pongGameOverHandler)
			window.removeEventListener('pong:gameOver', this.pongGameOverHandler);
		if (this.pongCountdownHandler)
			window.removeEventListener('pong:countdown', this.pongCountdownHandler);
		if (this.onlineWaitingHandler)
			window.removeEventListener('pong:online:waiting', this.onlineWaitingHandler);
		if (this.onlineMatchFoundHandler)
			window.removeEventListener('pong:online:matchFound', this.onlineMatchFoundHandler);
		if (this.onlineMatchInfoHandler)
			window.removeEventListener('pong:online:matchFound', this.onlineMatchInfoHandler);
		if (this.onlineOpponentLeftHandler)
			window.removeEventListener('pong:online:opponentLeft', this.onlineOpponentLeftHandler);
		if (this.onlineErrorHandler)
			window.removeEventListener('pong:online:error', this.onlineErrorHandler);
		if (this.onlineBothReadyHandler)
			window.removeEventListener('pong:online:bothReady', this.onlineBothReadyHandler);
		if (this.onlineRematchRequestedHandler)
			window.removeEventListener(
				'pong:online:rematchRequested',
				this.onlineRematchRequestedHandler
			);
		if (this.onlineInviteRestartHandler)
			window.removeEventListener('pong:online:inviteRestart', this.onlineInviteRestartHandler);
		this.unsubPause?.();
		if (this.spaceStartHandler) window.removeEventListener('keydown', this.spaceStartHandler);
	}

	private handleKey(e: KeyboardEvent): void {
		if (e.key === 'Escape') {
			e.preventDefault();
			this.togglePause();
		}
		if (e.key.toLowerCase() === 'p') {
			e.preventDefault();
			this.togglePause();
		}
	}

	private togglePause(): void {
		const paused = !state.get('isPaused');
		state.set('isPaused', paused);
		window.dispatchEvent(new CustomEvent(paused ? 'pong:pause' : 'pong:resume'));
	}

	private showPause(): void {
		if (this.pauseOverlay) {
			this.pauseOverlay.classList.remove('hidden');
			this.canvas?.classList.add('blur-sm');
		}
	}

	private hidePause(): void {
		if (this.pauseOverlay) {
			this.pauseOverlay.classList.add('hidden');
			this.canvas?.classList.remove('blur-sm');
		}
	}

	showVictoryScreen(winner: string): void {
		this.victoryOverlay?.remove();
		const tournamentMatch = state.get('tournamentMatch');
		this.victoryOverlay = this.buildVictoryOverlay(winner, !!tournamentMatch);
		const container = this.element.querySelector('#game-container');
		if (container) container.appendChild(this.victoryOverlay);

		if (tournamentMatch) {
			state.set('tournamentMatch', null);
		}
	}

	private buildPauseOverlay(): HTMLDivElement {
		const overlay = document.createElement('div');
		overlay.className = [
			'hidden',
			'absolute',
			'inset-0',
			'flex',
			'flex-col',
			'items-center',
			'justify-center',
			'bg-black/70',
			'backdrop-blur-sm',
			'z-20',
		].join(' ');

		const title = document.createElement('div');
		title.className = 'font-pixel text-2xl text-purple-300 tracking-widest mb-8 neon-glow-text';
		title.textContent = i18n.t('game_paused');
		overlay.appendChild(title);

		const resumeBtn = new Button({
			text: i18n.t('game_resume'),
			shortcut: '[P]',
			onClick: () => this.togglePause(),
			variant: 'primary',
		});
		overlay.appendChild(resumeBtn.render());

		const gap = document.createElement('div');
		gap.className = 'h-3';
		overlay.appendChild(gap);

		const menuBtn = new Button({
			text: i18n.t('game_main_menu'),
			shortcut: '[ESC]',
			onClick: () => {
				state.set('isPaused', false);
				window.dispatchEvent(new CustomEvent('pong:stop'));
				this.router.navigate('/menu');
			},
			variant: 'secondary',
		});
		overlay.appendChild(menuBtn.render());

		return overlay;
	}

	private buildCountdownOverlay(): HTMLDivElement {
		const overlay = document.createElement('div');
		overlay.className = [
			'hidden',
			'absolute',
			'inset-0',
			'flex',
			'items-center',
			'justify-center',
			'pointer-events-none',
			'z-10',
		].join(' ');

		const text = document.createElement('div');
		text.id = 'countdown-text';
		text.className = 'font-pixel text-8xl text-white neon-glow-text select-none';
		overlay.appendChild(text);

		return overlay;
	}

	private buildVictoryOverlay(winner: string, isTournamentOnline = false): HTMLDivElement {
		const overlay = document.createElement('div');
		overlay.className = [
			'absolute',
			'inset-0',
			'flex',
			'flex-col',
			'items-center',
			'justify-center',
			'bg-black/80',
			'backdrop-blur-sm',
			'z-20',
			'animate-fadeIn',
		].join(' ');

		const text = document.createElement('div');
		text.className = [
			'font-pixel',
			'text-xl',
			'text-yellow-300',
			'tracking-widest',
			'mb-2',
			'neon-glow-text',
		].join(' ');
		text.textContent = i18n.t('game_over');
		overlay.appendChild(text);

		const winnerText = document.createElement('div');
		winnerText.className = 'font-pixel text-sm text-purple-200 tracking-widest mb-8';
		winnerText.textContent = `${winner.toUpperCase()} ${i18n.t('game_wins')}`;
		overlay.appendChild(winnerText);

		if (isTournamentOnline) {
			const backBtn = new Button({
				text: i18n.t('game_back_tournament'),
				onClick: () => {
					overlay.remove();
					state.set('isPaused', false);
					this.router.navigate('/tournament/online');
				},
				variant: 'primary',
			});
			overlay.appendChild(backBtn.render());
		} else {
			if (!this.wasInviteGame) {
				const rematchBtn = new Button({
					text: i18n.t('game_rematch'),
					onClick: () => {
						overlay.remove();
						state.set('isPaused', false);
						state.resetScore();
						if (state.get('gameMode') === 'local') {
							this.showStartOverlay();
						} else {
							this.matchmakingOverlay = this.buildMatchmakingOverlay();
							const container = this.element.querySelector('#game-container');
							if (container) container.appendChild(this.matchmakingOverlay);
							this.gameHasEnded = false;
							this.onlineOpponentId = null;
							this.dispatchGameStart();
						}
					},
					variant: 'primary',
				});
				overlay.appendChild(rematchBtn.render());

				const gap = document.createElement('div');
				gap.className = 'h-3';
				overlay.appendChild(gap);
			} else if (this.onlineOpponentId !== null) {
				const opponentId = this.onlineOpponentId;
				const rematchBtn = new Button({
					text: i18n.t('game_rematch'),
					onClick: () => {
						ChatService.sendPongRematchRequest(opponentId);
						const btnEl = overlay.querySelector('.rematch-request-btn') as HTMLButtonElement | null;
						if (btnEl) {
							btnEl.textContent = i18n.t('game_waiting_opponent');
							btnEl.disabled = true;
						}
					},
					variant: 'primary',
				});
				const rematchEl = rematchBtn.render();
				rematchEl.classList.add('rematch-request-btn');
				overlay.appendChild(rematchEl);

				const gap = document.createElement('div');
				gap.className = 'h-3';
				overlay.appendChild(gap);
			}

			const menuBtn = new Button({
				text: i18n.t('game_main_menu'),
				onClick: () => {
					overlay.remove();
					this.router.navigate('/menu');
				},
				variant: 'secondary',
			});
			overlay.appendChild(menuBtn.render());
		}

		return overlay;
	}

	private buildControlsBar(): HTMLDivElement {
		const bar = document.createElement('div');

		// Mobilde klavye kontrol barını gizle
		if (isMobile()) {
			bar.style.display = 'none';
			return bar;
		}

		bar.className = [
			'flex',
			'items-center',
			'justify-between',
			'px-6',
			'py-2',
			'bg-[#0a0515]',
			'border-t-2',
			'border-purple-900',
			'text-purple-600',
			'font-mono',
			'text-xs',
		].join(' ');

		const mode = state.get('gameMode');
		if (mode === 'online') {
			bar.innerHTML = `
        <span>${i18n.t('game_online_move')}</span>
        <span class="text-purple-700">${i18n.t('game_online_disconnect')}</span>
        <span class="text-green-700">${i18n.t('game_online_status')}</span>
      `;
		} else {
			const s = state.get('settings');
			bar.innerHTML = `
        <span>${escapeHtml(s.player1Up).toUpperCase()}/${escapeHtml(s.player1Down).toUpperCase()} — ${i18n.t('game_p1_move')}</span>
        <span class="text-purple-700">${i18n.t('game_local_controls')}</span>
        <span>${s.player2Up === 'ArrowUp' ? '↑' : escapeHtml(s.player2Up)}/${s.player2Down === 'ArrowDown' ? '↓' : escapeHtml(s.player2Down)} — ${i18n.t('game_p2_move')}</span>
      `;
		}

		return bar;
	}

	private buildMatchmakingOverlay(isInvite = false): HTMLDivElement {
		const overlay = document.createElement('div');
		overlay.className = [
			'hidden',
			'absolute',
			'inset-0',
			'flex',
			'flex-col',
			'items-center',
			'justify-center',
			'bg-black/85',
			'backdrop-blur-sm',
			'z-30',
		].join(' ');

		if (!isInvite) {
			const spinner = document.createElement('div');
			spinner.className =
				'w-12 h-12 border-4 border-purple-700 border-t-purple-300 rounded-full animate-spin mb-6';
			overlay.appendChild(spinner);
		}

		const title = document.createElement('div');
		title.className = 'font-pixel text-lg text-purple-300 tracking-widest mb-2';
		title.textContent = isInvite ? i18n.t('game_joining_match') : i18n.t('game_finding_opponent');
		overlay.appendChild(title);

		const status = document.createElement('div');
		status.className = 'font-mono text-xs text-purple-600 tracking-widest mm-status';
		status.textContent = isInvite ? i18n.t('game_connecting_room') : i18n.t('game_connecting_server');
		overlay.appendChild(status);

		if (!isInvite) {
			const cancelBtn = new Button({
				text: i18n.t('game_cancel'),
				onClick: () => {
					window.dispatchEvent(new CustomEvent('pong:stop'));
					this.router.navigate('/menu');
				},
				variant: 'secondary',
			});
			const btnWrap = document.createElement('div');
			btnWrap.className = 'mt-8';
			btnWrap.appendChild(cancelBtn.render());
			overlay.appendChild(btnWrap);
		}

		return overlay;
	}

	private showOnlineDisconnectOverlay(message: string): void {
		const overlay = document.createElement('div');
		overlay.className = [
			'absolute',
			'inset-0',
			'flex',
			'flex-col',
			'items-center',
			'justify-center',
			'bg-black/85',
			'backdrop-blur-sm',
			'z-30',
		].join(' ');

		const icon = document.createElement('div');
		icon.className = 'font-pixel text-4xl text-red-400 mb-4';
		icon.textContent = '✗';
		overlay.appendChild(icon);

		const msg = document.createElement('div');
		msg.className = 'font-pixel text-sm text-red-300 tracking-widest mb-8';
		msg.textContent = message;
		overlay.appendChild(msg);

		const isOnlineTournament = !!state.get('onlineTournament');
		if (isOnlineTournament) {
			const tourBtn = new Button({
				text: i18n.t('game_back_tournament_btn'),
				onClick: () => {
					overlay.remove();
					state.set('isPaused', false);
					state.set('tournamentMatch', null);
					this.router.navigate('/tournament/online');
				},
				variant: 'primary',
			});
			overlay.appendChild(tourBtn.render());
		}

		const menuBtn = new Button({
			text: i18n.t('game_main_menu'),
			onClick: () => {
				overlay.remove();
				window.dispatchEvent(new CustomEvent('pong:stop'));
				this.router.navigate('/menu');
			},
			variant: isOnlineTournament ? 'secondary' : 'primary',
		});
		overlay.appendChild(menuBtn.render());

		const container = this.element.querySelector('#game-container');
		if (container) container.appendChild(overlay);
	}
}
