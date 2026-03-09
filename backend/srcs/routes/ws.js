import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { createMessage } from '../db/messages.js';
import { getUserById, updateUserStatus } from '../db/users.js';
import { getOnlineFriends, isBlocked } from '../db/friends.js';
import { Player } from '../game/Player.js';
import { GameRoom } from '../game/GameRoom.js';
import { recordOnlineMatch } from '../db/stats.js';
import { TournamentManager } from '../game/TournamentManager.js';
import {
	createTournament as dbCreateTournament,
	startTournament as dbStartTournament,
	finishTournament as dbFinishTournament,
	joinTournament as dbJoinTournament,
	updateParticipantPlacement,
} from '../db/tournaments.js';

export const connectedUsers = new Map();

const waitingPlayers = [];
const gameRooms = new Map();
const pongPlayers = new Map();
const pendingInviteRooms = new Map();
const pendingRematches = new Map();

const activeTournaments = new Map();
const recentlyFinishedTournaments = new Map();
const FINISHED_TOURNAMENT_TTL_MS = 10 * 60 * 1000;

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

		// Clean up stale player state before creating new player
		const oldPlayer = pongPlayers.get(userId);
		if (oldPlayer) {
			// Remove from matchmaking queue
			const idx = waitingPlayers.indexOf(oldPlayer);
			if (idx !== -1) waitingPlayers.splice(idx, 1);

			// Remove from any active room
			if (oldPlayer.roomID) {
				const room = gameRooms.get(oldPlayer.roomID) || pendingInviteRooms.get(oldPlayer.roomID);
				if (room) {
					room.removePlayer(oldPlayer.id);
					if (room.isEmpty()) {
						room.dispose();
						gameRooms.delete(oldPlayer.roomID);
						pendingInviteRooms.delete(oldPlayer.roomID);
					}
				}
			}
			pongPlayers.delete(userId);
		}

		connectedUsers.set(userId, socket);

		const userInfo = getUserById(userId);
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
			} catch (_) {
				/* ignore */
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

		// On reconnect, restore tournament bracket state if the user is a participant
		for (const [, mgr] of activeTournaments) {
			if (mgr.status === 'active' && mgr.participants.has(userId)) {
				try {
					socket.send(JSON.stringify({
						type: 'tournament_bracket_update',
						tournament: mgr.toPublicJSON(),
					}));
				} catch (_) { /* ignore */ }
				break;
			}
		}

		const inNewActiveTournament = [...activeTournaments.values()].some(
			(mgr) => mgr.status === 'active' && mgr.participants.has(userId)
		);
		if (!inNewActiveTournament) {
			// Iterate newest-first so the most recent finished tournament is found first
			const ftEntries = [...recentlyFinishedTournaments.entries()].reverse();
			for (const [, ft] of ftEntries) {
				if (ft.participantIds.has(userId)) {
					try {
						socket.send(JSON.stringify({
							type: 'tournament_bracket_update',
							tournament: ft.tournament,
						}));
						socket.send(JSON.stringify({
							type: 'tournament_finished',
							tournamentId: ft.tournamentId,
							champion: ft.champion,
							championUsername: ft.championUsername,
						}));
					} catch (_) { /* ignore */ }
					break;
				}
			}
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

					case 'tournament_create':
						handleTournamentCreate(userId, data.name, data.size);
						break;

					case 'tournament_invite':
						handleTournamentInvite(userId, data.tournamentId, data.toId);
						break;

					case 'tournament_invite_accept':
						handleTournamentInviteAccept(userId, data.tournamentId, data.fromId);
						break;

					case 'tournament_invite_decline':
						handleTournamentInviteDecline(userId, data.tournamentId, data.fromId);
						break;

					case 'tournament_start':
						handleTournamentStart(userId, data.tournamentId);
						break;

					case 'tournament_leave':
						handleTournamentLeave(userId, data.tournamentId);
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

			if (isBlocked(senderId, recipientId)) {
				senderSocket.send(JSON.stringify({ error: 'Cannot send message to this user' }));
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
				for (const [tid, mgr] of activeTournaments) {
					if (mgr.status !== 'lobby') continue;
					if (mgr.creatorId === userId) {
						// Creator left — cancel the whole lobby
						broadcastToTournament(mgr, {
							type: 'tournament_cancelled',
							tournamentId: tid,
							reason: 'Creator disconnected',
						});
						activeTournaments.delete(tid);
					} else if (mgr.participants.has(userId)) {
						// Participant disconnected — remove them and notify the lobby
						mgr.removeParticipant(userId);
						broadcastTournamentLobbyUpdate(mgr);
						console.log(`Tournament ${tid}: user ${userId} removed on disconnect`);
					}
				}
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
					// Check both regular game rooms and tournament/invite rooms
					const room = gameRooms.get(player.roomID) || pendingInviteRooms.get(player.roomID);
					if (room) {
						// If game not yet active, check if this is a tournament match and forfeit
						if (!room.isActive) {
							const opponentPlayer = room.player1?.id === player.id ? room.player2 : room.player1;
							if (opponentPlayer) {
								// Find if this room belongs to a tournament match
								for (const [tid, mgr] of activeTournaments) {
									if (mgr.status !== 'active') continue;
									for (const round of mgr.bracket) {
										const match = round.find((m) => m.roomId === player.roomID && !m.played);
										if (match) {
											// Forfeit: opponent wins
											const result = {
												player1Id: parseInt(opponentPlayer.id),
												player2Id: parseInt(player.id),
												player1Score: 0,
												player2Score: 0,
												winnerId: parseInt(opponentPlayer.id),
											};
											room.onMatchResult?.(result);
											console.log(`Tournament ${tid}: player ${player.id} forfeited match ${match.id}`);
											break;
										}
									}
								}
							}
						}
						room.removePlayer(player.id);
						if (room.isEmpty()) {
							room.dispose();
							gameRooms.delete(player.roomID);
							pendingInviteRooms.delete(player.roomID);
						}
					}
				}
			}
			if (isActiveSocket) {
				// Clean up pending rematches in both directions
				pendingRematches.delete(userId);
				for (const [key, val] of pendingRematches) {
					if (val === userId) {
						pendingRematches.delete(key);
					}
				}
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
		recipientSocket.send(
			JSON.stringify({
				type: 'typing',
				user_id: senderId,
				is_typing: isTyping,
			})
		);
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
		// Find the first valid opponent (connected and not in a game)
		let opponent = null;
		while (waitingPlayers.length > 0) {
			const candidate = waitingPlayers.shift();
			const currentPlayer = pongPlayers.get(parseInt(candidate.id));
			if (currentPlayer && currentPlayer === candidate && !candidate.roomID && candidate.socket?.readyState === 1) {
				opponent = candidate;
				break;
			}
		}
		if (opponent) {
			createMatch(player, opponent);
		} else {
			waitingPlayers.push(player);
			console.log(`Player ${player.name} added to waiting list (${waitingPlayers.length} waiting)`);
		}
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
	const toSocket = connectedUsers.get(toId);

	if (pendingRematches.get(toId) === fromId) {
		pendingRematches.delete(fromId);
		pendingRematches.delete(toId);

		const roomId = randomUUID();
		const room = new GameRoom(roomId);
		room.onGameComplete = (id) => cleanupRoom(id);
		room.onMatchResult = (result) => {
			try {
				recordOnlineMatch(result);
			} catch (err) {
				console.error('Failed to record match:', err);
			}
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
	const toSocket = connectedUsers.get(toId);
	if (!toSocket || toSocket.readyState !== 1) {
		const fromSocket = connectedUsers.get(fromId);
		fromSocket?.send(JSON.stringify({ type: 'game_invite_error', message: 'User is not online' }));
		return;
	}
	const fromPlayer = pongPlayers.get(fromId);
	const fromUserInfo = fromPlayer ? null : getUserById(fromId);
	const fromUsername = fromPlayer?.name ?? fromUserInfo?.username ?? `Player_${fromId}`;
	toSocket.send(
		JSON.stringify({
			type: 'game_invite',
			from_id: fromId,
			from_username: fromUsername,
		})
	);
}

function handleGameInviteAccept(acceptorId, inviterId) {
	const inviterSocket = connectedUsers.get(inviterId);
	const acceptorSocket = connectedUsers.get(acceptorId);
	if (!inviterSocket || inviterSocket.readyState !== 1) {
		acceptorSocket?.send(
			JSON.stringify({ type: 'game_invite_error', message: 'Inviter is no longer online' })
		);
		return;
	}
	const roomId = randomUUID();
	const room = new GameRoom(roomId);
	room.onGameComplete = (id) => cleanupRoom(id);
	room.onMatchResult = (result) => {
		try {
			recordOnlineMatch(result);
		} catch (err) {
			console.error('Failed to record match:', err);
		}
	};
	pendingInviteRooms.set(roomId, room);
	inviterSocket.send(JSON.stringify({ type: 'game_invite_start', roomId }));
	acceptorSocket?.send(JSON.stringify({ type: 'game_invite_start', roomId }));
	console.log(
		`Invite match created: room ${roomId} (inviter: ${inviterId}, acceptor: ${acceptorId})`
	);
}

function handleGameInviteDecline(declinerId, inviterId) {
	const inviterSocket = connectedUsers.get(inviterId);
	const declinerPlayer = pongPlayers.get(declinerId);
	inviterSocket?.send(
		JSON.stringify({
			type: 'game_invite_declined',
			from_id: declinerId,
			from_username: declinerPlayer?.name ?? 'Unknown',
		})
	);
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
	const room = new GameRoom(roomID);

	room.onGameComplete = (id) => cleanupRoom(id);
	room.onMatchResult = (result) => {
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
			player.roomID = null;
			player.playerN = null;
			player.reset();
		}
	}

	room.dispose();
	gameRooms.delete(roomId);

	console.log(`Room ${roomId} cleaned up`);
}

function handleTournamentCreate(userId, name, size) {
	const socket = connectedUsers.get(userId);
	if (!socket || socket.readyState !== 1) return;

	if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 40) {
		socket.send(
			JSON.stringify({
				type: 'tournament_error',
				message: 'Tournament name must be 2–40 characters',
			})
		);
		return;
	}
	if (![4, 8, 16].includes(size)) {
		socket.send(
			JSON.stringify({ type: 'tournament_error', message: 'Tournament size must be 4, 8, or 16' })
		);
		return;
	}

	const result = dbCreateTournament({ name: name.trim(), maxPlayers: size });
	const tid = Number(result.lastInsertRowid);
	const userInfo = getUserById(userId);
	const username = userInfo?.username ?? `Player_${userId}`;
	const manager = new TournamentManager(tid, name.trim(), size, userId, username);
	activeTournaments.set(tid, manager);

	// Persist creator as DB participant
	try {
		dbJoinTournament(tid, userId);
	} catch (e) {
		console.error('DB joinTournament (creator):', e);
	}

	socket.send(JSON.stringify({ type: 'tournament_created', tournament: manager.toPublicJSON() }));
	console.log(`Tournament ${tid} "${name.trim()}" created by ${username} (size: ${size})`);
}

function handleTournamentInvite(userId, tournamentId, toId) {
	const fromSocket = connectedUsers.get(userId);
	const manager = activeTournaments.get(Number(tournamentId));

	if (!manager) {
		fromSocket?.send(JSON.stringify({ type: 'tournament_error', message: 'Tournament not found' }));
		return;
	}
	if (manager.creatorId !== userId) {
		fromSocket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Only the creator can invite players' })
		);
		return;
	}
	if (manager.status !== 'lobby') {
		fromSocket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Tournament has already started' })
		);
		return;
	}
	if (manager.isFull) {
		fromSocket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Tournament lobby is full' })
		);
		return;
	}
	if (manager.participants.has(toId) || manager.hasPendingInvite(toId)) {
		fromSocket?.send(
			JSON.stringify({
				type: 'tournament_error',
				message: 'Player already invited or in tournament',
			})
		);
		return;
	}

	const fromInfo = getUserById(userId);
	manager.addPendingInvite(toId);

	const toSocket = connectedUsers.get(toId);
	if (toSocket && toSocket.readyState === 1) {
		toSocket.send(
			JSON.stringify({
				type: 'tournament_invite',
				tournamentId: manager.id,
				fromId: userId,
				fromUsername: fromInfo?.username ?? `Player_${userId}`,
				tournamentName: manager.name,
				size: manager.size,
				currentCount: manager.participantCount,
			})
		);
	}

	fromSocket?.send(
		JSON.stringify({ type: 'tournament_lobby_update', tournament: manager.toPublicJSON() })
	);
	console.log(`Tournament ${manager.id}: invite sent to user ${toId}`);
}

function handleTournamentInviteAccept(userId, tournamentId, _fromId) {
	const socket = connectedUsers.get(userId);
	const manager = activeTournaments.get(Number(tournamentId));

	if (!manager) {
		socket?.send(JSON.stringify({ type: 'tournament_error', message: 'Tournament not found' }));
		return;
	}
	if (manager.status !== 'lobby') {
		socket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Tournament has already started' })
		);
		return;
	}
	if (!manager.hasPendingInvite(userId)) {
		socket?.send(JSON.stringify({ type: 'tournament_error', message: 'No pending invite found' }));
		return;
	}
	if (manager.isFull) {
		socket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Tournament is already full' })
		);
		return;
	}

	const userInfo = getUserById(userId);
	const username = userInfo?.username ?? `Player_${userId}`;
	manager.addParticipant(userId, username);

	try {
		dbJoinTournament(Number(tournamentId), userId);
	} catch (e) {
		console.error('DB joinTournament (accept):', e);
	}

	socket?.send(
		JSON.stringify({ type: 'tournament_invite_accepted_self', tournament: manager.toPublicJSON() })
	);

	broadcastTournamentLobbyUpdate(manager);
	console.log(
		`Tournament ${manager.id}: ${username} joined (${manager.participantCount}/${manager.size})`
	);
}

function handleTournamentInviteDecline(userId, tournamentId, fromId) {
	const manager = activeTournaments.get(Number(tournamentId));
	if (!manager) return;

	manager.pendingInvites.delete(userId);

	const userInfo = getUserById(userId);
	const username = userInfo?.username ?? `Player_${userId}`;
	const fromSocket = connectedUsers.get(fromId); // fromId = creator who sent the invite

	fromSocket?.send(
		JSON.stringify({
			type: 'tournament_invite_declined',
			tournamentId: manager.id,
			userId,
			username,
			tournament: manager.toPublicJSON(),
		})
	);
	console.log(`Tournament ${manager.id}: ${username} declined invite`);
}

function handleTournamentStart(userId, tournamentId) {
	const socket = connectedUsers.get(userId);
	const manager = activeTournaments.get(Number(tournamentId));

	if (!manager) {
		socket?.send(JSON.stringify({ type: 'tournament_error', message: 'Tournament not found' }));
		return;
	}
	if (manager.creatorId !== userId) {
		socket?.send(
			JSON.stringify({
				type: 'tournament_error',
				message: 'Only the creator can start the tournament',
			})
		);
		return;
	}
	if (manager.status !== 'lobby') {
		socket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Tournament has already started' })
		);
		return;
	}
	if (manager.participantCount < 2) {
		socket?.send(
			JSON.stringify({ type: 'tournament_error', message: 'Need at least 2 players to start' })
		);
		return;
	}

	manager.startBracket();

	try {
		dbStartTournament(manager.id);
	} catch (e) {
		console.error('DB startTournament:', e);
	}

	broadcastToTournament(manager, {
		type: 'tournament_started',
		tournament: manager.toPublicJSON(),
	});

	setTimeout(() => scheduleTournamentMatches(Number(tournamentId)), 500);
	console.log(`Tournament ${manager.id} started with ${manager.participantCount} players`);
}

function scheduleTournamentMatches(tournamentId) {
	const manager = activeTournaments.get(tournamentId);
	if (!manager || !manager.bracket) return;

	const playable = manager.getPlayableMatches();
	for (const match of playable) {
		const roomId = randomUUID();
		match.roomId = roomId;

		const room = new GameRoom(roomId);
		room.onGameComplete = (id) => cleanupRoom(id);
		room.onMatchResult = (result) => {
			try {
				recordOnlineMatch(result);
			} catch (e) {
				console.error('Failed to record tournament match:', e);
			}
			handleTournamentMatchResult(tournamentId, match.id, result);
		};
		pendingInviteRooms.set(roomId, room);

		const p1Socket = connectedUsers.get(match.player1);
		const p2Socket = connectedUsers.get(match.player2);

		p1Socket?.send(
			JSON.stringify({
				type: 'tournament_match_ready',
				tournamentId: manager.id,
				matchId: match.id,
				roomId,
				opponentId: match.player2,
				opponentName: manager.participants.get(match.player2)?.username ?? 'Unknown',
			})
		);
		p2Socket?.send(
			JSON.stringify({
				type: 'tournament_match_ready',
				tournamentId: manager.id,
				matchId: match.id,
				roomId,
				opponentId: match.player1,
				opponentName: manager.participants.get(match.player1)?.username ?? 'Unknown',
			})
		);

		console.log(`Tournament ${tournamentId}: match ${match.id} assigned room ${roomId}`);
	}
}

function handleTournamentMatchResult(tournamentId, matchId, result) {
	const manager = activeTournaments.get(tournamentId);
	if (!manager) return;

	manager.recordMatchResult(matchId, result.winnerId);

	try {
		const loserId = result.player1Id === result.winnerId ? result.player2Id : result.player1Id;
		const totalRounds = manager.bracket.length;
		let matchRound = 0;
		for (const round of manager.bracket) {
			const found = round.find((m) => m.id === matchId);
			if (found) {
				matchRound = found.round;
				break;
			}
		}
		const distFromFinal = totalRounds - 1 - matchRound;
		const loserPlacement = distFromFinal === 0 ? 2 : 2 ** distFromFinal + 1;
		updateParticipantPlacement(tournamentId, loserId, loserPlacement);
	} catch (e) {
		console.error('Failed to record loser placement:', e);
	}

	broadcastToTournament(manager, {
		type: 'tournament_bracket_update',
		tournament: manager.toPublicJSON(),
	});

	if (manager.finished) {
		const champion = manager.champion;
		const championUsername = manager.participants.get(champion)?.username ?? 'Unknown';
		const finishedTournamentData = {
			tournamentId: manager.id,
			champion,
			championUsername,
			tournament: manager.toPublicJSON(),
			participantIds: new Set(manager.participants.keys()),
			expiry: Date.now() + FINISHED_TOURNAMENT_TTL_MS,
		};
		recentlyFinishedTournaments.set(manager.id, finishedTournamentData);
		setTimeout(() => recentlyFinishedTournaments.delete(manager.id), FINISHED_TOURNAMENT_TTL_MS);

		broadcastToTournament(manager, {
			type: 'tournament_finished',
			tournamentId: manager.id,
			champion,
			championUsername,
		});
		try {
			dbFinishTournament(manager.id, champion);
		} catch (e) {
			console.error('DB finishTournament:', e);
		}
		try {
			updateParticipantPlacement(manager.id, champion, 1);
		} catch (e) {
			console.error('DB champion placement:', e);
		}
		activeTournaments.delete(tournamentId);
		console.log(`Tournament ${tournamentId} finished — champion: ${champion}`);
	} else {
		setTimeout(() => scheduleTournamentMatches(tournamentId), 1500);
	}
}

function handleTournamentLeave(userId, tournamentId) {
	const manager = activeTournaments.get(Number(tournamentId));
	if (!manager || manager.status !== 'lobby') return;

	// Creator leaving cancels the whole lobby
	if (manager.creatorId === userId) {
		broadcastToTournament(manager, {
			type: 'tournament_cancelled',
			tournamentId: manager.id,
			reason: 'Creator left the lobby',
		});
		activeTournaments.delete(manager.id);
		console.log(`Tournament ${manager.id}: cancelled — creator left`);
		return;
	}

	if (!manager.participants.has(userId)) return;

	manager.removeParticipant(userId);
	broadcastTournamentLobbyUpdate(manager);
	console.log(`Tournament ${manager.id}: user ${userId} left the lobby`);
}

function broadcastToTournament(manager, data) {
	const json = JSON.stringify(data);
	for (const [userId] of manager.participants) {
		const sock = connectedUsers.get(userId);
		if (sock && sock.readyState === 1) sock.send(json);
	}
}

function broadcastTournamentLobbyUpdate(manager) {
	const data = { type: 'tournament_lobby_update', tournament: manager.toPublicJSON() };
	const json = JSON.stringify(data);
	for (const [userId] of manager.participants) {
		const sock = connectedUsers.get(userId);
		if (sock && sock.readyState === 1) sock.send(json);
	}
	for (const userId of manager.pendingInvites) {
		const sock = connectedUsers.get(userId);
		if (sock && sock.readyState === 1) sock.send(json);
	}
}
