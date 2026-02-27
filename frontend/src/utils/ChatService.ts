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

type ChatEventType = 'connected' | 'disconnected' | 'message' | 'typing' | 'error' | 'friend:online' | 'friend:offline' | 'friend:request' | 'friend:accepted';
type ChatListener<T = unknown> = (payload: T) => void;

class ChatServiceClass {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalClose = false;
  private reconnectDelay   = 3000;
  private maxRetries       = 5;
  private retryCount       = 0;
  private listeners        = new Map<ChatEventType, Set<ChatListener>>();

}

export const ChatService = new ChatServiceClass();
