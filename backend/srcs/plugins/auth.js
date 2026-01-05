export async function authGuard(request, reply) {
const authHeader = request.headers.authorization;

if (!authHeader) {
	reply.code(401);
	throw new Error('Unauthorized');
}

const [type, token] = authHeader.split(' ');

if (type !== 'Bearer' || token !== process.env.FAKE_TOKEN) {
	reply.code(401);
	throw new Error('Unauthorized');
}

request.user = { id: 1, email: 'test@test.com' };
}
