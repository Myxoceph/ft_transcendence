import {
	sendFriendRequest,
	acceptFriendRequest,
	rejectFriendRequest,
	removeFriend,
	blockUser,
	unblockUser,
	getFriendsList,
	getPendingRequests,
	getSentRequests,
	checkFriendshipStatus,
	getFriendshipDetails,
	removeFriendOrRequest,
	getOnlineFriends,
	isBlocked,
	getBlockedUsers,
} from '../db/friends.js';
import { getUserById } from '../db/users.js';

export default async function friendsRoutes(fastify) {
	fastify.post(
		'/friends/:userId',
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
			const friendId = parseInt(request.params.userId, 10);

			if (currentUserId === friendId) {
				reply.code(400);
				return { error: 'Cannot send friend request to yourself' };
			}

			const friend = getUserById(friendId);
			if (!friend) {
				reply.code(404);
				return { error: 'User not found' };
			}

			if (isBlocked(currentUserId, friendId)) {
				reply.code(403);
				return { error: 'Cannot send friend request to this user' };
			}

			const status = checkFriendshipStatus(currentUserId, friendId);
			if (status === 'accepted') {
				reply.code(409);
				return { error: 'Already friends' };
			}
			if (status === 'pending') {
				reply.code(409);
				return { error: 'Friend request already sent' };
			}

			try {
				sendFriendRequest(currentUserId, friendId);

				const ws = fastify.websocketClients?.get(friendId);
				if (ws && ws.readyState === 1) {
					ws.send(
						JSON.stringify({
							type: 'friend:request',
							user_id: currentUserId,
							username: request.user.username || request.user.email,
						})
					);
				}

				return { success: true };
			} catch (err) {
				reply.code(500);
				return { error: 'Failed to send friend request' };
			}
		}
	);

	fastify.get(
		'/friends',
		{
			preHandler: fastify.authGuard,
		},
		async (request) => {
			const userId = request.user.id;
			const friends = getFriendsList(userId);

			return {
				friends: friends.map((f) => ({
					...f,
					user_id: f.id,
					is_online: f.status === 'online',
				})),
			};
		}
	);

	fastify.get(
		'/friends/requests',
		{
			preHandler: fastify.authGuard,
		},
		async (request) => {
			const userId = request.user.id;
			const mapReq = (r) => ({
				user_id: r.id,
				username: r.username,
				avatar_url: r.avatar_url,
				status: r.status,
				created_at: r.requested_at,
			});
			const incoming = getPendingRequests(userId).map(mapReq);
			const sent = getSentRequests(userId).map(mapReq);

			return { incoming, sent };
		}
	);

	fastify.get(
		'/friends/:userId/status',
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
		async (request) => {
			const currentUserId = request.user.id;
			const friendId = parseInt(request.params.userId, 10);
			const details = getFriendshipDetails(currentUserId, friendId);
			return { status: details.status };
		}
	);

	fastify.get(
		'/friends/sent',
		{
			preHandler: fastify.authGuard,
		},
		async (request) => {
			const userId = request.user.id;
			const requests = getSentRequests(userId);

			return { requests };
		}
	);

	fastify.patch(
		'/friends/:userId/accept',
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
			const friendId = parseInt(request.params.userId, 10);

			const status = checkFriendshipStatus(currentUserId, friendId);
			if (status !== 'pending') {
				reply.code(400);
				return { error: 'No pending friend request from this user' };
			}

			acceptFriendRequest(currentUserId, friendId);

			const ws = fastify.websocketClients?.get(friendId);
			if (ws && ws.readyState === 1) {
				ws.send(
					JSON.stringify({
						type: 'friend:accepted',
						user_id: currentUserId,
						username: request.user.username || request.user.email,
					})
				);
			}

			return { success: true };
		}
	);

	fastify.patch(
		'/friends/:userId/reject',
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
			const friendId = parseInt(request.params.userId, 10);

			const status = checkFriendshipStatus(currentUserId, friendId);
			if (status !== 'pending') {
				reply.code(400);
				return { error: 'No pending friend request from this user' };
			}

			rejectFriendRequest(currentUserId, friendId);

			return { success: true };
		}
	);

	fastify.delete(
		'/friends/:userId',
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
		async (request) => {
			const currentUserId = request.user.id;
			const friendId = parseInt(request.params.userId, 10);

			removeFriendOrRequest(currentUserId, friendId);

			return { success: true };
		}
	);

	fastify.post(
		'/friends/:userId/block',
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
			const blockedUserId = parseInt(request.params.userId, 10);

			if (currentUserId === blockedUserId) {
				reply.code(400);
				return { error: 'Cannot block yourself' };
			}

			const user = getUserById(blockedUserId);
			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}

			try {
				blockUser(currentUserId, blockedUserId);
				return { success: true };
			} catch (err) {
				if (err.code === 'SQLITE_CONSTRAINT') {
					reply.code(409);
					return { error: 'User already blocked' };
				}
				reply.code(500);
				return { error: 'Failed to block user' };
			}
		}
	);

	fastify.delete(
		'/friends/:userId/block',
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
			const blockedUserId = parseInt(request.params.userId, 10);

			unblockUser(currentUserId, blockedUserId);

			return { success: true };
		}
	);

	fastify.get(
		'/friends/blocked',
		{
			preHandler: fastify.authGuard,
		},
		async (request) => {
			const userId = request.user.id;
			const blocked = getBlockedUsers(userId);

			return { blocked };
		}
	);

	fastify.get(
		'/friends/online',
		{
			preHandler: fastify.authGuard,
		},
		async (request) => {
			const userId = request.user.id;
			const friends = getOnlineFriends(userId);

			return { friends };
		}
	);
}
