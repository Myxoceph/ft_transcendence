# ft_transcendence

A full-stack, real-time multiplayer **3D Pong** web app: the final project of the 42 Common Core.

Play locally on one keyboard, against another player online, or in an online tournament. Around the game there's a full social layer: accounts, two-factor authentication, Google sign-in, friends, live chat, profiles and match history.

## Features

**Game**
- 3D Pong rendered with **Babylon.js** on top of a small entity-component-system engine (`frontend/src/game/engine/ecs`)
- Three modes: **local** (two players, one keyboard), **online 1v1** and **online tournament**
- Online matches are **server-authoritative**: the backend runs the physics (`backend/srcs/game/Physics.js`) and streams the state to both players over a WebSocket
- Handles disconnects: the remaining player is notified and the match is closed cleanly
- Touch controls for mobile

**Accounts and security**
- Email/password registration with **bcrypt**-hashed passwords and **JWT** sessions
- **Google OAuth** sign-in
- **TOTP two-factor authentication** (QR code setup with any authenticator app)
- HTTPS everywhere, with a self-signed certificate generated on first run

**Social**
- Friend requests, friend list and blocking
- Real-time chat over WebSockets, with unread counts
- Profiles with avatar upload, stats (wins and losses) and match and tournament history
- UI in English, Turkish and French

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | TypeScript (no framework), Babylon.js, Tailwind CSS, hash-based router, custom state manager |
| Backend | Node.js 20, Fastify 5, `@fastify/websocket`, `@fastify/multipart`, `@fastify/static` |
| Auth | bcryptjs, jsonwebtoken, otplib (TOTP), qrcode, Google OAuth 2.0 |
| Database | SQLite via better-sqlite3 (WAL mode), plain SQL migrations |
| Infrastructure | Docker (multi-stage build), Docker Compose, Make |

## Architecture

```
Browser (TypeScript SPA + Babylon.js)
   │  HTTPS (REST)          WSS /ws (game state, chat, presence)
   ▼
Fastify server (one container, port 4000 → host 3000)
   ├── routes/      auth, google-auth, 2fa, me, users, friends, messages, stats, avatars, ws
   ├── game/        GameRoom, GameState, Physics, Player, TournamentManager
   ├── db/          users, friends, messages, tournaments, stats + SQL migrations
   └── serves the built frontend as static files
   ▼
SQLite file (mounted volume)
```

The Docker image builds the frontend first, then copies the compiled files into the backend image; one container serves both the API and the SPA.

## Getting started

Requirements: Docker with Docker Compose, Make and OpenSSL.

1. Create a `.env` file in the project root:

   ```env
   JWT_SECRET=change-me
   FRONTEND_URL=https://localhost:3000
   GOOGLE_CLIENT_ID=your-google-oauth-client-id
   GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
   GOOGLE_CALLBACK_URL=https://localhost:3000/auth/google/callback
   # DB_PATH=srcs/db/transcendence.sqlite   # optional
   ```

2. Build and start:

   ```bash
   make            # creates the certificates if missing, then docker compose up --build
   ```

3. Open **https://localhost:3000** and accept the self-signed certificate.

| Command | What it does |
|---|---|
| `make` | Set up certificates and start the stack |
| `make down` | Stop the containers |
| `make logs` | Follow the logs |
| `make sh-web` | Open a shell in the app container |
| `make fclean` | Remove containers, images, volumes, certificates and the database |

Database migrations run automatically when the container starts.

## Project structure

```
ft_transcendence/
├── backend/
│   └── srcs/
│       ├── server.js        Fastify setup (HTTPS, CORS, plugins, routes, static files)
│       ├── plugins/auth.js  JWT auth guard
│       ├── routes/          REST endpoints and the WebSocket handler
│       ├── game/            server-side game rooms, physics and tournaments
│       └── db/              data access and SQL migrations
├── frontend/
│   └── src/
│       ├── core/            router, state manager, i18n
│       ├── screens/         auth, menu, game, chat, profile, settings, tournament
│       ├── game/engine/     ECS engine, physics, input, rendering, touch controls
│       └── utils/           API and chat clients
├── Dockerfile
├── docker-compose.yml
└── Makefile
```

## Team

- **Ahmet Bakırcan**: backend, database, authentication and 2FA, WebSocket server, server-side game logic
- **Mustafa Baypara**: frontend screens and UI
- **Doğukan Hazar Erkovan**: Docker and deployment setup
- **Yiğit Top**: game engine and networking on the client
