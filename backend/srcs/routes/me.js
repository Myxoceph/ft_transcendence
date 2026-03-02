import {
	getUserById,
	updateUsername,
	getUserByUsername,
	updateUserAvatar,
	getUserByEmail,
	updateUserEmail,
	updateUserPassword,
	updateUserLanguage,
} from '../db/users.js';
import bcrypt from 'bcryptjs';
import { writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import {
	validateFileType,
	validateFileSize,
	generateUniqueFilename,
	deleteAvatar,
	extractFilenameFromUrl,
} from '../utils/avatar.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AVATARS_DIR = path.join(__dirname, '../../uploads/avatars');

export default async function meRoutes(fastify) {
	fastify.get(
		'/me',
		{
			preHandler: fastify.authGuard,
		},
		async (request, reply) => {
			const userId = request.user.id;

			const user = getUserById(userId);

			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}

			if (user.avatar_url) {
				const filename = extractFilenameFromUrl(user.avatar_url);
				if (filename && filename !== '00000000-0000-0000-0000-000000000000.jpg') {
					const avatarPath = path.join(AVATARS_DIR, filename);
					if (!existsSync(avatarPath)) {
						updateUserAvatar(userId, '/avatars/00000000-0000-0000-0000-000000000000.jpg');
						user.avatar_url = '/avatars/00000000-0000-0000-0000-000000000000.jpg';
					}
				}
			}

			return {
				id: user.id,
				email: user.email,
				username: user.username,
				avatar_url: user.avatar_url,
				status: user.status,
				language: user.language ?? 'en',
				two_fa_enabled: !!user.two_fa_enabled,
				created_at: user.created_at,
			};
		}
	);

	fastify.patch(
		'/me',
		{
			preHandler: fastify.authGuard,
			schema: {
				body: {
					type: 'object',
					required: ['username'],
					additionalProperties: false,
					properties: {
						username: {
							type: 'string',
							minLength: 3,
							maxLength: 20,
							pattern: '^[a-zA-Z0-9_-]+$',
						},
					},
				},
			},
		},
		async (request, reply) => {
			const userId = request.user.id;
			const { username } = request.body;

			const existing = getUserByUsername(username);
			if (existing && existing.id !== userId) {
				reply.code(409);
				return { error: 'Username already taken' };
			}

			updateUsername(userId, username);

			const user = getUserById(userId);

			return {
				id: user.id,
				email: user.email,
				username: user.username,
				avatar_url: user.avatar_url,
				status: user.status,
				language: user.language ?? 'en',
				created_at: user.created_at,
			};
		}
	);

	fastify.patch(
		'/me/language',
		{
			preHandler: fastify.authGuard,
			schema: {
				body: {
					type: 'object',
					required: ['language'],
					additionalProperties: false,
					properties: {
						language: { type: 'string', enum: ['en', 'tr', 'fr'] },
					},
				},
			},
		},
		async (request) => {
			updateUserLanguage(request.user.id, request.body.language);
			return { ok: true };
		}
	);

	fastify.post(
		'/me/avatar',
		{
			preHandler: fastify.authGuard,
		},
		async (request, reply) => {
			const userId = request.user.id;

			const data = await request.file();

			if (!data) {
				reply.code(400);
				return { error: 'No file uploaded' };
			}

			const buffer = await data.toBuffer();

			if (!validateFileSize(buffer.length)) {
				reply.code(400);
				return { error: 'File too large. Maximum size is 5MB' };
			}

			if (!validateFileType(data.mimetype, buffer)) {
				reply.code(400);
				return { error: 'Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed' };
			}

			const filename = generateUniqueFilename(data.filename);
			const avatarPath = path.join(AVATARS_DIR, filename);

			await writeFile(avatarPath, buffer);

			const user = getUserById(userId);
			const oldAvatar = extractFilenameFromUrl(user.avatar_url);

			const avatarUrl = `/avatars/${filename}`;
			updateUserAvatar(userId, avatarUrl);

			if (oldAvatar && oldAvatar !== '00000000-0000-0000-0000-000000000000.jpg') {
				await deleteAvatar(oldAvatar);
			}

			const updatedUser = getUserById(userId);

			return {
				id: updatedUser.id,
				email: updatedUser.email,
				username: updatedUser.username,
				avatar_url: updatedUser.avatar_url,
				status: updatedUser.status,
				language: updatedUser.language ?? 'en',
				created_at: updatedUser.created_at,
			};
		}
	);

	fastify.patch(
		'/me/email',
		{
			preHandler: fastify.authGuard,
			schema: {
				body: {
					type: 'object',
					required: ['email'],
					additionalProperties: false,
					properties: {
						email: { type: 'string', format: 'email' },
					},
				},
			},
		},
		async (request, reply) => {
			const userId = request.user.id;
			const { email } = request.body;

			const currentUser = getUserById(userId);
			if (!currentUser.password_hash) {
				reply.code(400);
				return { error: 'Cannot change email for OAuth accounts' };
			}

			const existing = getUserByEmail(email);
			if (existing && existing.id !== userId) {
				reply.code(409);
				return { error: 'Email already in use' };
			}

			updateUserEmail(userId, email);

			const user = getUserById(userId);

			return {
				id: user.id,
				email: user.email,
				username: user.username,
				avatar_url: user.avatar_url,
				status: user.status,
				language: user.language ?? 'en',
				two_fa_enabled: !!user.two_fa_enabled,
				created_at: user.created_at,
			};
		}
	);

	fastify.patch(
		'/me/password',
		{
			preHandler: fastify.authGuard,
			schema: {
				body: {
					type: 'object',
					required: ['currentPassword', 'newPassword'],
					additionalProperties: false,
					properties: {
						currentPassword: { type: 'string', minLength: 8 },
						newPassword: { type: 'string', minLength: 8 },
					},
				},
			},
		},
		async (request, reply) => {
			const userId = request.user.id;
			const { currentPassword, newPassword } = request.body;

			const user = getUserById(userId);

			if (!user) {
				reply.code(404);
				return { error: 'User not found' };
			}

			if (!user.password_hash) {
				reply.code(400);
				return { error: 'Cannot change password for OAuth accounts' };
			}

			const isValid = await bcrypt.compare(currentPassword, user.password_hash);
			if (!isValid) {
				reply.code(401);
				return { error: 'Current password is incorrect' };
			}

			const newPasswordHash = await bcrypt.hash(newPassword, 10);
			updateUserPassword(userId, newPasswordHash);

			return { success: true };
		}
	);
}
