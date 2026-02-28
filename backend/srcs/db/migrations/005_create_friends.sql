CREATE TABLE friendships (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
<<<<<<< Updated upstream
	user_id INTEGER NOT NULL,
	friend_id INTEGER NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending',
=======
	requester_id INTEGER NOT NULL,
	addressee_id INTEGER NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','blocked')),
>>>>>>> Stashed changes
	created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
	updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (user_id) REFERENCES users(id),
	FOREIGN KEY (friend_id) REFERENCES users(id),
	CHECK (user_id != friend_id),
	UNIQUE(user_id, friend_id)
);

CREATE TABLE blocked_users (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	user_id INTEGER NOT NULL,
	blocked_user_id INTEGER NOT NULL,
	created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (user_id) REFERENCES users(id),
	FOREIGN KEY (blocked_user_id) REFERENCES users(id),
	CHECK (user_id != blocked_user_id),
	UNIQUE(user_id, blocked_user_id)
);

CREATE INDEX idx_friendships_user ON friendships(user_id);
CREATE INDEX idx_friendships_friend ON friendships(friend_id);
CREATE INDEX idx_friendships_status ON friendships(status);
CREATE INDEX idx_blocked_users_user ON blocked_users(user_id);
CREATE INDEX idx_blocked_users_blocked ON blocked_users(blocked_user_id);
