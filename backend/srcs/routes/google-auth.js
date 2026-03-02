import jwt from 'jsonwebtoken';
import { createUser, getUserByEmail } from '../db/users.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USER_INFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

export default async function googleAuthRoutes(fastify) {
	fastify.get('/auth/google', async (request, reply) => {
		const params = new URLSearchParams({
			client_id: process.env.GOOGLE_CLIENT_ID,
			redirect_uri: process.env.GOOGLE_CALLBACK_URL,
			response_type: 'code',
			scope: 'openid email profile',
			access_type: 'online',
		});

		reply.redirect(`${GOOGLE_AUTH_URL}?${params.toString()}`);
	});

	fastify.get('/auth/google/callback', async (request, reply) => {
		const { code } = request.query;

		if (!code) {
			reply.code(400);
			return { error: 'Authorization code missing' };
		}

		const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			body: new URLSearchParams({
				code,
				client_id: process.env.GOOGLE_CLIENT_ID,
				client_secret: process.env.GOOGLE_CLIENT_SECRET,
				redirect_uri: process.env.GOOGLE_CALLBACK_URL,
				grant_type: 'authorization_code',
			}),
		});

		if (!tokenResponse.ok) {
			reply.code(500);
			return { error: 'Failed to exchange authorization code' };
		}

		const tokenData = await tokenResponse.json();
		const { access_token } = tokenData;

		const userInfoResponse = await fetch(GOOGLE_USER_INFO_URL, {
			headers: {
				Authorization: `Bearer ${access_token}`,
			},
		});

		if (!userInfoResponse.ok) {
			reply.code(500);
			return { error: 'Failed to fetch user info' };
		}

		const userInfo = await userInfoResponse.json();
		const { email } = userInfo;

		let user = getUserByEmail(email);

		if (!user) {
			const result = createUser({
				email,
				passwordHash: '',
				username: null,
				avatarUrl: '/avatars/00000000-0000-0000-0000-000000000000.jpg',
			});
			user = { id: result.lastInsertRowid, email };
		}

		if (user.two_fa_enabled) {
			const tempToken = jwt.sign(
				{ id: user.id, email: user.email, twoFAPending: true },
				process.env.JWT_SECRET,
				{ expiresIn: '5m' }
			);
			reply.redirect(
				`${process.env.FRONTEND_URL ?? 'https://localhost:4000'}?requires2FA=true&tempToken=${tempToken}`
			);
			return;
		}

		const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
			expiresIn: '1h',
		});

		reply.redirect(`${process.env.FRONTEND_URL ?? 'https://localhost:4000'}?token=${token}`);
	});
}
