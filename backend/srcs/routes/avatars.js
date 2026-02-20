import path from 'path';
import { createReadStream, existsSync } from 'fs';

export default async function avatarsRoutes(fastify) {
	fastify.get('/avatars/:filename', async (request, reply) => {
		const { filename } = request.params;

		if (!/^[a-f0-9-]+\.(jpg|jpeg|png|gif|webp)$/i.test(filename)) {
			reply.code(400);
			return { error: 'Invalid filename' };
		}

		const avatarPath = path.join(process.cwd(), 'uploads', 'avatars', filename);

		if (!existsSync(avatarPath)) {
			const defaultPath = path.join(
				process.cwd(),
				'uploads',
				'avatars',
				'00000000-0000-0000-0000-000000000000.jpg'
			);
			reply.type('image/jpeg');
			return createReadStream(defaultPath);
		}

		const ext = path.extname(filename).toLowerCase();
		const mimeTypes = {
			'.jpg': 'image/jpeg',
			'.jpeg': 'image/jpeg',
			'.png': 'image/png',
			'.gif': 'image/gif',
			'.webp': 'image/webp',
		};

		reply.type(mimeTypes[ext] || 'application/octet-stream');
		return createReadStream(avatarPath);
	});
}
