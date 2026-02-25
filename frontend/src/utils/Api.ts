
export const BASE_URL = `http://${window.location.hostname}:4000`;
export const WS_BASE  = `ws://${window.location.hostname}:3001`;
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
  created_at: string;
}

