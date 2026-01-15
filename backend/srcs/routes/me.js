import { getUserById, updateUsername, getUserByUsername, updateUserAvatar } from '../db/users.js';
import { writeFile } from 'fs/promises';
import path from 'path';
import {
	validateFileType,
	validateFileSize,
	generateUniqueFilename,
	deleteAvatar,
	extractFilenameFromUrl,
} from '../utils/avatar.js';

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

			return {
				id: user.id,
				email: user.email,
				username: user.username,
				avatar_url: user.avatar_url,
				status: user.status,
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
				created_at: user.created_at,
			};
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
			const avatarPath = path.join(process.cwd(), 'uploads', 'avatars', filename);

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
				created_at: updatedUser.created_at,
			};
		}
	);
}
