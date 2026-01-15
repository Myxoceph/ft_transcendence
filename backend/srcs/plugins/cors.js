import cors from '@fastify/cors';

export default async function corsPlugin(fastify) {
	await fastify.register(cors, {
		origin: (origin, cb) => {
			if (!origin || origin.includes(':3000') || origin.includes('localhost')) {
				cb(null, true);
			} else {
				cb(new Error('Not allowed by CORS'));
			}
		},
		credentials: true,
		methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
	});
}
