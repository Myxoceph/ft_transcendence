import { db } from './index.js';

export function createUser({ email, passwordHash, username = null, avatarUrl = null }) {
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
	SELECT id, email, username, avatar_url, two_fa_enabled, status, language, created_at
	FROM users
	WHERE id = ?
`
		)
		.get(id);
}

export function updateUserLanguage(id, language) {
	return db
		.prepare('UPDATE users SET language = ? WHERE id = ?')
		.run(language, id);
}

export function getAllUsers() {
	return db
		.prepare(
			`
	SELECT id, email, username, avatar_url, status, created_at
	FROM users
	ORDER BY created_at DESC
`
		)
		.all();
}

export function updateUsername(id, username) {
	return db
		.prepare(
			`
	UPDATE users
	SET username = ?
	WHERE id = ?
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

export function updateUserAvatar(id, avatarUrl) {
	return db
		.prepare(
			`
	UPDATE users
	SET avatar_url = ?
	WHERE id = ?
`
		)
		.run(avatarUrl, id);
}

export function updateUserStatus(id, status) {
	return db
		.prepare(
			`
	UPDATE users
	SET status = ?
	WHERE id = ?
`
		)
		.run(status, id);
}

export function updateUserEmail(id, email) {
	return db
		.prepare(
			`
	UPDATE users
	SET email = ?
	WHERE id = ?
`
		)
		.run(email, id);
}

export function updateUserPassword(id, passwordHash) {
	return db
		.prepare(
			`
	UPDATE users
	SET password_hash = ?
	WHERE id = ?
`
		)
		.run(passwordHash, id);
}

export function set2FASecret(id, secret) {
	return db
		.prepare('UPDATE users SET two_fa_secret = ? WHERE id = ?')
		.run(secret, id);
}

export function enable2FA(id) {
	return db
		.prepare('UPDATE users SET two_fa_enabled = 1 WHERE id = ?')
		.run(id);
}

export function disable2FA(id) {
	return db
		.prepare('UPDATE users SET two_fa_enabled = 0, two_fa_secret = NULL WHERE id = ?')
		.run(id);
}

export function get2FASecret(id) {
	const row = db
		.prepare('SELECT two_fa_secret FROM users WHERE id = ?')
		.get(id);
	return row ? row.two_fa_secret : null;
}
