import jwt from 'jsonwebtoken';

export default async function authRoutes(fastify) {
fastify.post('/login', {
	schema: {
	body: {
		type: 'object',
		required: ['email', 'password'],
		additionalProperties: false,
		properties: {
		email: { type: 'string', format: 'email' },
		password: { type: 'string', minLength: 8 }
		}
	}
	}
}, async (request, reply) => {
	const { email, password } = request.body;

	if (email !== 'test@test.com' || password !== '12345678') {
	reply.code(401);
	throw new Error('Invalid credentials');
	}

	const token = jwt.sign(
	{ id: 1, email },
	process.env.JWT_SECRET,
	{ expiresIn: '1h' }
	);

	return { token };
});
}
