import Fastify from 'fastify';
import 'dotenv/config';
import websocket from '@fastify/websocket';
import corsPlugin from './plugins/cors.js';
import multipartPlugin from './plugins/multipart.js';
import { authGuard } from './plugins/auth.js';
import './db/migrate.js';
import wsRoutes from './routes/ws.js';
import authRoutes from './routes/auth.js';
import protectedRoutes from './routes/protected.js';
import usersRoutes from './routes/users.js';
import meRoutes from './routes/me.js';
import avatarsRoutes from './routes/avatars.js';
import messagesRoutes from './routes/messages.js';

const fastify = Fastify({ logger: true });

await fastify.register(corsPlugin);
await fastify.register(multipartPlugin);
fastify.decorate('authGuard', authGuard);
await fastify.register(websocket);
await fastify.register(wsRoutes);
await fastify.register(authRoutes);
await fastify.register(protectedRoutes);
await fastify.register(usersRoutes);
await fastify.register(meRoutes);
await fastify.register(avatarsRoutes);
await fastify.register(messagesRoutes);

await fastify.listen({ port: 4000, host: '0.0.0.0' });
