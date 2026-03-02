
export interface PlayerInfo {
  alias: string;
  wins: number;
  losses: number;
}

export interface TournamentMatch {
  id: string;
  round: number;
  player1: string | null;
  player2: string | null;
  winner: string | null;
  played: boolean;
}

export interface TournamentState {
  players: PlayerInfo[];
  matches: TournamentMatch[][];
  currentRound: number;
  currentMatchIndex: number;
  started: boolean;
  finished: boolean;
  champion: string | null;
}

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
  tournament: TournamentState;
  score: GameScore;
  settings: GameSettings;
  gameMode: 'local' | 'tournament' | 'online' | null;
  isPaused: boolean;
  authUser: AuthUser | null;
  unreadCount: number;
  inviteRoomId: string | null;
  onlineTournament: OnlineTournamentState | null;
  tournamentMatch: TournamentMatchContext | null;
  pendingTournamentInvite: PendingTournamentInvite | null;
}

type StateListener<K extends keyof AppState> = (value: AppState[K]) => void;

const defaultTournament: TournamentState = {
  players: [],
  matches: [],
  currentRound: 0,
  currentMatchIndex: 0,
  started: false,
  finished: false,
  champion: null,
};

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
    tournament: { ...defaultTournament },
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

  initTournament(aliases: string[]): void {
    const players: PlayerInfo[] = aliases.map(alias => ({
      alias,
      wins: 0,
      losses: 0,
    }));

    const matches = this.generateBracket(players.map(p => p.alias));

    this.set('tournament', {
      players,
      matches,
      currentRound: 0,
      currentMatchIndex: 0,
      started: true,
      finished: false,
      champion: null,
    });
  }

  private generateBracket(aliases: string[]): TournamentMatch[][] {
    const size = nextPowerOf2(aliases.length);
    const padded = [...aliases];
    while (padded.length < size) padded.push('BYE');

    const rounds: TournamentMatch[][] = [];
    let matchId = 0;

    const round0: TournamentMatch[] = [];
    for (let i = 0; i < padded.length; i += 2) {
      round0.push({
        id: `m${matchId++}`,
        round: 0,
        player1: padded[i],
        player2: padded[i + 1] === 'BYE' ? null : padded[i + 1],
        winner: padded[i + 1] === 'BYE' ? padded[i] : null,
        played: padded[i + 1] === 'BYE',
      });
    }
    rounds.push(round0);

    let prevRoundSize = round0.length;
    let roundNum = 1;
    while (prevRoundSize > 1) {
      const nextRound: TournamentMatch[] = [];
      for (let i = 0; i < prevRoundSize / 2; i++) {
        nextRound.push({
          id: `m${matchId++}`,
          round: roundNum,
          player1: null,
          player2: null,
          winner: null,
          played: false,
        });
      }
      rounds.push(nextRound);
      prevRoundSize = nextRound.length;
      roundNum++;
    }

    this.propagateWinners(rounds, 0);

    return rounds;
  }

  private propagateWinners(rounds: TournamentMatch[][], round: number): void {
    if (round >= rounds.length - 1) return;

    const currentRound = rounds[round];
    const nextRound = rounds[round + 1];

    for (let i = 0; i < currentRound.length; i++) {
      const match = currentRound[i];
      if (match.winner) {
        const nextMatchIdx = Math.floor(i / 2);
        const isPlayer1Slot = i % 2 === 0;
        if (isPlayer1Slot) {
          nextRound[nextMatchIdx].player1 = match.winner;
        } else {
          nextRound[nextMatchIdx].player2 = match.winner;
        }

        const nm = nextRound[nextMatchIdx];
        if (nm.player1 && nm.player2 === null) {
          nm.winner = nm.player1;
          nm.played = true;
        }
      }
    }
  }

  recordMatchWinner(winner: string): boolean {
    const t = { ...this.get('tournament') };
    const match = t.matches[t.currentRound][t.currentMatchIndex];
    match.winner = winner;
    match.played = true;

    const loser = match.player1 === winner ? match.player2 : match.player1;
    t.players = t.players.map(p => {
      if (p.alias === winner) return { ...p, wins: p.wins + 1 };
      if (p.alias === loser) return { ...p, losses: p.losses + 1 };
      return p;
    });

    this.propagateWinners(t.matches, t.currentRound);

    const roundMatches = t.matches[t.currentRound];
    let nextMatchIndex = t.currentMatchIndex + 1;

    while (nextMatchIndex < roundMatches.length && roundMatches[nextMatchIndex].played) {
      nextMatchIndex++;
    }

    if (nextMatchIndex >= roundMatches.length) {
      const nextRound = t.currentRound + 1;
      if (nextRound >= t.matches.length) {
        t.finished = true;
        t.champion = winner;
        this.set('tournament', t);
        return true;
      }
      t.currentRound = nextRound;
      t.currentMatchIndex = 0;

      while (
        t.currentMatchIndex < t.matches[t.currentRound].length &&
        t.matches[t.currentRound][t.currentMatchIndex].played
      ) {
        t.currentMatchIndex++;
      }
    } else {
      t.currentMatchIndex = nextMatchIndex;
    }

    this.set('tournament', t);
    return t.finished;
  }

  getCurrentMatch(): TournamentMatch | null {
    const t = this.get('tournament');
    if (!t.started || t.finished) return null;
    return t.matches[t.currentRound]?.[t.currentMatchIndex] ?? null;
  }

  resetTournament(): void {
    this.set('tournament', { ...defaultTournament });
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

function nextPowerOf2(n: number): number {
  if (n <= 1) return 1;
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

export const state = new StateManager();
