import { getUserById } from '../db/users.js';

export default async function meRoutes(fastify) {
	fastify.get(
		'/me',
		{
			preHandler: fastify.authGuard,
		},
		async (request, reply) => {
			const userId = request.user.id;

			const user = getUserById(userId);

			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}

			return {
				id: user.id,
				email: user.email,
				created_at: user.created_at,
			};
		}
	);
}
