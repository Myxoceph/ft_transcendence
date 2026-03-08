import { randomUUID } from 'crypto';
import { unlink } from 'fs/promises';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AVATARS_DIR = path.join(__dirname, '../../uploads/avatars');

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024;

const MAGIC_BYTES = {
	'image/jpeg': [0xff, 0xd8, 0xff],
	'image/png': [0x89, 0x50, 0x4e, 0x47],
	'image/gif': [0x47, 0x49, 0x46],
	'image/webp': [0x52, 0x49, 0x46, 0x46],
};

export function validateFileType(mimetype, buffer) {
	if (!ALLOWED_TYPES.includes(mimetype)) {
		return false;
	}

	const magicBytes = MAGIC_BYTES[mimetype];
	if (!magicBytes) {
		return false;
	}

	for (let i = 0; i < magicBytes.length; i++) {
		if (buffer[i] !== magicBytes[i]) {
			return false;
		}
	}

	return true;
}

export function validateFileSize(size) {
	return size > 0 && size <= MAX_SIZE;
}

export function generateUniqueFilename(originalFilename) {
	const ext = path.extname(originalFilename).toLowerCase();
	if (!['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext)) {
		throw new Error('Invalid file extension');
	}
	return `${randomUUID()}${ext}`;
}

export async function deleteAvatar(filename) {
	if (!filename) return;

	const avatarPath = path.join(AVATARS_DIR, filename);
	try {
		await unlink(avatarPath);
	} catch (err) {
		if (err.code !== 'ENOENT') {
			throw err;
		}
	}
}

export function extractFilenameFromUrl(avatarUrl) {
	if (!avatarUrl) return null;
	return path.basename(avatarUrl);
}
