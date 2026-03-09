import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import type { OnlineTournamentState, OnlineTournamentBracketMatch } from '../core/StateManager.js';
import { ChatService } from '../utils/ChatService.js';
import { i18n } from '../core/i18n.js';
import type {
	TournamentCreatedEvent,
	TournamentInviteAcceptedSelfEvent,
	TournamentInviteDeclinedEvent,
	TournamentLobbyUpdateEvent,
	TournamentStartedEvent,
	TournamentMatchReadyEvent,
	TournamentBracketUpdateEvent,
	TournamentFinishedEvent,
	TournamentCancelledEvent,
} from '../utils/ChatService.js';
import { apiGetFriends, apiGetMyTournamentHistory } from '../utils/api.js';
import type { TournamentHistoryEntry } from '../utils/api.js';
import { escapeHtml } from '../utils/dom.js';

type Phase = 'create' | 'lobby' | 'bracket';

export class TournamentOnlineScreen {
	private router: Router;
	private element: HTMLDivElement;
	private phase: Phase = 'create';

	private _unsubCreated: (() => void) | null = null;
	private _unsubAcceptedSelf: (() => void) | null = null;
	private _unsubInviteDeclined: (() => void) | null = null;
	private _unsubLobbyUpdate: (() => void) | null = null;
	private _unsubStarted: (() => void) | null = null;
	private _unsubMatchReady: (() => void) | null = null;
	private _unsubBracketUpdate: (() => void) | null = null;
	private _unsubFinished: (() => void) | null = null;
	private _unsubCancelled: (() => void) | null = null;
	private _unsubError: (() => void) | null = null;

	private _pendingMatchReady: TournamentMatchReadyEvent | null = null;

	constructor(router: Router) {
		this.router = router;
		this.element = document.createElement('div');
	}

	mount(container: HTMLElement): void {
		this._detachListeners();

		this.element.innerHTML = '';
		this.element.className = [
			'relative',
			'w-full',
			'h-full',
			'flex',
			'flex-col',
			'bg-[#1F1135]',
			'overflow-y-auto',
		].join(' ');

		const existing = state.get('onlineTournament');
		if (existing) {
			this.phase = existing.status === 'lobby' ? 'lobby' : 'bracket';
		} else {
			this.phase = 'create';
		}

		this._pendingMatchReady = null;
		const ctx = state.get('tournamentMatch');
		if (ctx) {
			this._pendingMatchReady = {
				type: 'tournament_match_ready',
				tournamentId: ctx.tournamentId,
				matchId: ctx.matchId,
				roomId: ctx.roomId,
				opponentId: ctx.opponentId,
				opponentName: ctx.opponentName,
			};
		}

		this._attachListeners();
		this._render();
		container.appendChild(this.element);
	}

	unmount(): void {
		if (this.phase === 'lobby') {
			const tournament = state.get('onlineTournament');
			if (tournament) {
				ChatService.sendTournamentLeave(tournament.id);
				state.set('onlineTournament', null);
			}
		}
		this._detachListeners();
		this.element.innerHTML = '';
	}


	private _onWsBracketUpdate = (e: Event): void => {
		const data = (e as CustomEvent).detail;
		state.set('onlineTournament', data.tournament);
		this._clearStalePendingMatch(data.tournament);
		if (this.phase === 'bracket') this._render();
	};

	private _onWsFinished = (e: Event): void => {
		const data = (e as CustomEvent).detail;
		const existing = state.get('onlineTournament');
		if (existing && (data.tournamentId == null || data.tournamentId === existing.id)) {
			state.set('onlineTournament', {
				...existing,
				...data.tournament,
				finished: true,
				championUsername: data.championUsername,
			});
			if (this.phase === 'bracket') this._render();
		}
	};

	private _onWsMatchReady = (e: Event): void => {
		const data = (e as CustomEvent).detail;
		this._pendingMatchReady = data;
		if (this.phase === 'bracket') this._render();
	};

	private _onWsCancelled = (): void => {
		state.set('onlineTournament', null);
		this.phase = 'create';
		this._render();
	};

	private _attachListeners(): void {
		this._unsubCreated = ChatService.on<TournamentCreatedEvent>('tournament_created', (data) => {
			state.set('onlineTournament', data.tournament);
			this.phase = 'lobby';
			this._render();
		});

		this._unsubAcceptedSelf = ChatService.on<TournamentInviteAcceptedSelfEvent>(
			'tournament_invite_accepted_self',
			(data) => {
				state.set('onlineTournament', data.tournament);
				this.phase = 'lobby';
				this._render();
			}
		);

		this._unsubInviteDeclined = ChatService.on<TournamentInviteDeclinedEvent>(
			'tournament_invite_declined',
			(data) => {
				state.set('onlineTournament', data.tournament);
				if (this.phase === 'lobby') this._render();
			}
		);

		this._unsubLobbyUpdate = ChatService.on<TournamentLobbyUpdateEvent>(
			'tournament_lobby_update',
			(data) => {
				state.set('onlineTournament', data.tournament);
				if (this.phase === 'lobby') this._render();
			}
		);

		this._unsubStarted = ChatService.on<TournamentStartedEvent>('tournament_started', (data) => {
			state.set('onlineTournament', data.tournament);
			this.phase = 'bracket';
			this._render();
		});

		this._unsubMatchReady = ChatService.on<TournamentMatchReadyEvent>(
			'tournament_match_ready',
			(data) => {
				this._pendingMatchReady = data;
				if (this.phase === 'bracket') this._render();
			}
		);

		this._unsubBracketUpdate = ChatService.on<TournamentBracketUpdateEvent>(
			'tournament_bracket_update',
			(data) => {
				state.set('onlineTournament', data.tournament);
				this._clearStalePendingMatch(data.tournament);
				if (this.phase === 'bracket') this._render();
			}
		);

		this._unsubFinished = ChatService.on<TournamentFinishedEvent>(
			'tournament_finished',
			(data) => {
				const t = state.get('onlineTournament');
				if (t && data.tournamentId === t.id && this.phase === 'bracket') this._render();
			}
		);

		this._unsubCancelled = ChatService.on<TournamentCancelledEvent>(
			'tournament_cancelled',
			(_data) => {
				state.set('onlineTournament', null);
				this.phase = 'create';
				this._render();
			}
		);

		this._unsubError = ChatService.on<string>('tournament_error', (msg) => {
			this._showError(msg);
		});

		window.addEventListener('pong:ws:tournament_bracket_update', this._onWsBracketUpdate);
		window.addEventListener('pong:ws:tournament_finished', this._onWsFinished);
		window.addEventListener('pong:ws:tournament_match_ready', this._onWsMatchReady);
		window.addEventListener('pong:ws:tournament_cancelled', this._onWsCancelled);
	}

	private _detachListeners(): void {
		this._unsubCreated?.();
		this._unsubCreated = null;
		this._unsubAcceptedSelf?.();
		this._unsubAcceptedSelf = null;
		this._unsubInviteDeclined?.();
		this._unsubInviteDeclined = null;
		this._unsubLobbyUpdate?.();
		this._unsubLobbyUpdate = null;
		this._unsubStarted?.();
		this._unsubStarted = null;
		this._unsubMatchReady?.();
		this._unsubMatchReady = null;
		this._unsubBracketUpdate?.();
		this._unsubBracketUpdate = null;
		this._unsubFinished?.();
		this._unsubFinished = null;
		this._unsubCancelled?.();
		this._unsubCancelled = null;
		this._unsubError?.();
		this._unsubError = null;

		window.removeEventListener('pong:ws:tournament_bracket_update', this._onWsBracketUpdate);
		window.removeEventListener('pong:ws:tournament_finished', this._onWsFinished);
		window.removeEventListener('pong:ws:tournament_match_ready', this._onWsMatchReady);
		window.removeEventListener('pong:ws:tournament_cancelled', this._onWsCancelled);
	}

	private _clearStalePendingMatch(tournament: OnlineTournamentState): void {
		if (!this._pendingMatchReady || !tournament.bracket) return;
		const allMatches = tournament.bracket.flat();
		const match = allMatches.find((m) => m.id === this._pendingMatchReady!.matchId);
		if (match?.played) {
			this._pendingMatchReady = null;
			state.set('tournamentMatch', null);
		}
	}

	private _render(): void {
		this.element.innerHTML = '';
		if (this.phase === 'create') this._renderCreate();
		else if (this.phase === 'lobby') this._renderLobby();
		else this._renderBracket();
	}

	private _renderCreate(): void {
		const wrap = this._makeWrap();

		wrap.appendChild(
			this._makeHeader(i18n.t('tournament_create_title'), i18n.t('tournament_create_subtitle'))
		);

		const card = document.createElement('div');
		card.className = 'border-4 border-purple-700 bg-[#120820] p-5 flex flex-col gap-4';

		const nameLbl = document.createElement('label');
		nameLbl.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';
		nameLbl.textContent = i18n.t('tournament_name_label');

		const nameInput = document.createElement('input');
		nameInput.type = 'text';
		nameInput.placeholder = i18n.t('tournament_name_placeholder');
		nameInput.maxLength = 40;
		nameInput.className = this._inputClass();

		const sizeLbl = document.createElement('label');
		sizeLbl.className = 'font-pixel text-[8px] text-purple-500 tracking-widest mt-2';
		sizeLbl.textContent = i18n.t('tournament_player_slots');

		const sizeRow = document.createElement('div');
		sizeRow.className = 'flex gap-3';
		let selectedSize = 4;
		const sizeButtons: HTMLButtonElement[] = [];

		[4, 8, 16].forEach((n) => {
			const btn = document.createElement('button');
			btn.textContent = `${n}`;
			btn.className = this._sizeBtnClass(n === selectedSize);
			btn.addEventListener('click', () => {
				selectedSize = n;
				sizeButtons.forEach((b, i) => {
					b.className = this._sizeBtnClass([4, 8, 16][i] === selectedSize);
				});
			});
			sizeButtons.push(btn);
			sizeRow.appendChild(btn);
		});

		const errorEl = document.createElement('p');
		errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em] tracking-wide hidden';

		card.append(nameLbl, nameInput, sizeLbl, sizeRow, errorEl);
		wrap.appendChild(card);

		const btnRow = document.createElement('div');
		btnRow.className = 'flex gap-4';

		const cancelBtn = this._makeSecondaryBtn(i18n.t('tournament_cancel'), () => this.router.navigate('/menu'));
		const createBtn = this._makePrimaryBtn(i18n.t('tournament_create_btn'), async () => {
			const name = nameInput.value.trim();
			if (name.length < 2) {
				errorEl.textContent = i18n.t('tournament_name_too_short');
				errorEl.classList.remove('hidden');
				return;
			}
			errorEl.classList.add('hidden');
			createBtn.disabled = true;
			createBtn.textContent = i18n.t('tournament_creating');
			ChatService.sendTournamentCreate(name, selectedSize);
		});

		btnRow.append(cancelBtn, createBtn);
		wrap.appendChild(btnRow);

		wrap.appendChild(this._buildHistorySection());

		this.element.appendChild(wrap);
	}

	private _buildHistorySection(): HTMLDivElement {
		const section = document.createElement('div');
		section.className = 'border-4 border-purple-800 bg-[#0e0618] p-4 flex flex-col gap-3';

		const title = document.createElement('div');
		title.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';
		title.textContent = i18n.t('tournament_history_title');
		section.appendChild(title);

		const listEl = document.createElement('div');
		listEl.className = 'flex flex-col gap-2 max-h-64 overflow-y-auto';
		listEl.innerHTML = `<span class="font-pixel text-[8px] text-purple-700">${i18n.t('tournament_creating')}</span>`;
		section.appendChild(listEl);

		apiGetMyTournamentHistory()
			.then(({ tournament_history }) => {
				listEl.innerHTML = '';
				if (tournament_history.length === 0) {
					listEl.innerHTML = `<span class="font-pixel text-[8px] text-purple-700">${i18n.t('tournament_history_empty')}</span>`;
					return;
				}
				tournament_history.forEach((entry) => {
					listEl.appendChild(this._historyCard(entry));
				});
			})
			.catch(() => {
				listEl.innerHTML = `<span class="font-pixel text-[8px] text-red-500">${i18n.t('tournament_history_error')}</span>`;
			});

		return section;
	}

	private _historyCard(entry: TournamentHistoryEntry): HTMLDivElement {
		const isFinished = entry.tournament_status === 'finished';
		const me = state.get('authUser');
		const isChampion = isFinished && entry.winner_id === me?.id;

		const card = document.createElement('div');
		card.className = [
			'flex items-center justify-between gap-3 px-3 py-2.5',
			'border-2',
			isChampion
				? 'border-yellow-600 bg-yellow-900/15'
				: 'border-purple-700 bg-purple-900/20',
		].join(' ');

		const left = document.createElement('div');
		left.className = 'flex flex-col gap-0.5 min-w-0';

		const nameRow = document.createElement('div');
		nameRow.className = 'flex items-center gap-2';

		if (isChampion) {
			const trophy = document.createElement('span');
			trophy.className = 'text-yellow-400 text-[10px] flex-shrink-0';
			trophy.textContent = '🏆';
			nameRow.appendChild(trophy);
		}

		const name = document.createElement('span');
		name.className = [
			'font-pixel text-[9px] tracking-wide truncate',
			isChampion ? 'text-yellow-200' : 'text-purple-200',
		].join(' ');
		name.textContent = escapeHtml(entry.tournament_name).toUpperCase();
		nameRow.appendChild(name);
		left.appendChild(nameRow);

		const meta = document.createElement('div');
		meta.className = 'font-pixel text-[7px] text-purple-600 tracking-wide';
		const parts: string[] = [];
		parts.push(`${entry.max_players}P`);
		if (isFinished && entry.winner_username) {
			parts.push(`${i18n.t('tournament_history_winner')}: ${escapeHtml(entry.winner_username)}`);
		}
		if (entry.placement) {
			parts.push(`#${entry.placement}`);
		}
		if (entry.finished_at) {
			parts.push(new Date(entry.finished_at).toLocaleDateString());
		} else if (entry.created_at) {
			parts.push(new Date(entry.created_at).toLocaleDateString());
		}
		meta.textContent = parts.join(' · ');
		left.appendChild(meta);

		const right = document.createElement('div');
		right.className = [
			'font-pixel text-[7px] tracking-widest flex-shrink-0 px-2 py-1 border',
			isFinished
				? 'border-purple-700 text-purple-500'
				: 'border-yellow-700 text-yellow-600',
		].join(' ');
		right.textContent = isFinished
			? i18n.t('tournament_history_finished')
			: i18n.t('tournament_history_active');

		card.append(left, right);
		return card;
	}


	private _renderLobby(): void {
		const t = state.get('onlineTournament');
		if (!t) {
			this.phase = 'create';
			this._render();
			return;
		}

		const me = state.get('authUser');
		const isCreator = me?.id === t.creatorId;

		const wrap = this._makeWrap();

		const headerWrap = document.createElement('div');
		headerWrap.className =
			'border-b-4 border-purple-700 pb-4 flex items-start justify-between gap-4';

		const headerText = document.createElement('div');
		const h1 = document.createElement('h1');
		h1.className = 'font-pixel text-sm text-purple-200 tracking-widest uppercase';
		h1.textContent = t.name.toUpperCase();
		const sub = document.createElement('p');
		sub.className = 'font-mono text-xs text-purple-600 mt-2';
		sub.textContent = `${i18n.t('tournament_waiting_players')} — ${t.participants.length} / ${t.size}`;
		headerText.append(h1, sub);

		const idBadge = document.createElement('div');
		idBadge.className = [
			'flex-shrink-0 border-2 border-purple-700 bg-[#0e0618]',
			'px-3 py-2 flex flex-col items-center gap-0.5',
		].join(' ');
		const idLabel = document.createElement('div');
		idLabel.className = 'font-pixel text-[6px] text-purple-600 tracking-widest';
		idLabel.textContent = i18n.t('tournament_id');
		const idValue = document.createElement('div');
		idValue.className = 'font-pixel text-[10px] text-purple-300 tracking-widest';
		idValue.textContent = `#${t.id}`;
		idBadge.append(idLabel, idValue);

		headerWrap.append(headerText, idBadge);
		wrap.appendChild(headerWrap);

		const slotsCard = document.createElement('div');
		slotsCard.className = 'border-4 border-purple-700 bg-[#120820] p-4 flex flex-col gap-3';

		const slotsTitle = document.createElement('div');
		slotsTitle.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';
		slotsTitle.textContent = `${i18n.t('tournament_players_count')}  [ ${t.participants.length} / ${t.size} ]`;
		slotsCard.appendChild(slotsTitle);

		const grid = document.createElement('div');
		grid.className = 'grid grid-cols-2 gap-2';

		t.participants.forEach((p) => {
			const tile = document.createElement('div');
			const isHost = p.userId === t.creatorId;
			const isMe = p.userId === me?.id;
			tile.className = [
				'flex items-center gap-2 px-3 py-2',
				'border-2',
				isHost ? 'border-yellow-600 bg-yellow-900/15' : 'border-purple-700 bg-purple-900/20',
			].join(' ');

			const dot = document.createElement('span');
			dot.className = 'w-2 h-2 rounded-full bg-green-400 flex-shrink-0';

			const label = document.createElement('span');
			label.className = [
				'font-pixel text-[8px] tracking-wide truncate',
				isMe ? 'text-purple-100' : 'text-purple-300',
			].join(' ');
			label.textContent = p.username.toUpperCase();

			if (isHost) {
				const crown = document.createElement('span');
				crown.className = 'text-yellow-400 text-[10px] ml-auto flex-shrink-0';
				crown.textContent = '♛';
				tile.append(dot, label, crown);
			} else {
				tile.append(dot, label);
			}
			grid.appendChild(tile);
		});

		t.pendingInvites.forEach((uid) => {
			const tile = document.createElement('div');
			tile.className =
				'flex items-center gap-2 px-3 py-2 border-2 border-yellow-800 bg-yellow-900/10';
			const dot = document.createElement('span');
			dot.className = 'w-2 h-2 rounded-full bg-yellow-500 flex-shrink-0 animate-pulse';
			const label = document.createElement('span');
			label.className = 'font-pixel text-[8px] text-yellow-700 tracking-wide truncate';
			label.textContent = `#${uid} ${i18n.t('tournament_invited')}`;
			tile.append(dot, label);
			grid.appendChild(tile);
		});

		const filledCount = t.participants.length + t.pendingInvites.length;
		for (let i = filledCount; i < t.size; i++) {
			const tile = document.createElement('div');
			tile.className =
				'flex items-center gap-2 px-3 py-2 border-2 border-dashed border-purple-900 opacity-40';
			const dot = document.createElement('span');
			dot.className = 'w-2 h-2 rounded-full bg-purple-900 flex-shrink-0';
			const label = document.createElement('span');
			label.className = 'font-pixel text-[8px] text-purple-800 tracking-wide';
			label.textContent = `${i18n.t('tournament_slot')} ${i + 1}`;
			tile.append(dot, label);
			grid.appendChild(tile);
		}

		slotsCard.appendChild(grid);
		wrap.appendChild(slotsCard);

		if (isCreator && t.participants.length < t.size) {
			wrap.appendChild(this._buildInviteSection(t));
		}

		const errorEl = document.createElement('p');
		errorEl.id = 'lobby-error';
		errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em] tracking-wide hidden';
		wrap.appendChild(errorEl);

		const btnRow = document.createElement('div');
		btnRow.className = 'flex gap-4';

		if (isCreator) {
			const leaveBtn = this._makeSecondaryBtn(i18n.t('tournament_cancel'), () => {
				ChatService.sendTournamentLeave(t.id);
				state.set('onlineTournament', null);
				this.router.navigate('/menu');
			});

			const canStart = t.participants.length === t.size;
			const startBtn = this._makePrimaryBtn(
				canStart
					? i18n.t('tournament_start')
					: i18n.t('tournament_need_more'),
				() => {
					ChatService.sendTournamentStart(t.id);
				}
			);
			if (!canStart) {
				startBtn.disabled = true;
				startBtn.classList.add('opacity-40', 'cursor-not-allowed');
				startBtn.classList.remove('cursor-pointer');
			}

			btnRow.append(leaveBtn, startBtn);
		} else {
			const leaveBtn = this._makeSecondaryBtn(i18n.t('tournament_leave'), () => {
				ChatService.sendTournamentLeave(t.id);
				state.set('onlineTournament', null);
				this.router.navigate('/menu');
			});
			const waitEl = document.createElement('div');
			waitEl.className = [
				'flex-1 flex items-center justify-center',
				'font-pixel text-[9px] text-purple-500 tracking-widest',
				'border-4 border-purple-900',
			].join(' ');
			waitEl.textContent = i18n.t('tournament_waiting_host');
			btnRow.append(leaveBtn, waitEl);
		}

		wrap.appendChild(btnRow);
		this.element.appendChild(wrap);
	}

	private _buildInviteSection(t: OnlineTournamentState): HTMLDivElement {
		const section = document.createElement('div');
		section.className = 'border-4 border-purple-800 bg-[#0e0618] p-4 flex flex-col gap-3';

		const title = document.createElement('div');
		title.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';
		title.textContent = i18n.t('tournament_invite_friends');
		section.appendChild(title);

		const listEl = document.createElement('div');
		listEl.className = 'flex flex-col gap-2 max-h-48 overflow-y-auto';
		listEl.textContent = i18n.t('tournament_loading_friends');
		section.appendChild(listEl);

		const feedbackEl = document.createElement('p');
		feedbackEl.className = 'font-pixel text-[8px] tracking-wide min-h-[1.2em] hidden';
		section.appendChild(feedbackEl);

		const alreadyIn = new Set([...t.participants.map((p) => p.userId), ...t.pendingInvites]);

		apiGetFriends()
			.then(({ friends }) => {
				listEl.innerHTML = '';
				const available = friends.filter((f) => !alreadyIn.has(f.user_id));

				if (available.length === 0) {
					listEl.innerHTML =
						'<span class="font-pixel text-[8px] text-purple-700">' + i18n.t('tournament_no_friends') + '</span>';
					return;
				}

				available.forEach((f) => {
					const row = document.createElement('div');
					row.className = 'flex items-center justify-between gap-3';

					const info = document.createElement('div');
					info.className = 'flex items-center gap-2';
					const dot = document.createElement('span');
					dot.className = `w-2 h-2 rounded-full flex-shrink-0 ${f.is_online ? 'bg-green-400' : 'bg-purple-800'}`;
					const nm = document.createElement('span');
					nm.className = 'font-pixel text-[9px] text-purple-300 tracking-wide';
					nm.textContent = (f.username ?? `User#${f.user_id}`).toUpperCase();
					info.append(dot, nm);

					const invBtn = document.createElement('button');
					invBtn.textContent = i18n.t('tournament_invite');
					invBtn.disabled = !f.is_online;
					invBtn.className = [
						'font-pixel text-[7px] px-3 py-1.5',
						'border-2',
						f.is_online
							? 'border-purple-500 text-purple-300 hover:bg-purple-900/40 cursor-pointer'
							: 'border-purple-900 text-purple-800 cursor-not-allowed opacity-50',
						'transition-colors focus:outline-none',
					].join(' ');

					invBtn.addEventListener('click', () => {
						if (!f.is_online) return;
						invBtn.disabled = true;
						invBtn.textContent = i18n.t('tournament_sent');
						ChatService.sendTournamentInvite(t.id, f.user_id);

						feedbackEl.textContent = `${i18n.t('tournament_invite_sent_to')} ${f.username ?? f.user_id}!`;
						feedbackEl.className = feedbackEl.className.replace('hidden', '') + ' text-green-400';
						feedbackEl.classList.remove('hidden');
						setTimeout(() => feedbackEl.classList.add('hidden'), 3000);
					});

					row.append(info, invBtn);
					listEl.appendChild(row);
				});
			})
			.catch(() => {
				listEl.innerHTML =
					'<span class="font-pixel text-[8px] text-red-500">' + i18n.t('tournament_failed_friends') + '</span>';
			});

		return section;
	}


	private _renderBracket(): void {
		const t = state.get('onlineTournament');
		if (!t || !t.bracket) {
			this.phase = 'lobby';
			this._render();
			return;
		}

		const me = state.get('authUser');
		const wrap = this._makeWrap('max-w-4xl');

		const headerWrap = document.createElement('div');
		headerWrap.className =
			'border-b-4 border-purple-700 pb-4 flex items-start justify-between gap-4';

		const headerText = document.createElement('div');
		const h1 = document.createElement('h1');
		h1.className = 'font-pixel text-sm text-purple-200 tracking-widest uppercase';
		h1.textContent = `${t.name.toUpperCase()} — ${i18n.t('tournament_bracket')}`;
		const sub = document.createElement('p');
		sub.className = 'font-mono text-xs text-purple-600 mt-2';
		sub.textContent = t.finished
			? `${i18n.t('tournament_champion_name')}: ${t.championUsername ?? ''}`
			: `${t.participants.length} ${i18n.t('tournament_players_in_comp')}`;
		headerText.append(h1, sub);

		const idBadge = document.createElement('div');
		idBadge.className = [
			'flex-shrink-0 border-2 border-purple-700 bg-[#0e0618]',
			'px-3 py-2 flex flex-col items-center gap-0.5',
		].join(' ');
		const idLabel = document.createElement('div');
		idLabel.className = 'font-pixel text-[6px] text-purple-600 tracking-widest';
		idLabel.textContent = i18n.t('tournament_id');
		const idValue = document.createElement('div');
		idValue.className = 'font-pixel text-[10px] text-purple-300 tracking-widest';
		idValue.textContent = `#${t.id}`;
		idBadge.append(idLabel, idValue);

		headerWrap.append(headerText, idBadge);
		wrap.appendChild(headerWrap);

		if (t.finished && t.championUsername) {
			const banner = document.createElement('div');
			banner.className = [
				'flex items-center justify-center gap-6',
				'border-4 border-yellow-500 bg-yellow-900/20 p-5',
				'shadow-[0_0_30px_rgba(234,179,8,0.3)]',
			].join(' ');
			banner.innerHTML = `
        <span class="text-4xl">🏆</span>
        <div class="flex flex-col gap-1">
          <div class="font-pixel text-[8px] text-yellow-500 uppercase tracking-widest">${i18n.t('tournament_champion_label')}</div>
          <div class="font-pixel text-base text-yellow-200 uppercase tracking-widest">${escapeHtml(t.championUsername)}</div>
          <div class="font-pixel text-[7px] text-yellow-700 uppercase tracking-wide">${i18n.t('tournament_title')} #${t.id} ${i18n.t('tournament_complete')}</div>
        </div>
      `;
			wrap.appendChild(banner);
			setTimeout(() => this.element.scrollTo({ top: 0, behavior: 'smooth' }), 50);
		}

		if (this._pendingMatchReady && (() => {
			const allMatches = t.bracket?.flat() ?? [];
			const m = allMatches.find((m) => m.id === this._pendingMatchReady!.matchId);
			return !m?.played;
		})()) {
			const pmt = this._pendingMatchReady;
			const banner = document.createElement('div');
			banner.className = [
				'border-4 border-green-500 bg-green-900/20 p-4',
				'flex items-center justify-between gap-4',
			].join(' ');

			const info = document.createElement('div');
			info.innerHTML = `
        <div class="font-pixel text-[8px] text-green-400 tracking-widest animate-pulse">${i18n.t('tournament_match_ready')}</div>
        <div class="font-pixel text-sm text-green-200 mt-1 tracking-widest">${i18n.t('tournament_vs')} ${escapeHtml(pmt.opponentName).toUpperCase()}</div>
      `;

			const playBtn = this._makePrimaryBtn(i18n.t('tournament_play_now'), () => {
				state.set('tournamentMatch', {
					tournamentId: pmt.tournamentId,
					matchId: pmt.matchId,
					roomId: pmt.roomId,
					opponentId: pmt.opponentId,
					opponentName: pmt.opponentName,
				});
				state.set('gameMode', 'online');
				state.set('inviteRoomId', pmt.roomId);

				if (this.router.getCurrentPath() === '/game') {
					window.dispatchEvent(
						new CustomEvent('pong:online:inviteRestart', { detail: { roomId: pmt.roomId } })
					);
				} else {
					this.router.navigate('/game');
				}
			});

			banner.append(info, playBtn);
			wrap.appendChild(banner);
		}

		if (!t.finished && !this._pendingMatchReady) {
			const myUserId = me?.id ?? -1;
			const hasActiveBye = t.bracket.some(
				(round) =>
					round.some((m) => m.player1 === myUserId || m.player2 === myUserId) &&
					round.some((m) => !m.played && (m.player1 === myUserId || m.player2 === myUserId))
			);

			if (!hasActiveBye) {
				const waitBanner = document.createElement('div');
				waitBanner.className = [
					'border-4 border-purple-800 bg-purple-900/10 p-4',
					'flex items-center justify-center gap-3',
				].join(' ');
				waitBanner.innerHTML = `
          <div class="font-pixel text-[8px] text-purple-500 tracking-widest text-center">
            ${i18n.t('tournament_waiting_matches')}
          </div>
        `;
				wrap.appendChild(waitBanner);
			}
		}

		const bracketEl = this._renderBracketGrid(t.bracket, me?.id ?? -1);
		wrap.appendChild(bracketEl);

		const btnRow = document.createElement('div');
		btnRow.className = 'flex gap-4';

		const backBtn = this._makeSecondaryBtn(t.finished ? i18n.t('tournament_main_menu') : i18n.t('tournament_back_menu'), () => {
			if (t.finished) state.set('onlineTournament', null);
			this.router.navigate('/menu');
		});

		btnRow.appendChild(backBtn);

		if (t.finished) {
			const newBtn = this._makePrimaryBtn(i18n.t('tournament_new'), () => {
				state.set('onlineTournament', null);
				this.phase = 'create';
				this._render();
			});
			btnRow.appendChild(newBtn);
		}

		wrap.appendChild(btnRow);
		this.element.appendChild(wrap);
	}

	private _renderBracketGrid(
		bracket: OnlineTournamentBracketMatch[][],
		myUserId: number
	): HTMLDivElement {
		const container = document.createElement('div');
		container.className = 'flex gap-4 overflow-x-auto pb-4';

		bracket.forEach((round, rIdx) => {
			const col = document.createElement('div');
			col.className = 'flex flex-col gap-3 flex-shrink-0';

			const roundTitle = document.createElement('div');
			roundTitle.className =
				'font-pixel text-[8px] text-purple-500 tracking-widest text-center mb-2';
			roundTitle.textContent = this._roundName(rIdx, bracket.length);
			col.appendChild(roundTitle);

			round.forEach((match) => {
				col.appendChild(this._matchCard(match, myUserId));
			});

			container.appendChild(col);
		});

		return container;
	}

	private _matchCard(m: OnlineTournamentBracketMatch, myUserId: number): HTMLDivElement {
		const isMyMatch = m.player1 === myUserId || m.player2 === myUserId;
		const card = document.createElement('div');
		card.className = [
			'border-4 w-52 p-3 flex flex-col gap-1.5',
			m.played
				? 'border-purple-900 bg-black/30'
				: isMyMatch
					? 'border-green-600 bg-green-900/10 shadow-[0_0_12px_rgba(34,197,94,0.2)]'
					: 'border-purple-700 bg-[#120820]',
		].join(' ');

		const makePlayerRow = (name: string | null, isWinner: boolean, isMe: boolean) => {
			const row = document.createElement('div');
			row.className = [
				'font-pixel text-[9px] tracking-wide px-2 py-1',
				isWinner
					? 'text-yellow-300 bg-yellow-900/20'
					: name
						? 'text-purple-300'
						: 'text-purple-800',
				isMe && !m.played ? 'bg-purple-900/40' : '',
			].join(' ');
			row.textContent = name ? (isWinner ? `★ ${name.toUpperCase()}` : name.toUpperCase()) : i18n.t('tournament_tbd');
			return row;
		};

		const p1Name = m.player1Username ?? (m.player1 !== null ? `#${m.player1}` : null);
		const p2Name = m.player2Username ?? (m.player2 !== null ? `#${m.player2}` : null);

		card.appendChild(
			makePlayerRow(p1Name, m.winner === m.player1 && m.played, m.player1 === myUserId)
		);

		const dividerEl = document.createElement('div');
		dividerEl.className = 'h-px bg-purple-800 mx-1';
		card.appendChild(dividerEl);

		card.appendChild(
			makePlayerRow(p2Name, m.winner === m.player2 && m.played, m.player2 === myUserId)
		);

		if (m.played) {
			const doneTag = document.createElement('div');
			doneTag.className = 'font-pixel text-[6px] text-purple-700 tracking-widest text-right mt-0.5';
			doneTag.textContent = i18n.t('tournament_played');
			card.appendChild(doneTag);
		}

		return card;
	}

	private _roundName(roundIdx: number, totalRounds: number): string {
		const remaining = totalRounds - roundIdx;
		if (remaining === 1) return i18n.t('tournament_final');
		if (remaining === 2) return i18n.t('tournament_semi_final');
		if (remaining === 3) return i18n.t('tournament_quarter_final');
		return `${i18n.t('tournament_round')} ${roundIdx + 1}`;
	}


	private _showError(msg: string): void {
		const existing = document.getElementById('tournament-online-error');
		if (existing) existing.remove();

		const toast = document.createElement('div');
		toast.id = 'tournament-online-error';
		toast.className = [
			'fixed bottom-6 left-6 z-[9999]',
			'bg-[#1a0d2e] border-2 border-red-700',
			'p-3 w-72',
			'font-pixel text-[8px] text-red-400 tracking-wide',
		].join(' ');
		toast.textContent = `${i18n.t('tournament_error')}: ${msg.toUpperCase()}`;
		document.body.appendChild(toast);
		setTimeout(() => toast.remove(), 4000);
	}


	private _makeWrap(maxW = 'max-w-lg'): HTMLDivElement {
		const wrap = document.createElement('div');
		wrap.className = ['flex flex-col', maxW, 'mx-auto', 'w-full', 'px-6', 'py-8', 'gap-6'].join(
			' '
		);
		return wrap;
	}

	private _makeHeader(title: string, subtitle: string): HTMLDivElement {
		const header = document.createElement('div');
		header.className = 'border-b-4 border-purple-700 pb-4';

		const h1 = document.createElement('h1');
		h1.className = 'font-pixel text-sm text-purple-200 tracking-widest uppercase';
		h1.textContent = title;

		const sub = document.createElement('p');
		sub.className = 'font-mono text-xs text-purple-600 mt-2';
		sub.textContent = subtitle;

		header.append(h1, sub);
		return header;
	}

	private _makePrimaryBtn(text: string, onClick: () => void): HTMLButtonElement {
		const btn = document.createElement('button');
		btn.textContent = text;
		btn.className = [
			'flex-1 py-3 px-4',
			'bg-purple-700 border-4 border-purple-400',
			'font-pixel text-xs text-purple-100 uppercase tracking-widest',
			'hover:bg-purple-600 hover:border-purple-300',
			'hover:shadow-[0_0_20px_rgba(147,51,234,0.8)]',
			'disabled:opacity-40 disabled:cursor-not-allowed',
			'transition-all duration-150 cursor-pointer focus:outline-none',
		].join(' ');
		btn.addEventListener('click', onClick);
		return btn;
	}

	private _makeSecondaryBtn(text: string, onClick: () => void): HTMLButtonElement {
		const btn = document.createElement('button');
		btn.textContent = text;
		btn.className = [
			'flex-1 py-3 px-4',
			'bg-transparent border-4 border-purple-800',
			'font-pixel text-xs text-purple-600 uppercase tracking-widest',
			'hover:border-purple-600 hover:text-purple-400',
			'transition-all duration-150 cursor-pointer focus:outline-none',
		].join(' ');
		btn.addEventListener('click', onClick);
		return btn;
	}

	private _inputClass(): string {
		return [
			'w-full px-4 py-3',
			'bg-black/70 border-4 border-purple-800',
			'font-mono text-xs text-purple-100',
			'placeholder:text-purple-800',
			'focus:outline-none focus:border-purple-500',
			'transition-all duration-150',
		].join(' ');
	}

	private _sizeBtnClass(active: boolean): string {
		return [
			'flex-1 py-2 font-pixel text-[10px] border-4 transition-all duration-150 cursor-pointer focus:outline-none',
			active
				? 'border-purple-400 bg-purple-900/50 text-purple-200'
				: 'border-purple-800 bg-transparent text-purple-700 hover:border-purple-600 hover:text-purple-400',
		].join(' ');
	}
}
