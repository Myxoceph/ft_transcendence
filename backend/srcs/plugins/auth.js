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
		if (decoded.twoFAPending) {
			reply.code(401);
			throw new Error('Token not valid for API access. Complete 2FA first.');
		}
		request.user = decoded;
	} catch (err) {
		reply.code(401);
		throw new Error(err.message || 'Invalid or expired token');
	}
}
