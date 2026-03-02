import { getUserById } from '../db/users.js';
import { getUserStats, getMatchHistory } from '../db/stats.js';
import { getUserTournamentHistory } from '../db/tournaments.js';

export default async function statsRoutes(fastify) {

	fastify.get('/me/stats', { preHandler: [fastify.authGuard] }, async (request, reply) => {
		const stats = getUserStats(request.user.id);
		return { stats };
	});

	fastify.get('/me/match-history', { preHandler: [fastify.authGuard] }, async (request, reply) => {
		const history = getMatchHistory(request.user.id);
		return { match_history: history };
	});

	fastify.get(
		'/users/:id/stats',
		{
			preHandler: [fastify.authGuard],
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: { id: { type: 'string', pattern: '^[0-9]+$' } },
				},
			},
		},
		async (request, reply) => {
			const targetId = Number(request.params.id);

			const user = getUserById(targetId);
			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}

			const stats = getUserStats(targetId);
			return { user_id: targetId, username: user.username, stats };
		}
	);

	fastify.get(
		'/users/:id/match-history',
		{
			preHandler: [fastify.authGuard],
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: { id: { type: 'string', pattern: '^[0-9]+$' } },
				},
			},
		},
		async (request, reply) => {
			const targetId = Number(request.params.id);

			const user = getUserById(targetId);
			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}

			const history = getMatchHistory(targetId);
			return { user_id: targetId, username: user.username, match_history: history };
		}
	);

	fastify.get('/me/tournament-history', { preHandler: [fastify.authGuard] }, async (request, reply) => {
		const history = getUserTournamentHistory(request.user.id);
		return { tournament_history: history };
	});

	fastify.get(
		'/users/:id/tournament-history',
		{
			preHandler: [fastify.authGuard],
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: { id: { type: 'string', pattern: '^[0-9]+$' } },
				},
			},
		},
		async (request, reply) => {
			const targetId = Number(request.params.id);
			const user = getUserById(targetId);
			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}
			const history = getUserTournamentHistory(targetId);
			return { user_id: targetId, username: user.username, tournament_history: history };
		}
	);
}
