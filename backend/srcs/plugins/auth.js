import jwt from 'jsonwebtoken';

export async function authGuard(request, reply) {
	const authHeader = request.headers.authorization;

	if (!authHeader) {
		reply.code(401);
		throw new Error('Unauthorized');
	}

	const [type, token] = authHeader.split(' ');

	if (type !== 'Bearer' || !token) {
		reply.code(401);
		throw new Error('Unauthorized');
	}

	try {
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		request.user = decoded;
	} catch (err) {
		reply.code(401);
		throw new Error('Invalid or expired token');
	}
}
