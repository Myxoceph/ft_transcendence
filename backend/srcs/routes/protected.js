import { authGuard } from '../plugins/auth.js';

export default async function protectedRoutes(fastify) {
	fastify.get(
		'/protected',
		{
			preHandler: authGuard,
		},
		async (request) => {
			return {
				message: 'Authorized',
				user: request.user,
			};
		}
	);
}
