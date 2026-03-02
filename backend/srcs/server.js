import Fastify from 'fastify';
import { config } from 'dotenv';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import staticFiles from '@fastify/static';
import { authGuard } from './plugins/auth.js';
import './db/migrate.js';
import wsRoutes from './routes/ws.js';
import authRoutes from './routes/auth.js';
import googleAuthRoutes from './routes/google-auth.js';
import protectedRoutes from './routes/protected.js';
import usersRoutes from './routes/users.js';
import meRoutes from './routes/me.js';
import avatarsRoutes from './routes/avatars.js';
import messagesRoutes from './routes/messages.js';
import tournamentsRoutes from './routes/tournaments.js';
import friendsRoutes from './routes/friends.js';
import twoFARoutes from './routes/2fa.js';
import statsRoutes from './routes/stats.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, '../.env') });

const fastify = Fastify({
	logger: true,
	https: {
		key:  readFileSync(join(__dirname, '../certs/key.pem')),
		cert: readFileSync(join(__dirname, '../certs/cert.pem')),
	},
});

await fastify.register(cors, {
	origin: (origin, cb) => {
		if (!origin) {
			return cb(null, true);
		}

		const allowed = (process.env.FRONTEND_URL ?? 'https://localhost:4000');
		if (origin === allowed) return cb(null, true);

		if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
			return cb(null, true);
		}
		try {
			const url = new URL(origin);
			const host = url.hostname;
			const isPrivate =
				/^10\./.test(host) ||
				/^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
				/^192\.168\./.test(host);
			if (isPrivate) return cb(null, true);
		} catch (_) {}

		return cb(null, false);
	},
	credentials: true,
	methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
});

await fastify.register(multipart, {
	limits: {
		fileSize: 5 * 1024 * 1024,
		files: 1,
	},
});

fastify.decorate('authGuard', authGuard);
await fastify.register(websocket);
await fastify.register(wsRoutes);
await fastify.register(googleAuthRoutes);
await fastify.register(authRoutes);
await fastify.register(protectedRoutes);
await fastify.register(usersRoutes);
await fastify.register(meRoutes);
await fastify.register(avatarsRoutes);
await fastify.register(tournamentsRoutes);
await fastify.register(friendsRoutes);
await fastify.register(messagesRoutes);
await fastify.register(twoFARoutes);
await fastify.register(statsRoutes);

await fastify.register(staticFiles, {
	root: join(__dirname, '../../frontend/public'),
	prefix: '/',
	wildcard: false,
});

fastify.setNotFoundHandler((_request, reply) => {
	reply.sendFile('index.html');
});

await fastify.listen({ port: 4000, host: '0.0.0.0' });
