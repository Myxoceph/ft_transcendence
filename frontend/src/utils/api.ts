
// Use the same origin the page was served from — works for both local dev
// (where Fastify runs on whatever port) and production (port 443 via Docker).
export const BASE_URL = window.location.origin;
export const WS_BASE  = `wss://${window.location.host}`;
const TOKEN_KEY = 'pong_auth_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function isLoggedIn(): boolean {
  return !!getToken();
}

export interface AuthUser {
  id: number;
  email: string;
  username: string | null;
  avatar_url: string | null;
  status: string;
  language: string;
  two_fa_enabled: number; // 0 = disabled, 1 = enabled
  created_at: string;
}

export function consumeGoogleToken(): string | null {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  if (token) {
    setToken(token);
    const clean = window.location.pathname + window.location.hash;
    window.history.replaceState({}, '', clean);
    return token;
  }
  return null;
}

export interface ApiError {
  error: string;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  withAuth = true
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  };

  if (withAuth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && withAuth) {
    clearToken();
    try {
      const { state } = await import('../core/StateManager.js');
      state.set('authUser', null);
    } catch {}
    if (!window.location.hash.includes('/auth')) {
      window.location.hash = '#/auth';
    }
    throw new Error('Session expired. Please log in again.');
  }

  if (!res.ok) {
    throw new Error((data as ApiError).error || `HTTP ${res.status}`);
  }

  return data as T;
}

export async function apiRegister(
  email: string,
  password: string
): Promise<{ token: string }> {
  const res = await request<{ token: string }>(
    '/register',
    { method: 'POST', body: JSON.stringify({ email, password }) },
    false
  );
  setToken(res.token);
  return res;
}

export interface LoginResponse {
  token?: string;
  requires2FA?: boolean;
  tempToken?: string;
}

export async function apiLogin(
  email: string,
  password: string
): Promise<LoginResponse> {
  const res = await request<LoginResponse>(
    '/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
    false
  );
  // Sadece tam JWT varsa kaydet
  if (res.token) setToken(res.token);
  return res;
}

export interface TwoFASetupResponse {
  qrCode: string;
  secret: string;
}

export async function api2FASetup(): Promise<TwoFASetupResponse> {
  return request<TwoFASetupResponse>('/2fa/setup', { method: 'POST' });
}

export async function api2FAVerify(code: string): Promise<{ success: boolean }> {
  return request('/2fa/verify', { method: 'POST', body: JSON.stringify({ code }) });
}

export async function api2FADisable(code: string): Promise<{ success: boolean }> {
  return request('/2fa/disable', { method: 'POST', body: JSON.stringify({ code }) });
}

export async function api2FAAuthenticate(
  tempToken: string,
  code: string
): Promise<{ token: string }> {
  const res = await request<{ token: string }>(
    '/2fa/authenticate',
    { method: 'POST', body: JSON.stringify({ tempToken, code }) },
    false
  );
  setToken(res.token);
  return res;
}

export function redirectToGoogle(): void {
  window.location.href = `${BASE_URL}/auth/google`;
}

export async function apiGetMe(): Promise<AuthUser> {
  return request<AuthUser>('/me');
}

export async function apiUpdateUsername(username: string): Promise<AuthUser> {
  return request<AuthUser>('/me', {
    method: 'PATCH',
    body: JSON.stringify({ username }),
  });
}

export async function apiSetLanguage(language: string): Promise<void> {
  await request('/me/language', {
    method: 'PATCH',
    body: JSON.stringify({ language }),
  });
}

export async function apiUpdateEmail(email: string): Promise<AuthUser> {
  return request('/me/email', {
    method: 'PATCH',
    body: JSON.stringify({ email }),
  });
}

export async function apiChangePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean }> {
  return request('/me/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function apiUploadAvatar(file: File): Promise<AuthUser> {
  const token = getToken();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${BASE_URL}/me/avatar`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as ApiError).error || `HTTP ${res.status}`);
  return data as AuthUser;
}

export interface UserSummary {
  id: number;
  email: string;
  username: string | null;
  avatar_url: string | null;
  status: string;
  created_at: string;
}

export async function apiGetUsers(): Promise<{ users: UserSummary[] }> {
  return request('/users');
}

export interface Message {
  id: number;
  sender_id: number;
  sender_username: string;
  sender_avatar: string | null;
  recipient_id: number;
  content: string;
  created_at: string;
  read: number;
}

export interface Conversation {
  user_id: number;
  username: string | null;
  avatar_url: string | null;
  status: string;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
}

export async function apiGetMessages(
  userId: number,
  limit = 50,
  offset = 0
): Promise<{ messages: Message[] }> {
  return request(`/messages/${userId}?limit=${limit}&offset=${offset}`);
}

export async function apiMarkRead(userId: number): Promise<{ success: boolean }> {
  return request(`/messages/${userId}/read`, { method: 'PATCH' });
}

export async function apiGetUnreadCount(): Promise<{ count: number }> {
  return request('/messages/unread/count');
}

export async function apiGetConversations(): Promise<{ conversations: Conversation[] }> {
  return request('/conversations');
}

export type FriendStatus = 'none' | 'friends' | 'request_sent' | 'request_received' | 'blocked_by_me' | 'blocked_by_them';

export interface Friend {
  user_id: number;
  username: string | null;
  avatar_url: string | null;
  status: string;
  is_online: boolean;
  friends_since: string;
}

export interface FriendRequest {
  id: number;
  user_id: number;
  username: string | null;
  avatar_url: string | null;
  status: string;
  created_at: string;
}

export async function apiGetFriends(): Promise<{ friends: Friend[] }> {
  return request('/friends');
}

export async function apiGetFriendRequests(): Promise<{ incoming: FriendRequest[]; sent: FriendRequest[] }> {
  return request('/friends/requests');
}

export async function apiGetFriendStatus(userId: number): Promise<{ status: FriendStatus }> {
  return request(`/friends/${userId}/status`);
}

export async function apiSendFriendRequest(userId: number): Promise<{ success: boolean }> {
  return request(`/friends/${userId}`, { method: 'POST' });
}

export async function apiAcceptFriendRequest(userId: number): Promise<{ success: boolean }> {
  return request(`/friends/${userId}/accept`, { method: 'PATCH' });
}

export async function apiRemoveFriend(userId: number): Promise<{ success: boolean }> {
  return request(`/friends/${userId}`, { method: 'DELETE' });
}

export async function apiBlockUser(userId: number): Promise<{ success: boolean }> {
  return request(`/friends/${userId}/block`, { method: 'POST' });
}

export async function apiUnblockUser(userId: number): Promise<{ success: boolean }> {
  return request(`/friends/${userId}/block`, { method: 'DELETE' });
}

export interface UserStats {
  wins: number;
  losses: number;
  total_games: number;
  online_wins: number;
  online_losses: number;
  online_total: number;
  tournament_wins: number;
  tournament_losses: number;
  tournament_total: number;
}

export interface UserStatsResponse {
  user_id: number;
  username: string | null;
  stats: UserStats;
}

export interface MatchHistoryEntry {
  id: number;
  mode: 'online' | 'tournament';
  played_at: string | null;
  tournament_id: number | null;
  opponent_id: number;
  opponent_username: string | null;
  opponent_avatar: string | null;
  user_score: number;
  opponent_score: number;
  result: 'win' | 'loss' | 'draw';
}

export async function apiGetUserStats(userId: number): Promise<UserStatsResponse> {
  return request(`/users/${userId}/stats`);
}

export async function apiGetUserMatchHistory(userId: number): Promise<{ user_id: number; username: string | null; match_history: MatchHistoryEntry[] }> {
  return request(`/users/${userId}/match-history`);
}

export async function apiGetMyStats(): Promise<{ stats: UserStats }> {
  return request('/me/stats');
}

export async function apiGetMyMatchHistory(): Promise<{ match_history: MatchHistoryEntry[] }> {
  return request('/me/match-history');
}

export interface TournamentHistoryEntry {
  tournament_id: number;
  tournament_name: string;
  tournament_status: string;
  created_at: string;
  finished_at: string | null;
  max_players: number;
  placement: number | null;
  winner_username: string | null;
  winner_id: number | null;
}

export async function apiGetMyTournamentHistory(): Promise<{ tournament_history: TournamentHistoryEntry[] }> {
  return request('/me/tournament-history');
}

export async function apiGetUserTournamentHistory(userId: number): Promise<{ tournament_history: TournamentHistoryEntry[] }> {
  return request(`/users/${userId}/tournament-history`);
}

export interface Tournament {
  id: number;
  name: string;
  status: 'pending' | 'active' | 'finished';
  max_players: number;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  winner_id: number | null;
}

export async function apiCreateTournament(
  name: string,
  maxPlayers: 4 | 8 | 16 = 8
): Promise<{ tournament: Tournament }> {
  return request('/tournaments', {
    method: 'POST',
    body: JSON.stringify({ name, maxPlayers }),
  });
}

export async function apiGetTournaments(
  status?: 'pending' | 'active' | 'finished'
): Promise<{ tournaments: Tournament[] }> {
  const qs = status ? `?status=${status}` : '';
  return request(`/tournaments${qs}`);
}

export async function apiGetTournament(
  id: number
): Promise<{ tournament: Tournament; participants: unknown[] }> {
  return request(`/tournaments/${id}`);
}

export async function apiJoinTournament(
  id: number
): Promise<{ success: boolean }> {
  return request(`/tournaments/${id}/join`, { method: 'POST' });
}

export async function apiStartTournament(
  id: number
): Promise<{ success: boolean }> {
  return request(`/tournaments/${id}/start`, { method: 'POST' });
}

export async function apiGetMatches(
  id: number
): Promise<{ matches: unknown[] }> {
  return request(`/tournaments/${id}/matches`);
}

export async function apiSubmitMatchResult(
  matchId: number,
  player1Score: number,
  player2Score: number,
  winnerId: number
): Promise<{ match: unknown }> {
  return request(`/matches/${matchId}`, {
    method: 'PATCH',
    body: JSON.stringify({ player1Score, player2Score, winnerId }),
  });
}
