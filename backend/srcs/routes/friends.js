import {
	sendFriendRequest,
	acceptFriendRequest,
	blockUser,
	unblockUser,
	getFriendsList,
	getPendingRequests,
	getSentRequests,
	checkFriendshipStatus,
	getFriendshipDetails,
	removeFriendOrRequest,
	isBlocked,
} from '../db/friends.js';
import { getUserById } from '../db/users.js';
import { connectedUsers } from './ws.js';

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
		async (request) => {
			const currentUserId = request.user.id;
			const friendId = parseInt(request.params.userId, 10);

			if (currentUserId === friendId) {
				return { success: false, error: 'Cannot send friend request to yourself' };
			}

			const friend = getUserById(friendId);
			if (!friend) {
				return { success: false, error: 'User not found' };
			}

			if (isBlocked(currentUserId, friendId)) {
				return { success: false, error: 'Cannot send friend request to this user' };
			}

			const status = checkFriendshipStatus(currentUserId, friendId);
			if (status === 'accepted') {
				return { success: false, error: 'Already friends' };
			}
			if (status === 'pending') {
				// Check direction: if they sent us a request, auto-accept it
				const details = getFriendshipDetails(currentUserId, friendId);
				if (details.status === 'request_received') {
					acceptFriendRequest(currentUserId, friendId);

					const ws = connectedUsers.get(friendId);
					if (ws && ws.readyState === 1) {
						const currentUser = getUserById(currentUserId);
						ws.send(
							JSON.stringify({
								type: 'friend:accepted',
								user_id: currentUserId,
								username: currentUser?.username || request.user.email,
							})
						);
					}

					return { success: true, message: 'Friend request accepted' };
				}
				return { success: false, error: 'Friend request already sent' };
			}

			try {
				sendFriendRequest(currentUserId, friendId);

				const ws = connectedUsers.get(friendId);
				if (ws && ws.readyState === 1) {
					const currentUser = getUserById(currentUserId);
					ws.send(
						JSON.stringify({
							type: 'friend:request',
							user_id: currentUserId,
							username: currentUser?.username || request.user.email,
						})
					);
				}

				return { success: true };
			} catch (err) {
				return { success: false, error: 'Failed to send friend request' };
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
		async (request) => {
			const currentUserId = request.user.id;
			const friendId = parseInt(request.params.userId, 10);

			const details = getFriendshipDetails(currentUserId, friendId);
			if (details.status !== 'request_received') {
				return { success: false, error: 'No pending friend request from this user' };
			}

			acceptFriendRequest(currentUserId, friendId);

			const ws = connectedUsers.get(friendId);
			if (ws && ws.readyState === 1) {
				const currentUser = getUserById(currentUserId);
				ws.send(
					JSON.stringify({
						type: 'friend:accepted',
						user_id: currentUserId,
						username: currentUser?.username || request.user.email,
					})
				);
			}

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
		async (request) => {
			const currentUserId = request.user.id;
			const blockedUserId = parseInt(request.params.userId, 10);

			if (currentUserId === blockedUserId) {
				return { success: false, error: 'Cannot block yourself' };
			}

			const user = getUserById(blockedUserId);
			if (!user) {
				return { success: false, error: 'User not found' };
			}

			try {
				blockUser(currentUserId, blockedUserId);
				return { success: true };
			} catch (err) {
				if (err.code === 'SQLITE_CONSTRAINT') {
					return { success: false, error: 'User already blocked' };
				}
				return { success: false, error: 'Failed to block user' };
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
		async (request) => {
			const currentUserId = request.user.id;
			const blockedUserId = parseInt(request.params.userId, 10);

			unblockUser(currentUserId, blockedUserId);

			return { success: true };
		}
	);

}
