# API Documentation

Base URL: `http://localhost:4000`

## Authentication

All authenticated endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

---

## Auth Endpoints

### Register User
```
POST /register
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response (201):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Errors:**
- 409: User already exists

---

### Login
```
POST /login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Errors:**
- 401: Invalid credentials

---

### Google OAuth Login
```
GET /auth/google
```

Redirects user to Google login page. After successful authentication, redirects to:
```
http://localhost:3000?token=<jwt_token>
```

**No request body required.**

---

### Google OAuth Callback
```
GET /auth/google/callback
```

Internal endpoint called by Google after authentication. Frontend should not call this directly.

---

## User Endpoints

### Get Current User
```
GET /me
```

**Authentication:** Required

**Response (200):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "username": "johndoe",
  "avatar_url": "/avatars/uuid.jpg",
  "status": "online",
  "created_at": "2026-01-15T10:30:00.000Z"
}
```

**Errors:**
- 404: User not found

---

### Update Username
```
PATCH /me
```

**Authentication:** Required

**Request Body:**
```json
{
  "username": "newusername"
}
```

**Validation:**
- Length: 3-20 characters
- Allowed characters: alphanumeric, underscore, hyphen
- Pattern: `^[a-zA-Z0-9_-]+$`

**Response (200):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "username": "newusername",
  "avatar_url": "/avatars/uuid.jpg",
  "status": "online",
  "created_at": "2026-01-15T10:30:00.000Z"
}
```

**Errors:**
- 409: Username already taken

---

### Upload Avatar
```
POST /me/avatar
```

**Authentication:** Required

**Request:**
- Content-Type: `multipart/form-data`
- Body: File upload (field name can be any)

**File Requirements:**
- Max size: 5MB
- Allowed types: JPEG, PNG, GIF, WebP
- File validated by MIME type and magic bytes

**Response (200):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "username": "johndoe",
  "avatar_url": "/avatars/a7f3e9b2-4c1d-4e8f-9a3b-7d6c5e4f3a2b.jpg",
  "status": "online",
  "created_at": "2026-01-15T10:30:00.000Z"
}
```

**Errors:**
- 400: No file uploaded / File too large / Invalid file type

---

### Get All Users
```
GET /users
```

**Authentication:** Required

**Response (200):**
```json
{
  "users": [
    {
      "id": 1,
      "email": "user1@example.com",
      "created_at": "2026-01-15T10:30:00.000Z"
    },
    {
      "id": 2,
      "email": "user2@example.com",
      "created_at": "2026-01-16T14:20:00.000Z"
    }
  ]
}
```

---

## Avatar Endpoints

### Get Avatar Image
```
GET /avatars/:filename
```

**Parameters:**
- `filename`: Avatar filename (UUID format with extension)

**Response (200):**
Binary image data with appropriate Content-Type header

**Errors:**
- 400: Invalid filename
- 404: Avatar not found

---

## Message Endpoints

### Get Conversation History
```
GET /messages/:userId
```

**Authentication:** Required

**Parameters:**
- `userId`: ID of the other user

**Query Parameters:**
- `limit` (optional): Number of messages (1-100, default: 50)
- `offset` (optional): Pagination offset (default: 0)

**Response (200):**
```json
{
  "messages": [
    {
      "id": 1,
      "sender_id": 1,
      "recipient_id": 2,
      "content": "Hello!",
      "created_at": "2026-01-15T10:30:00.000Z",
      "read": 0,
      "sender_username": "johndoe",
      "sender_avatar": "/avatars/uuid.jpg"
    }
  ]
}
```

**Errors:**
- 400: Cannot message yourself

---

### Mark Conversation as Read
```
PATCH /messages/:userId/read
```

**Authentication:** Required

**Parameters:**
- `userId`: ID of the other user

**Response (200):**
```json
{
  "success": true
}
```

---

### Get Unread Message Count
```
GET /messages/unread/count
```

**Authentication:** Required

**Response (200):**
```json
{
  "count": 5
}
```

---

### Get All Conversations
```
GET /conversations
```

**Authentication:** Required

**Response (200):**
```json
{
  "conversations": [
    {
      "user_id": 2,
      "username": "janedoe",
      "avatar_url": "/avatars/uuid.jpg",
      "status": "online",
      "last_message": "Hello there!",
      "last_message_at": "2026-01-15T10:30:00.000Z",
      "unread_count": 2
    }
  ]
}
```

---

## Tournament Endpoints

### Create Tournament
```
POST /tournaments
```

**Authentication:** Required

**Request Body:**
```json
{
  "name": "Weekly Championship",
  "maxPlayers": 8
}
```

**Validation:**
- `name`: 3-50 characters
- `maxPlayers`: Must be 4, 8, or 16 (optional, default: 8)

**Response (200):**
```json
{
  "tournament": {
    "id": 1,
    "name": "Weekly Championship",
    "status": "pending",
    "max_players": 8,
    "created_at": "2026-01-15T10:30:00.000Z",
    "started_at": null,
    "finished_at": null,
    "winner_id": null,
    "winner_username": null
  }
}
```

---

### Get All Tournaments
```
GET /tournaments
```

**Authentication:** Required

**Query Parameters:**
- `status` (optional): Filter by status (pending, active, finished)

**Response (200):**
```json
{
  "tournaments": [
    {
      "id": 1,
      "name": "Weekly Championship",
      "status": "pending",
      "max_players": 8,
      "created_at": "2026-01-15T10:30:00.000Z",
      "started_at": null,
      "finished_at": null,
      "winner_id": null,
      "winner_username": null,
      "participant_count": 3
    }
  ]
}
```

---

### Get Tournament Details
```
GET /tournaments/:id
```

**Authentication:** Required

**Parameters:**
- `id`: Tournament ID

**Response (200):**
```json
{
  "tournament": {
    "id": 1,
    "name": "Weekly Championship",
    "status": "pending",
    "max_players": 8,
    "created_at": "2026-01-15T10:30:00.000Z",
    "started_at": null,
    "finished_at": null,
    "winner_id": null,
    "winner_username": null
  },
  "participants": [
    {
      "id": 1,
      "tournament_id": 1,
      "user_id": 1,
      "joined_at": "2026-01-15T10:35:00.000Z",
      "placement": null,
      "username": "johndoe",
      "avatar_url": "/avatars/uuid.jpg"
    }
  ]
}
```

**Errors:**
- 404: Tournament not found

---

### Join Tournament
```
POST /tournaments/:id/join
```

**Authentication:** Required

**Parameters:**
- `id`: Tournament ID

**Response (200):**
```json
{
  "success": true
}
```

**Errors:**
- 404: Tournament not found
- 400: Tournament has already started or finished / Tournament is full
- 409: Already joined this tournament

---

### Start Tournament
```
POST /tournaments/:id/start
```

**Authentication:** Required

**Parameters:**
- `id`: Tournament ID

**Response (200):**
```json
{
  "success": true
}
```

**Errors:**
- 404: Tournament not found
- 400: Tournament has already started or finished / Need at least 2 participants

---

### Get Tournament Matches
```
GET /tournaments/:id/matches
```

**Authentication:** Required

**Parameters:**
- `id`: Tournament ID

**Response (200):**
```json
{
  "matches": [
    {
      "id": 1,
      "tournament_id": 1,
      "round": "quarterfinals",
      "match_number": 1,
      "player1_id": 1,
      "player2_id": 2,
      "player1_score": 0,
      "player2_score": 0,
      "winner_id": null,
      "status": "pending",
      "played_at": null,
      "player1_username": "johndoe",
      "player1_avatar": "/avatars/uuid.jpg",
      "player2_username": "janedoe",
      "player2_avatar": "/avatars/uuid2.jpg",
      "winner_username": null
    }
  ]
}
```

**Errors:**
- 404: Tournament not found

---

### Update Match Result
```
PATCH /matches/:id
```

**Authentication:** Required

**Parameters:**
- `id`: Match ID

**Request Body:**
```json
{
  "player1Score": 11,
  "player2Score": 7,
  "winnerId": 1
}
```

**Response (200):**
```json
{
  "match": {
    "id": 1,
    "tournament_id": 1,
    "round": "quarterfinals",
    "match_number": 1,
    "player1_id": 1,
    "player2_id": 2,
    "player1_score": 11,
    "player2_score": 7,
    "winner_id": 1,
    "status": "finished",
    "played_at": "2026-01-15T11:00:00.000Z",
    "player1_username": "johndoe",
    "player1_avatar": "/avatars/uuid.jpg",
    "player2_username": "janedoe",
    "player2_avatar": "/avatars/uuid2.jpg",
    "winner_username": "johndoe"
  }
}
```

**Errors:**
- 404: Match not found
- 400: Match already finished / Winner must be one of the players

---

## WebSocket

### Connect to WebSocket
```
GET /ws?token=<jwt_token>
```

WebSocket connection for real-time messaging and typing indicators.

**Connection:**
```javascript
const ws = new WebSocket('ws://localhost:4000/ws?token=YOUR_JWT_TOKEN');
```

**Incoming Messages:**

Welcome message on connect:
```json
{
  "type": "welcome",
  "user": {
    "id": 1,
    "email": "user@example.com"
  }
}
```

Direct message received:
```json
{
  "type": "direct_message",
  "id": 123,
  "sender_id": 2,
  "sender_username": "janedoe",
  "sender_avatar": "/avatars/uuid.jpg",
  "recipient_id": 1,
  "content": "Hello!",
  "created_at": "2026-01-15T10:30:00.000Z",
  "read": 0
}
```

Typing indicator:
```json
{
  "type": "typing",
  "user_id": 2,
  "is_typing": true
}
```

**Outgoing Messages:**

Send direct message:
```json
{
  "type": "direct_message",
  "recipientId": 2,
  "content": "Hello!"
}
```

Send typing indicator:
```json
{
  "type": "typing",
  "recipientId": 2,
  "isTyping": true
}
```

**Constraints:**
- Message content: 1-1000 characters
- Content is trimmed automatically
- Cannot message yourself
- Messages are saved to database and delivered in real-time if recipient is online

---

## Test Endpoint

### Protected Route
```
GET /protected
```

**Authentication:** Required

**Response (200):**
```json
{
  "message": "Authorized",
  "user": {
    "id": 1,
    "email": "user@example.com"
  }
}
```

Used for testing authentication functionality.

---

## Common Error Responses

### 400 Bad Request
```json
{
  "error": "Descriptive error message"
}
```

### 401 Unauthorized
```json
{
  "error": "Invalid credentials"
}
```

### 404 Not Found
```json
{
  "error": "Resource not found"
}
```

### 409 Conflict
```json
{
  "error": "Resource already exists"
}
```

### 500 Internal Server Error
```json
{
  "error": "Server error message"
}
```

---

## Notes

- All timestamps are in ISO 8601 format (UTC)
- JWT tokens expire after 1 hour
- File uploads must use multipart/form-data
- WebSocket requires token in query parameter, not Authorization header
- Avatar filenames use UUID format to prevent conflicts
- Default avatar for new users: `/avatars/00000000-0000-0000-0000-000000000000.jpg`
