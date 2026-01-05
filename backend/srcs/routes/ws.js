import jwt from 'jsonwebtoken';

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

	socket.send(JSON.stringify({
		type: 'welcome',
		user: req.user
	}));

	socket.on('message', (msg) => {
		socket.send(JSON.stringify({ echo: msg.toString() }));
	});
	}
);
}
