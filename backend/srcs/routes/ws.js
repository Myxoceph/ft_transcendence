import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { createMessage } from '../db/messages.js';
import { getUserById, updateUserStatus } from '../db/users.js';
import { getOnlineFriends } from '../db/friends.js';
import { Player } from '../game/Player.js';
import { GameRoom } from '../game/GameRoom.js';
import { recordOnlineMatch } from '../db/stats.js';

const connectedUsers     = new Map();

const waitingPlayers    = [];
const gameRooms         = new Map();
const pongPlayers       = new Map();
const pendingInviteRooms = new Map();
const pendingRematches   = new Map();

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

		const userInfo  = getUserById(userId);
		const pongPlayer = new Player(String(userId), socket, userInfo?.username || `Player_${userId}`);
		pongPlayers.set(userId, pongPlayer);

		updateUserStatus(userId, 'online');

		const onlineFriends = getOnlineFriends(userId);
		onlineFriends.forEach((friend) => {
			const friendSocket = connectedUsers.get(friend.id);
			if (friendSocket && friendSocket.readyState === 1) {
				friendSocket.send(
					JSON.stringify({
						type: 'friend:online',
						user_id: userId,
					})
				);
			}
			try {
				socket.send(
					JSON.stringify({
						type: 'friend:online',
						user_id: friend.id,
					})
				);
			} catch (_) {}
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

					case 'find_match':
						handleFindMatch(userId);
						break;

					case 'input':
						handleInput(userId, data.vertical);
						break;

					case 'player_ready':
						handlePlayerReady(userId);
						break;

					case 'game_invite':
						handleGameInvite(userId, data.to_id);
						break;

					case 'game_invite_accept':
						handleGameInviteAccept(userId, data.from_id);
						break;

					case 'game_invite_decline':
						handleGameInviteDecline(userId, data.from_id);
						break;

					case 'join_room':
						handleJoinRoom(userId, data.roomId);
						break;

					case 'pong_leave':
						handlePongLeave(userId, data.to_id);
						break;

					case 'pong_rematch_request':
						handleRematchRequest(userId, data.to_id);
						break;

					case 'ping':
						socket.send(JSON.stringify({ type: 'pong', timestamp: data.timestamp }));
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

		socket.on('close', () => {
			const isActiveSocket = connectedUsers.get(userId) === socket;

			if (isActiveSocket) {
				connectedUsers.delete(userId);
			}

			const player = pongPlayers.get(userId);
			const isActivePlayer = player && player.socket === socket;

			if (isActivePlayer) {
				pongPlayers.delete(userId);
			}

			if (player && isActivePlayer) {
				const idx = waitingPlayers.indexOf(player);
				if (idx !== -1) waitingPlayers.splice(idx, 1);

				if (player.roomID) {
					const room = gameRooms.get(player.roomID);
					if (room) {
						room.removePlayer(player.id);
						if (room.isEmpty()) {
							room.dispose();
							gameRooms.delete(player.roomID);
						}
					}
				}
			}

			// Only mark offline and notify friends when truly going offline
			// (no replacement connection took over)
			if (isActiveSocket) {
				pendingRematches.delete(userId);
				updateUserStatus(userId, 'offline');

				const onlineFriends = getOnlineFriends(userId);
				onlineFriends.forEach((friend) => {
					const friendSocket = connectedUsers.get(friend.id);
					if (friendSocket && friendSocket.readyState === 1) {
						friendSocket.send(
							JSON.stringify({
								type: 'friend:offline',
								user_id: userId,
							})
						);
					}
				});

				console.log(`User ${userId} disconnected`);
			} else {
				console.log(`Stale socket closed for user ${userId} (replaced by newer connection)`);
			}
		});

		socket.on('error', (err) => {
			console.error(`WebSocket error for user ${userId}:`, err);
		});
	});
}

function handleTyping(senderId, data) {
	const { recipientId, isTyping } = data;
	if (!recipientId) return;

	const recipientSocket = connectedUsers.get(recipientId);
	if (recipientSocket && recipientSocket.readyState === 1) {
		recipientSocket.send(JSON.stringify({
			type: 'typing',
			user_id: senderId,
			is_typing: isTyping,
		}));
	}
}

function handleFindMatch(userId) {
	const player = pongPlayers.get(userId);
	if (!player) return;

	if (player.roomID) {
		player.send({ type: 'error', message: 'Already in a game' });
		return;
	}

	const alreadyWaiting = waitingPlayers.some((p) => p.id === player.id);
	if (alreadyWaiting) {
		player.send({ type: 'error', message: 'Already in matchmaking queue' });
		return;
	}

	if (waitingPlayers.length > 0) {
		const opponent = waitingPlayers.shift();
		createMatch(player, opponent);
	} else {
		waitingPlayers.push(player);
		console.log(`Player ${player.name} added to waiting list (${waitingPlayers.length} waiting)`);
	}
}

function handleInput(userId, vertical) {
	const player = pongPlayers.get(userId);
	if (!player) return;
	if (typeof vertical !== 'number') return;
	player.updateInput(vertical);
}

function handlePlayerReady(userId) {
	const player = pongPlayers.get(userId);
	if (!player || !player.roomID) return;
	const room = gameRooms.get(player.roomID);
	if (!room) return;
	room.setPlayerReady(player.playerN);
}

function handlePongLeave(fromId, toId) {
	const toSocket = connectedUsers.get(toId);
	if (toSocket && toSocket.readyState === 1) {
		toSocket.send(JSON.stringify({ type: 'pong_leave', from_id: fromId }));
	}
	pendingRematches.delete(fromId);
	pendingRematches.delete(toId);
}

function handleRematchRequest(fromId, toId) {
	const fromSocket = connectedUsers.get(fromId);
	const toSocket   = connectedUsers.get(toId);

	if (pendingRematches.get(toId) === fromId) {
		pendingRematches.delete(fromId);
		pendingRematches.delete(toId);

		const roomId = randomUUID();
		const room   = new GameRoom(roomId);
		room.onGameComplete = (id) => cleanupRoom(id);
		room.onMatchResult  = (result) => {
			try { recordOnlineMatch(result); } catch (err) { console.error('Failed to record match:', err); }
		};
		pendingInviteRooms.set(roomId, room);

		fromSocket?.send(JSON.stringify({ type: 'game_invite_start', roomId }));
		toSocket?.send(JSON.stringify({ type: 'game_invite_start', roomId }));
		console.log(`Rematch room created: ${roomId} (${fromId} vs ${toId})`);
	} else {
		pendingRematches.set(fromId, toId);
		toSocket?.send(JSON.stringify({ type: 'pong_rematch_request', from_id: fromId }));
	}
}

function handleGameInvite(fromId, toId) {
	const toSocket   = connectedUsers.get(toId);
	if (!toSocket || toSocket.readyState !== 1) {
		const fromSocket = connectedUsers.get(fromId);
		fromSocket?.send(JSON.stringify({ type: 'game_invite_error', message: 'User is not online' }));
		return;
	}
	const fromPlayer   = pongPlayers.get(fromId);
	const fromUserInfo = fromPlayer ? null : getUserById(fromId);
	const fromUsername = fromPlayer?.name ?? fromUserInfo?.username ?? `Player_${fromId}`;
	toSocket.send(JSON.stringify({
		type: 'game_invite',
		from_id: fromId,
		from_username: fromUsername,
	}));
}

function handleGameInviteAccept(acceptorId, inviterId) {
	const inviterSocket  = connectedUsers.get(inviterId);
	const acceptorSocket = connectedUsers.get(acceptorId);
	if (!inviterSocket || inviterSocket.readyState !== 1) {
		acceptorSocket?.send(JSON.stringify({ type: 'game_invite_error', message: 'Inviter is no longer online' }));
		return;
	}
	const roomId = randomUUID();
	const room   = new GameRoom(roomId);
	room.onGameComplete = (id) => cleanupRoom(id);
	room.onMatchResult  = (result) => {
		try { recordOnlineMatch(result); } catch (err) { console.error('Failed to record match:', err); }
	};
	pendingInviteRooms.set(roomId, room);
	inviterSocket.send(JSON.stringify({ type: 'game_invite_start', roomId }));
	acceptorSocket?.send(JSON.stringify({ type: 'game_invite_start', roomId }));
	console.log(`Invite match created: room ${roomId} (inviter: ${inviterId}, acceptor: ${acceptorId})`);
}

function handleGameInviteDecline(declinerId, inviterId) {
	const inviterSocket  = connectedUsers.get(inviterId);
	const declinerPlayer = pongPlayers.get(declinerId);
	inviterSocket?.send(JSON.stringify({
		type: 'game_invite_declined',
		from_id: declinerId,
		from_username: declinerPlayer?.name ?? 'Unknown',
	}));
}

function handleJoinRoom(userId, roomId) {
	const player = pongPlayers.get(userId);
	if (!player) return;
	if (player.roomID) {
		player.send({ type: 'error', message: 'Already in a game' });
		return;
	}
	const room = pendingInviteRooms.get(roomId);
	if (!room) {
		player.send({ type: 'error', message: 'Invite room not found or expired' });
		return;
	}
	room.addPlayer(player);
	if (room.isFull()) {
		pendingInviteRooms.delete(roomId);
		gameRooms.set(roomId, room);
	}
}

function createMatch(player1, player2) {
	const roomID = randomUUID();
	const room   = new GameRoom(roomID);

	room.onGameComplete = (id) => cleanupRoom(id);
	room.onMatchResult  = (result) => {
		try {
			recordOnlineMatch(result);
		} catch (err) {
			console.error('Failed to record online match result:', err);
		}
	};

	room.addPlayer(player1);
	room.addPlayer(player2);

	gameRooms.set(roomID, room);

	console.log(`Match created: ${player1.name} vs ${player2.name} (Room: ${roomID})`);
}

function cleanupRoom(roomId) {
	const room = gameRooms.get(roomId);
	if (!room) return;

	for (const player of [room.player1, room.player2]) {
		if (player) {
			player.roomID  = null;
			player.playerN = null;
			player.reset();
		}
	}

	room.dispose();
	gameRooms.delete(roomId);

	console.log(`Room ${roomId} cleaned up`);
}
