import {
	createTournament,
	getTournamentById,
	getAllTournaments,
	joinTournament,
	getTournamentParticipants,
	getParticipantCount,
	isUserInTournament,
	startTournament,
	finishTournament,
	createMatch,
	getMatchById,
	getTournamentMatches,
	updateMatchResult,
	updateParticipantPlacement,
} from '../db/tournaments.js';

export default async function tournamentsRoutes(fastify) {
	fastify.post(
		'/tournaments',
		{
			preHandler: fastify.authGuard,
			schema: {
				body: {
					type: 'object',
					required: ['name'],
					additionalProperties: false,
					properties: {
						name: { type: 'string', minLength: 3, maxLength: 50 },
						maxPlayers: { type: 'integer', enum: [4, 8, 16] },
					},
				},
			},
		},
		async (request, reply) => {
			const { name, maxPlayers = 8 } = request.body;

			const result = createTournament({ name, maxPlayers });
			const tournament = getTournamentById(result.lastInsertRowid);

			return { tournament };
		}
	);

	fastify.get(
		'/tournaments',
		{
			preHandler: fastify.authGuard,
			schema: {
				querystring: {
					type: 'object',
					properties: {
						status: { type: 'string', enum: ['pending', 'active', 'finished'] },
					},
				},
			},
		},
		async (request, reply) => {
			const { status } = request.query;
			const tournaments = getAllTournaments(status);

			return { tournaments };
		}
	);

	fastify.get(
		'/tournaments/:id',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: {
						id: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
			},
		},
		async (request, reply) => {
			const tournamentId = parseInt(request.params.id, 10);
			const tournament = getTournamentById(tournamentId);

			if (!tournament) {
				reply.code(404);
				return { error: 'Tournament not found' };
			}

			const participants = getTournamentParticipants(tournamentId);

			return { tournament, participants };
		}
	);

	fastify.post(
		'/tournaments/:id/join',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: {
						id: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
			},
		},
		async (request, reply) => {
			const userId = request.user.id;
			const tournamentId = parseInt(request.params.id, 10);

			const tournament = getTournamentById(tournamentId);

			if (!tournament) {
				reply.code(404);
				return { error: 'Tournament not found' };
			}

			if (tournament.status !== 'pending') {
				reply.code(400);
				return { error: 'Tournament has already started or finished' };
			}

			if (isUserInTournament(tournamentId, userId)) {
				reply.code(409);
				return { error: 'Already joined this tournament' };
			}

			const count = getParticipantCount(tournamentId);
			if (count.count >= tournament.max_players) {
				reply.code(400);
				return { error: 'Tournament is full' };
			}

			joinTournament(tournamentId, userId);

			return { success: true };
		}
	);

	fastify.post(
		'/tournaments/:id/start',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: {
						id: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
			},
		},
		async (request, reply) => {
			const tournamentId = parseInt(request.params.id, 10);

			const tournament = getTournamentById(tournamentId);

			if (!tournament) {
				reply.code(404);
				return { error: 'Tournament not found' };
			}

			if (tournament.status !== 'pending') {
				reply.code(400);
				return { error: 'Tournament has already started or finished' };
			}

			const count = getParticipantCount(tournamentId);
			if (count.count < 2) {
				reply.code(400);
				return { error: 'Need at least 2 participants to start tournament' };
			}

			startTournament(tournamentId);

			return { success: true };
		}
	);

	fastify.get(
		'/tournaments/:id/matches',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: {
						id: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
			},
		},
		async (request, reply) => {
			const tournamentId = parseInt(request.params.id, 10);

			const tournament = getTournamentById(tournamentId);

			if (!tournament) {
				reply.code(404);
				return { error: 'Tournament not found' };
			}

			const matches = getTournamentMatches(tournamentId);

			return { matches };
		}
	);

	fastify.post(
		'/tournaments/:id/matches',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: {
						id: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
				body: {
					type: 'object',
					required: ['round', 'matchNumber', 'player1Id', 'player2Id'],
					additionalProperties: false,
					properties: {
						round:       { type: 'string', enum: ['quarterfinals', 'semifinals', 'finals'] },
						matchNumber: { type: 'integer', minimum: 1 },
						player1Id:   { type: 'integer' },
						player2Id:   { type: 'integer' },
					},
				},
			},
		},
		async (request, reply) => {
			const tournamentId = parseInt(request.params.id, 10);
			const { round, matchNumber, player1Id, player2Id } = request.body;

			const tournament = getTournamentById(tournamentId);
			if (!tournament) {
				reply.code(404);
				return { error: 'Tournament not found' };
			}

			if (tournament.status !== 'active') {
				reply.code(400);
				return { error: 'Tournament must be active to create matches' };
			}

			if (player1Id === player2Id) {
				reply.code(400);
				return { error: 'Players must be different' };
			}

			if (!isUserInTournament(tournamentId, player1Id) || !isUserInTournament(tournamentId, player2Id)) {
				reply.code(400);
				return { error: 'Both players must be participants of this tournament' };
			}

			const result = createMatch({ tournamentId, round, matchNumber, player1Id, player2Id });
			const match  = getMatchById(result.lastInsertRowid);

			reply.code(201);
			return { match };
		}
	);

	fastify.patch(
		'/matches/:id',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['id'],
					properties: {
						id: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
				body: {
					type: 'object',
					required: ['player1Score', 'player2Score', 'winnerId'],
					additionalProperties: false,
					properties: {
						player1Score: { type: 'integer', minimum: 0 },
						player2Score: { type: 'integer', minimum: 0 },
						winnerId: { type: 'integer' },
					},
				},
			},
		},
		async (request, reply) => {
			const matchId = parseInt(request.params.id, 10);
			const { player1Score, player2Score, winnerId } = request.body;

			const match = getMatchById(matchId);

			if (!match) {
				reply.code(404);
				return { error: 'Match not found' };
			}

			if (match.status === 'finished') {
				reply.code(400);
				return { error: 'Match already finished' };
			}

			if (winnerId !== match.player1_id && winnerId !== match.player2_id) {
				reply.code(400);
				return { error: 'Winner must be one of the players' };
			}

			updateMatchResult(matchId, player1Score, player2Score, winnerId);

			const updatedMatch = getMatchById(matchId);

			return { match: updatedMatch };
		}
	);
}
