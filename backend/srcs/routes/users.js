import { getAllUsers } from '../db/users.js';

export default async function usersRoutes(fastify) {
	fastify.get(
		'/users',
		{
			preHandler: fastify.authGuard,
		},
		async () => {
			const users = getAllUsers();
			return { users };
		}
	);
}
