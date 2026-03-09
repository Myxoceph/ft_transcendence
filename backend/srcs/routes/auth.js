import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createUser, getUserByEmail } from '../db/users.js';

export default async function authRoutes(fastify) {
	fastify.post(
		'/register',
		{
			schema: {
				body: {
					type: 'object',
					required: ['email', 'password'],
					additionalProperties: false,
					properties: {
						email: { type: 'string', format: 'email' },
						password: { type: 'string', minLength: 8 },
					},
				},
			},
		},
		async (request, reply) => {
			const { email, password } = request.body;

			const existing = getUserByEmail(email);
			if (existing) {
				reply.code(409);
				return { success: false, error: 'User already exists' };
			}

			const passwordHash = await bcrypt.hash(password, 10);

			const result = createUser({
				email,
				passwordHash,
				username: null,
				avatarUrl: '/avatars/00000000-0000-0000-0000-000000000000.jpg',
			});

			const token = jwt.sign({ id: result.lastInsertRowid, email }, process.env.JWT_SECRET, {
				expiresIn: '24h',
			});

			return { token };
		}
	);

	fastify.post(
		'/login',
		{
			schema: {
				body: {
					type: 'object',
					required: ['email', 'password'],
					additionalProperties: false,
					properties: {
						email: { type: 'string', format: 'email' },
						password: { type: 'string', minLength: 8 },
					},
				},
			},
		},
		async (request, reply) => {
			const { email, password } = request.body;

			const user = getUserByEmail(email);
			if (!user) {
				reply.code(401);
				return { success: false, error: 'Invalid credentials' };
			}

			const ok = await bcrypt.compare(password, user.password_hash || '');
			if (!ok) {
				reply.code(401);
				return { success: false, error: 'Invalid credentials' };
			}

			if (user.two_fa_enabled) {
				const tempToken = jwt.sign(
					{ id: user.id, email: user.email, twoFAPending: true },
					process.env.JWT_SECRET,
					{ expiresIn: '5m' }
				);
				return { requires2FA: true, tempToken };
			}

			const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
				expiresIn: '24h',
			});

			return { token };
		}
	);
}
