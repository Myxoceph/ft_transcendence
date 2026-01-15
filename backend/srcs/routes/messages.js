import {
	getMessagesBetweenUsers,
	markConversationAsRead,
	getUnreadCount,
	getConversations,
} from '../db/messages.js';

export default async function messagesRoutes(fastify) {
	fastify.get(
		'/messages/:userId',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['userId'],
					properties: {
						userId: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
				querystring: {
					type: 'object',
					properties: {
						limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
						offset: { type: 'integer', minimum: 0, default: 0 },
					},
				},
			},
		},
		async (request, reply) => {
			const currentUserId = request.user.id;
			const otherUserId = parseInt(request.params.userId, 10);
			const { limit = 50, offset = 0 } = request.query;

			if (currentUserId === otherUserId) {
				reply.code(400);
				return { error: 'Cannot message yourself' };
			}

			const messages = getMessagesBetweenUsers(currentUserId, otherUserId, limit, offset);

			return { messages };
		}
	);

	fastify.patch(
		'/messages/:userId/read',
		{
			preHandler: fastify.authGuard,
			schema: {
				params: {
					type: 'object',
					required: ['userId'],
					properties: {
						userId: { type: 'string', pattern: '^[0-9]+$' },
					},
				},
			},
		},
		async (request, reply) => {
			const currentUserId = request.user.id;
			const otherUserId = parseInt(request.params.userId, 10);

			markConversationAsRead(currentUserId, otherUserId);

			return { success: true };
		}
	);

	fastify.get(
		'/messages/unread/count',
		{
			preHandler: fastify.authGuard,
		},
		async (request, reply) => {
			const userId = request.user.id;
			const result = getUnreadCount(userId);

			return { count: result.count };
		}
	);

	fastify.get(
		'/conversations',
		{
			preHandler: fastify.authGuard,
		},
		async (request, reply) => {
			const userId = request.user.id;
			const conversations = getConversations(userId);

			return { conversations };
		}
	);
}
