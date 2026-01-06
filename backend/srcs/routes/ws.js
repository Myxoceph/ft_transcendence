import jwt from 'jsonwebtoken';

const connectedUsers = new Map();

export default async function wsRoutes(fastify) {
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
				socket.send(JSON.stringify({ echo: msg.toString() }));
			} catch (err) {
				console.error('Error sending message:', err);
			}
		});

		socket.on('close', () => {
			connectedUsers.delete(userId);
			console.log(`User ${userId} disconnected`);
		});

		socket.on('error', (err) => {
			console.error(`WebSocket error for user ${userId}:`, err);
		});
	});
}
