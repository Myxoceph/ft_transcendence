import jwt from 'jsonwebtoken';
import { createMessage } from '../db/messages.js';
import { getUserById, updateUserStatus } from '../db/users.js';
import { getOnlineFriends } from '../db/friends.js';

const connectedUsers = new Map();

export default async function wsRoutes(fastify) {
	fastify.decorate('websocketClients', connectedUsers);

	fastify.get('/ws', { websocket: true }, (connection, req) => {
		const socket = connection;

		try {
			const token = req.query?.token;
			if (!token) {
				socket.close(1008, 'No token provided');
				return;
			}

			req.user = jwt.verify(token, process.env.JWT_SECRET);
		} catch (err) {
			socket.close(1008, 'Invalid or expired token');
			return;
		}

		const userId = req.user.id;

		if (connectedUsers.has(userId)) {
			const oldSocket = connectedUsers.get(userId);
			oldSocket.close(4001, 'Duplicate connection');
		}

		connectedUsers.set(userId, socket);

		updateUserStatus(userId, 'online');

		const onlineFriends = getOnlineFriends(userId);
		onlineFriends.forEach((friend) => {
			const friendSocket = connectedUsers.get(friend.id);
			if (friendSocket && friendSocket.readyState === 1) {
				friendSocket.send(
					JSON.stringify({
						type: 'friend_online',
						user_id: userId,
					})
				);
			}
		});

		try {
			socket.send(
				JSON.stringify({
					type: 'welcome',
					user: req.user,
				})
			);
		} catch (err) {
			console.error('Error sending welcome message:', err);
		}

		socket.on('message', (msg) => {
			try {
				const data = JSON.parse(msg.toString());

				switch (data.type) {
					case 'direct_message':
						handleDirectMessage(socket, userId, data);
						break;
					case 'typing':
						handleTyping(userId, data);
						break;
					default:
						socket.send(JSON.stringify({ error: 'Unknown message type' }));
				}
			} catch (err) {
				console.error('Error processing message:', err);
				socket.send(JSON.stringify({ error: 'Invalid message format' }));
			}
		});

		function handleDirectMessage(senderSocket, senderId, data) {
			const { recipientId, content } = data;

			if (!recipientId || !content || typeof content !== 'string') {
				senderSocket.send(JSON.stringify({ error: 'Invalid message data' }));
				return;
			}

			if (content.trim().length === 0) {
				senderSocket.send(JSON.stringify({ error: 'Message content cannot be empty' }));
				return;
			}

			if (content.length > 1000) {
				senderSocket.send(JSON.stringify({ error: 'Message too long. Maximum 1000 characters' }));
				return;
			}

			if (senderId === recipientId) {
				senderSocket.send(JSON.stringify({ error: 'Cannot message yourself' }));
				return;
			}

			const recipient = getUserById(recipientId);
			if (!recipient) {
				senderSocket.send(JSON.stringify({ error: 'Recipient not found' }));
				return;
			}

			const result = createMessage({
				senderId,
				recipientId,
				content: content.trim(),
			});

			const sender = getUserById(senderId);

			const messageData = {
				type: 'direct_message',
				id: result.lastInsertRowid,
				sender_id: senderId,
				sender_username: sender.username,
				sender_avatar: sender.avatar_url,
				recipient_id: recipientId,
				content: content.trim(),
				created_at: new Date().toISOString(),
				read: 0,
			};

			senderSocket.send(JSON.stringify(messageData));

			const recipientSocket = connectedUsers.get(recipientId);
			if (recipientSocket && recipientSocket.readyState === 1) {
				recipientSocket.send(JSON.stringify(messageData));
			}
		}

		function handleTyping(senderId, data) {
			const { recipientId, isTyping } = data;

			if (!recipientId || typeof isTyping !== 'boolean') {
				return;
			}


			const onlineFriends = getOnlineFriends(userId);
			onlineFriends.forEach((friend) => {
				const friendSocket = connectedUsers.get(friend.id);
				if (friendSocket && friendSocket.readyState === 1) {
					friendSocket.send(
						JSON.stringify({
							type: 'friend_offline',
							user_id: userId,
						})
					);
				}
			});

			const recipientSocket = connectedUsers.get(recipientId);
			if (recipientSocket && recipientSocket.readyState === 1) {
				recipientSocket.send(
					JSON.stringify({
						type: 'typing',
						user_id: senderId,
						is_typing: isTyping,
					})
				);
			}
		}
		socket.on('close', () => {
			connectedUsers.delete(userId);

			updateUserStatus(userId, 'offline');

			const onlineFriends = getOnlineFriends(userId);
			onlineFriends.forEach((friend) => {
				const friendSocket = connectedUsers.get(friend.id);
				if (friendSocket && friendSocket.readyState === 1) {
					friendSocket.send(
						JSON.stringify({
							type: 'friend_offline',
							user_id: userId,
						})
					);
				}
			});

			console.log(`User ${userId} disconnected`);
		});

		socket.on('error', (err) => {
			console.error(`WebSocket error for user ${userId}:`, err);
		});
	});
}
