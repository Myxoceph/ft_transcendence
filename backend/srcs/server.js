import Fastify from 'fastify';
import 'dotenv/config';
import cors from '@fastify/cors';


const fastify = Fastify({
	logger: true,
});

await fastify.register(cors, {
origin: 'http://localhost:3000',
credentials: true,
});

fastify.get('/health', async () => {
return { status: 'ok' };
});

const start = async () => {
try {
	await fastify.listen({ port: 4000, host: '0.0.0.0' });
} catch (err) {
	fastify.log.error(err);
	process.exit(1);
}
};

start();
