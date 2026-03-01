import jwt from 'jsonwebtoken';
import { generateSecret, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { set2FASecret, enable2FA, disable2FA, get2FASecret, getUserById } from '../db/users.js';

const authenticator = {
	generateSecret: () => generateSecret(),
	keyuri: (label, issuer, secret) => generateURI({ secret, label, issuer }),
	verify: ({ token, secret }) => {
		const result = verifySync({ token, secret });
		return result?.valid === true;
	},
};

export default async function twoFARoutes(fastify) {
	fastify.post(
		'/2fa/setup',
		{ preHandler: [fastify.authGuard] },
		async (request, reply) => {
			const userId = request.user.id;
			const user   = getUserById(userId);

			if (user.two_fa_enabled) {
				reply.code(400);
				return { error: '2FA is already enabled' };
			}

			const secret  = authenticator.generateSecret();
			const otpauth = authenticator.keyuri(user.email, 'ft_transcendence', secret);
			const qrCode  = await QRCode.toDataURL(otpauth);
			set2FASecret(userId, secret);

			return { qrCode, secret };
		}
	);

	fastify.post(
		'/2fa/verify',
		{
			preHandler: [fastify.authGuard],
			schema: {
				body: {
					type: 'object',
					required: ['code'],
					additionalProperties: false,
					properties: {
						code: { type: 'string', minLength: 6, maxLength: 6 },
					},
				},
			},
		},
		async (request, reply) => {
			const { code } = request.body;
			const userId   = request.user.id;
			const secret   = get2FASecret(userId);

			if (!secret) {
				reply.code(400);
				return { error: '2FA setup not initiated. Call /2fa/setup first.' };
			}

			const isValid = authenticator.verify({ token: code, secret });
			if (!isValid) {
				reply.code(400);
				return { error: 'Invalid code. Please try again.' };
			}

			enable2FA(userId);
			return { success: true };
		}
	);

	fastify.post(
		'/2fa/disable',
		{
			preHandler: [fastify.authGuard],
			schema: {
				body: {
					type: 'object',
					required: ['code'],
					additionalProperties: false,
					properties: {
						code: { type: 'string', minLength: 6, maxLength: 6 },
					},
				},
			},
		},
		async (request, reply) => {
			const { code } = request.body;
			const userId   = request.user.id;
			const secret   = get2FASecret(userId);

			if (!secret) {
				reply.code(400);
				return { error: '2FA is not enabled' };
			}

			const isValid = authenticator.verify({ token: code, secret });
			if (!isValid) {
				reply.code(401);
				return { error: 'Invalid code' };
			}

			disable2FA(userId);
			return { success: true };
		}
	);

	fastify.post(
		'/2fa/authenticate',
		{
			schema: {
				body: {
					type: 'object',
					required: ['tempToken', 'code'],
					additionalProperties: false,
					properties: {
						tempToken: { type: 'string' },
						code: { type: 'string', minLength: 6, maxLength: 6 },
					},
				},
			},
		},
		async (request, reply) => {
			const { tempToken, code } = request.body;

			let payload;
			try {
				payload = jwt.verify(tempToken, process.env.JWT_SECRET);
			} catch {
				reply.code(401);
				return { error: 'Invalid or expired session. Please log in again.' };
			}

			if (!payload.twoFAPending) {
				reply.code(400);
				return { error: 'Token is not a 2FA pending token' };
			}

			const secret = get2FASecret(payload.id);
			if (!secret) {
				reply.code(400);
				return { error: '2FA is not configured for this account' };
			}

			const isValid = authenticator.verify({ token: code, secret });
			if (!isValid) {
				reply.code(401);
				return { error: 'Invalid code' };
			}

			const token = jwt.sign(
				{ id: payload.id, email: payload.email },
				process.env.JWT_SECRET,
				{ expiresIn: '1h' }
			);

			return { token };
		}
	);
}
