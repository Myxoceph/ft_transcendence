CREATE TABLE users (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	email TEXT UNIQUE NOT NULL,
	password_hash TEXT NOT NULL,
	username TEXT,
	avatar_url TEXT,
	two_fa_enabled INTEGER DEFAULT 0,
	two_fa_secret TEXT,
	status TEXT DEFAULT 'offline',
	language TEXT NOT NULL DEFAULT 'en',
	created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
