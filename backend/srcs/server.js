import Fastify from 'fastify';
import 'dotenv/config';
import cors from '@fastify/cors';

import authRoutes from './routes/auth.js';
import protectedRoutes from './routes/protected.js';

const fastify = Fastify({ logger: true });

await fastify.register(cors, {
origin: 'http://localhost:3000',
credentials: true,
});

await fastify.register(authRoutes);
await fastify.register(protectedRoutes);

await fastify.listen({ port: 4000, host: '0.0.0.0' });
