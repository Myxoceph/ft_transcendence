CREATE TABLE online_matches (
	id          INTEGER PRIMARY KEY AUTOINCREMENT,
	player1_id  INTEGER NOT NULL,
	player2_id  INTEGER NOT NULL,
	player1_score INTEGER NOT NULL DEFAULT 0,
	player2_score INTEGER NOT NULL DEFAULT 0,
	winner_id   INTEGER,
	played_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (player1_id) REFERENCES users(id),
	FOREIGN KEY (player2_id) REFERENCES users(id),
	FOREIGN KEY (winner_id)  REFERENCES users(id)
);

CREATE INDEX idx_online_matches_player1 ON online_matches(player1_id);
CREATE INDEX idx_online_matches_player2 ON online_matches(player2_id);
CREATE INDEX idx_online_matches_played_at ON online_matches(played_at);
