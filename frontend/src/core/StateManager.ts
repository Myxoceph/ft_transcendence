
// ─── Online tournament types ──────────────────────────────────────────────────

export interface OnlineTournamentBracketMatch {
  id: string;
  round: number;
  player1: number | null;
  player2: number | null;
  winner: number | null;
  played: boolean;
  player1Username: string | null;
  player2Username: string | null;
  winnerUsername: string | null;
}

export interface OnlineTournamentParticipant {
  userId: number;
  username: string;
}

export interface OnlineTournamentState {
  id: number;
  name: string;
  size: number;
  creatorId: number;
  status: 'lobby' | 'active' | 'finished';
  participants: OnlineTournamentParticipant[];
  pendingInvites: number[];
  bracket: OnlineTournamentBracketMatch[][] | null;
  finished: boolean;
  champion: number | null;
  championUsername: string | null;
}

export interface TournamentMatchContext {
  tournamentId: number;
  matchId: string;
  roomId: string;
  opponentId: number;
  opponentName: string;
}

export interface PendingTournamentInvite {
  tournamentId: number;
  fromId: number;
  fromUsername: string;
  tournamentName: string;
  size: number;
}

export interface GameScore {
  player1: number;
  player2: number;
  player1Name: string;
  player2Name: string;
}

export interface GameSettings {
  scanlines: boolean;
  crtEffect: boolean;
  player1Up: string;
  player1Down: string;
  player2Up: string;
  player2Down: string;
}

export type { AuthUser } from '../utils/api.js';
import type { AuthUser } from '../utils/api.js';

export interface AppState {
  screen: string;
  score: GameScore;
  settings: GameSettings;
  gameMode: 'local' | 'online' | null;
  isPaused: boolean;
  authUser: AuthUser | null;
  unreadCount: number;
  inviteRoomId: string | null;
  onlineTournament: OnlineTournamentState | null;
  tournamentMatch: TournamentMatchContext | null;
  pendingTournamentInvite: PendingTournamentInvite | null;
}

type StateListener<K extends keyof AppState> = (value: AppState[K]) => void;

const defaultScore: GameScore = {
  player1: 0,
  player2: 0,
  player1Name: 'PLAYER 1',
  player2Name: 'PLAYER 2',
};

const defaultSettings: GameSettings = {
  scanlines: true,
  crtEffect: true,
  player1Up: 'w',
  player1Down: 's',
  player2Up: 'ArrowUp',
  player2Down: 'ArrowDown',
};

export class StateManager {
  private state: AppState = {
    screen: 'menu',
    score: { ...defaultScore },
    settings: { ...defaultSettings },
    gameMode: null,
    isPaused: false,
    authUser: null,
    unreadCount: 0,
    inviteRoomId: null,
    onlineTournament: null,
    tournamentMatch: null,
    pendingTournamentInvite: null,
  };

  private listeners: Map<keyof AppState, Set<StateListener<any>>> = new Map();

  on<K extends keyof AppState>(key: K, listener: StateListener<K>): () => void {
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key)!.add(listener);
    return () => this.listeners.get(key)?.delete(listener);
  }

  get<K extends keyof AppState>(key: K): AppState[K] {
    return this.state[key];
  }

  set<K extends keyof AppState>(key: K, value: AppState[K]): void {
    this.state[key] = value;
    this.listeners.get(key)?.forEach(fn => fn(value));
  }

  merge<K extends keyof AppState>(key: K, partial: Partial<AppState[K]>): void {
    const current = this.state[key] as unknown as Record<string, unknown>;
    this.set(key, { ...current, ...(partial as unknown as Record<string, unknown>) } as unknown as AppState[K]);
  }

  resetScore(p1Name?: string, p2Name?: string): void {
    this.set('score', {
      player1: 0,
      player2: 0,
      player1Name: p1Name ?? 'PLAYER 1',
      player2Name: p2Name ?? 'PLAYER 2',
    });
  }

  saveSettings(): void {
    try {
      localStorage.setItem('pong_settings', JSON.stringify(this.get('settings')));
    } catch {}
  }

  loadSettings(): void {
    try {
      const raw = localStorage.getItem('pong_settings');
      if (raw) {
        const saved = JSON.parse(raw) as Partial<GameSettings>;
        this.merge('settings', saved);
      }
    } catch {}
  }
}

export const state = new StateManager();
