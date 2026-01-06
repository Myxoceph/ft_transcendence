import { db } from './index.js';

export function createUser(email, passwordHash) {
	const stmt = db.prepare(`
	INSERT INTO users (email, password_hash)
	VALUES (?, ?)
`);
	return stmt.run(email, passwordHash);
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
	SELECT id, email, created_at
	FROM users
	WHERE id = ?
`
		)
		.get(id);
}

export function getAllUsers() {
	return db
		.prepare(
			`
	SELECT id, email, created_at
	FROM users
	ORDER BY created_at DESC
`
		)
		.all();
}
