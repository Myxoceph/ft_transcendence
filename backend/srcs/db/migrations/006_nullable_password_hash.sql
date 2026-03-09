-- SQLite does not support ALTER COLUMN, so we recreate the table
-- to allow password_hash to be NULL (for Google OAuth users)

PRAGMA foreign_keys=OFF;

CREATE TABLE users_new (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	email TEXT UNIQUE NOT NULL,
	password_hash TEXT,
	username TEXT,
	avatar_url TEXT,
	two_fa_enabled INTEGER DEFAULT 0,
	two_fa_secret TEXT,
	status TEXT DEFAULT 'offline',
	language TEXT NOT NULL DEFAULT 'en',
	created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO users_new SELECT * FROM users;

DROP TABLE users;

ALTER TABLE users_new RENAME TO users;

-- Convert empty string password_hash to NULL for existing OAuth users
UPDATE users SET password_hash = NULL WHERE password_hash = '';

PRAGMA foreign_keys=ON;
