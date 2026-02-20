
// USER

export interface User {
  id: number;
  email: string;
  username: string | null;
  avatar_url: string | null;
  status: 'online' | 'offline';
  created_at: string;
}

export interface PublicUser {
  id: number;
  email: string;
  created_at: string;
}

// AUTH


export interface AuthResponse {
  token: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

// ERRORS


export interface ApiError {
  error: string;
}

export interface ApiSuccess {
  success: true;
}
