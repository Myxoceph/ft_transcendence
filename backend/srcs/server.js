import Fastify from 'fastify';
import 'dotenv/config';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import wsRoutes from './routes/ws.js';
import './db/migrate.js';
import authRoutes from './routes/auth.js';
import protectedRoutes from './routes/protected.js';
import usersRoutes from './routes/users.js';
import meRoutes from './routes/me.js';
import { authGuard } from './plugins/auth.js';


const fastify = Fastify({ logger: true });

await fastify.register(cors, {
	origin: 'http://localhost:3000',
	credentials: true,
});

fastify.decorate('authGuard', authGuard);
await fastify.register(websocket);
await fastify.register(wsRoutes);
await fastify.register(authRoutes);
await fastify.register(protectedRoutes);
await fastify.register(usersRoutes);
await fastify.register(meRoutes);

await fastify.listen({ port: 4000, host: '0.0.0.0' });
