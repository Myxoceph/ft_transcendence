import { db } from '../db/index.js';

export function createUser({ email, passwordHash, username, avatarUrl = null }) {
	const stmt = db.prepare(`
		INSERT INTO users (email, password_hash, username, avatar_url)
		VALUES (?, ?, ?, ?)
	`);
	return stmt.run(email, passwordHash, username, avatarUrl);
}

export function getUserByEmail(email) {
	return db
		.prepare(
			`
		SELECT * FROM users WHERE email = ?
	`
		)
		.get(email);
}

export function getUserById(id) {
	return db
		.prepare(
			`
		SELECT id, email, username, avatar_url, status, created_at
		FROM users WHERE id = ?
	`
		)
		.get(id);
}

export function updateUserStatus(id, status) {
	return db
		.prepare(
			`
		UPDATE users SET status = ? WHERE id = ?
	`
		)
		.run(status, id);
}

export function updateUsername(id, username) {
	return db
		.prepare(
			`
		UPDATE users SET username = ? WHERE id = ?
	`
		)
		.run(username, id);
}

export function getUserByUsername(username) {
	return db
		.prepare(
			`
		SELECT * FROM users WHERE username = ?
	`
		)
		.get(username);
}
