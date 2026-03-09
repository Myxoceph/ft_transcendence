import { getToken } from './api.js';

export interface ChatMessage {
	id: number;
	sender_id: number;
	sender_username: string;
	sender_avatar: string | null;
	recipient_id: number;
	content: string;
	created_at: string;
	read: number;
}

export interface TypingEvent {
	user_id: number;
	is_typing: boolean;
}

export interface FriendEvent {
	type: 'friend:online' | 'friend:offline' | 'friend:request' | 'friend:accepted';
	user_id: number;
}

export interface GameInviteEvent {
	type: 'game_invite';
	from_id: number;
	from_username: string;
}

export interface GameInviteStartEvent {
	type: 'game_invite_start';
	roomId: string;
}

export interface GameInviteDeclinedEvent {
	type: 'game_invite_declined';
	from_id: number;
	from_username: string;
}

// ─── Tournament event interfaces ────────────────────────────────────────────

import type { OnlineTournamentState } from '../core/StateManager.js';

export interface TournamentCreatedEvent {
	type: 'tournament_created';
	tournament: OnlineTournamentState;
}

export interface TournamentInviteEvent {
	type: 'tournament_invite';
	tournamentId: number;
	fromId: number;
	fromUsername: string;
	tournamentName: string;
	size: number;
	currentCount: number;
}

export interface TournamentInviteAcceptedSelfEvent {
	type: 'tournament_invite_accepted_self';
	tournament: OnlineTournamentState;
}

export interface TournamentInviteDeclinedEvent {
	type: 'tournament_invite_declined';
	tournamentId: number;
	userId: number;
	username: string;
	tournament: OnlineTournamentState;
}

export interface TournamentLobbyUpdateEvent {
	type: 'tournament_lobby_update';
	tournament: OnlineTournamentState;
}

export interface TournamentStartedEvent {
	type: 'tournament_started';
	tournament: OnlineTournamentState;
}

export interface TournamentMatchReadyEvent {
	type: 'tournament_match_ready';
	tournamentId: number;
	matchId: string;
	roomId: string;
	opponentId: number;
	opponentName: string;
}

export interface TournamentBracketUpdateEvent {
	type: 'tournament_bracket_update';
	tournament: OnlineTournamentState;
}

export interface TournamentFinishedEvent {
	type: 'tournament_finished';
	tournamentId: number;
	champion: number;
	championUsername: string;
}

export interface TournamentCancelledEvent {
	type: 'tournament_cancelled';
	tournamentId: number;
	reason: string;
}

type ChatEventType =
	| 'connected'
	| 'disconnected'
	| 'message'
	| 'typing'
	| 'error'
	| 'friend:online'
	| 'friend:offline'
	| 'friend:request'
	| 'friend:accepted'
	| 'game_invite'
	| 'game_invite_start'
	| 'game_invite_declined'
	| 'pong_leave'
	| 'pong_rematch_request'
	// Game events (used by frontend-bridge)
	| 'match_found'
	| 'both_ready'
	| 'game_state'
	| 'game_over'
	| 'opponent_disconnected'
	| 'game_error'
	// Tournament events
	| 'tournament_created'
	| 'tournament_invite'
	| 'tournament_invite_accepted_self'
	| 'tournament_invite_declined'
	| 'tournament_lobby_update'
	| 'tournament_started'
	| 'tournament_match_ready'
	| 'tournament_bracket_update'
	| 'tournament_finished'
	| 'tournament_cancelled'
	| 'tournament_error';
type ChatListener<T = unknown> = (payload: T) => void;

class ChatServiceClass {
	private ws: WebSocket | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private intentionalClose = false;
	private reconnectDelay = 3000;
	private maxRetries = 5;
	private retryCount = 0;
	private listeners = new Map<ChatEventType, Set<ChatListener>>();

	connect(): void {
		const token = getToken();
		if (!token) {
			this.emit('error', 'No auth token');
			return;
		}
		if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;

		this.intentionalClose = false;
		this._open(token);
	}

	private _open(token: string): void {
		const url = `wss://${window.location.host}/ws?token=${token}`;
		this.ws = new WebSocket(url);

		this.ws.onopen = () => {
			this.retryCount = 0;
			this.emit('connected', undefined);
		};

		this.ws.onmessage = (ev: MessageEvent) => {
			try {
				const data = JSON.parse(ev.data as string);
				if (data.type === 'welcome') return;
				if (data.type === 'direct_message') this.emit('message', data as ChatMessage);
				if (data.type === 'typing') this.emit('typing', data as TypingEvent);
				if (data.type === 'friend:online') this.emit('friend:online', data as FriendEvent);
				if (data.type === 'friend:offline') this.emit('friend:offline', data as FriendEvent);
				if (data.type === 'friend:request') this.emit('friend:request', data as FriendEvent);
				if (data.type === 'friend:accepted') this.emit('friend:accepted', data as FriendEvent);
				if (data.type === 'game_invite') this.emit('game_invite', data as GameInviteEvent);
				if (data.type === 'game_invite_start')
					this.emit('game_invite_start', data as GameInviteStartEvent);
				if (data.type === 'game_invite_declined')
					this.emit('game_invite_declined', data as GameInviteDeclinedEvent);
				if (data.type === 'game_invite_error') this.emit('error', (data as any).message as string);
				if (data.type === 'pong_leave') this.emit('pong_leave', data);
				if (data.type === 'pong_rematch_request') this.emit('pong_rematch_request', data);
				// Game events (for online pong via frontend-bridge)
				if (data.type === 'match_found') this.emit('match_found', data);
				if (data.type === 'both_ready') this.emit('both_ready', data);
				if (data.type === 'game_state') this.emit('game_state', data);
				if (data.type === 'game_over') this.emit('game_over', data);
				if (data.type === 'opponent_disconnected') this.emit('opponent_disconnected', data);
				if (data.type === 'error') this.emit('game_error', data);
				// Tournament events
				if (data.type === 'tournament_created') this.emit('tournament_created', data);
				if (data.type === 'tournament_invite') this.emit('tournament_invite', data);
				if (data.type === 'tournament_invite_accepted_self')
					this.emit('tournament_invite_accepted_self', data);
				if (data.type === 'tournament_invite_declined')
					this.emit('tournament_invite_declined', data);
				if (data.type === 'tournament_lobby_update') this.emit('tournament_lobby_update', data);
				if (data.type === 'tournament_started') this.emit('tournament_started', data);
				if (data.type === 'tournament_match_ready') this.emit('tournament_match_ready', data);
				if (data.type === 'tournament_bracket_update') this.emit('tournament_bracket_update', data);
				if (data.type === 'tournament_finished') this.emit('tournament_finished', data);
				if (data.type === 'tournament_cancelled') this.emit('tournament_cancelled', data);
				if (data.type === 'tournament_error') this.emit('tournament_error', (data as any).message);
				if (data.error) this.emit('error', data.error as string);
			} catch {}
		};

		this.ws.onclose = (ev: CloseEvent) => {
			this.emit('disconnected', undefined);
			// Code 4001 = server replaced this socket with a newer connection — do not retry.
			if (!this.intentionalClose && ev.code !== 4001 && this.retryCount < this.maxRetries) {
				this.retryCount++;
				this.reconnectTimer = setTimeout(() => this._open(token), this.reconnectDelay);
			}
		};

		this.ws.onerror = () => {
			this.emit('error', 'WebSocket error');
		};
	}

	disconnect(): void {
		this.intentionalClose = true;
		if (this.reconnectTimer) {
			clearTimeout(this.reconnectTimer);
			this.reconnectTimer = null;
		}
		this.ws?.close();
		this.ws = null;
		this.retryCount = 0;
	}

	isConnected(): boolean {
		return this.ws?.readyState === WebSocket.OPEN;
	}

	sendMessage(recipientId: number, content: string): void {
		this._send({ type: 'direct_message', recipientId, content });
	}

	sendTyping(recipientId: number, isTyping: boolean): void {
		this._send({ type: 'typing', recipientId, isTyping });
	}

	sendGameInvite(toId: number): void {
		this._send({ type: 'game_invite', to_id: toId });
	}

	sendGameInviteAccept(fromId: number): void {
		this._send({ type: 'game_invite_accept', from_id: fromId });
	}

	sendGameInviteDecline(fromId: number): void {
		this._send({ type: 'game_invite_decline', from_id: fromId });
	}

	sendPongLeave(toId: number): void {
		this._send({ type: 'pong_leave', to_id: toId });
	}

	sendPongRematchRequest(toId: number): void {
		this._send({ type: 'pong_rematch_request', to_id: toId });
	}

	// ─── Tournament methods ──────────────────────────────────────────────

	sendTournamentCreate(name: string, size: number): void {
		this._send({ type: 'tournament_create', name, size });
	}

	sendTournamentInvite(tournamentId: number, toId: number): void {
		this._send({ type: 'tournament_invite', tournamentId, toId });
	}

	sendTournamentInviteAccept(tournamentId: number, fromId: number): void {
		this._send({ type: 'tournament_invite_accept', tournamentId, fromId });
	}

	sendTournamentInviteDecline(tournamentId: number, fromId: number): void {
		this._send({ type: 'tournament_invite_decline', tournamentId, fromId });
	}

	sendTournamentStart(tournamentId: number): void {
		this._send({ type: 'tournament_start', tournamentId });
	}

	sendTournamentLeave(tournamentId: number): void {
		this._send({ type: 'tournament_leave', tournamentId });
	}

	sendTournamentJoinMatch(tournamentId: number, matchId: string, roomId: string): void {
		this._send({ type: 'tournament_join_match', tournamentId, matchId, roomId });
	}

	/** Send a raw JSON-serializable object over the WebSocket (used by game bridge). */
	sendRaw(data: object): void {
		this._send(data);
	}

	private _send(data: object): void {
		if (!this.isConnected()) {
			this.emit('error', 'Not connected');
			return;
		}
		this.ws!.send(JSON.stringify(data));
	}

	on<T = unknown>(event: ChatEventType, cb: ChatListener<T>): () => void {
		if (!this.listeners.has(event)) this.listeners.set(event, new Set());
		this.listeners.get(event)!.add(cb as ChatListener);
		return () => this.listeners.get(event)?.delete(cb as ChatListener);
	}

	private emit(event: ChatEventType, payload: unknown): void {
		this.listeners.get(event)?.forEach((cb) => cb(payload));
	}
}

export const ChatService = new ChatServiceClass();
