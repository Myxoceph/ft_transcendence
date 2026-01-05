import jwt from 'jsonwebtoken';

const connectedUsers = new Map();

export default async function wsRoutes(fastify) {
fastify.get(
	'/ws',
	{
	websocket: true,
	preHandler: (req, reply) => {
		try {
		const token = req.query?.token;
		if (!token) throw new Error('No token');

		req.user = jwt.verify(token, process.env.JWT_SECRET);
		} catch (err) {
		reply.code(401);
		throw err;
		}
	}
	},
	(connection, req) => {
	const socket = connection.socket;
	const userId = req.user.id;

	if (connectedUsers.has(userId)) {
		const oldSocket = connectedUsers.get(userId);
		oldSocket.close(4001, 'Duplicate connection');
	}

	connectedUsers.set(userId, socket);

	socket.send(JSON.stringify({
		type: 'welcome',
		user: req.user
	}));

	socket.on('message', (msg) => {
		socket.send(JSON.stringify({ echo: msg.toString() }));
	});

	socket.on('close', () => {
		connectedUsers.delete(userId);
		console.log(`User ${userId} disconnected`);
	});
	}
);
}
