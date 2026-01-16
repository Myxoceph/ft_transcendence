CREATE TABLE tournaments (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	name TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending',
	max_players INTEGER NOT NULL DEFAULT 8,
	created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
	started_at DATETIME,
	finished_at DATETIME,
	winner_id INTEGER,
	FOREIGN KEY (winner_id) REFERENCES users(id)
);

CREATE TABLE tournament_participants (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	tournament_id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
	placement INTEGER,
	FOREIGN KEY (tournament_id) REFERENCES tournaments(id),
	FOREIGN KEY (user_id) REFERENCES users(id),
	UNIQUE(tournament_id, user_id)
);

CREATE TABLE matches (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	tournament_id INTEGER NOT NULL,
	round TEXT NOT NULL,
	match_number INTEGER NOT NULL,
	player1_id INTEGER NOT NULL,
	player2_id INTEGER NOT NULL,
	player1_score INTEGER DEFAULT 0,
	player2_score INTEGER DEFAULT 0,
	winner_id INTEGER,
	status TEXT NOT NULL DEFAULT 'pending',
	played_at DATETIME,
	FOREIGN KEY (tournament_id) REFERENCES tournaments(id),
	FOREIGN KEY (player1_id) REFERENCES users(id),
	FOREIGN KEY (player2_id) REFERENCES users(id),
	FOREIGN KEY (winner_id) REFERENCES users(id)
);

CREATE INDEX idx_tournaments_status ON tournaments(status);
CREATE INDEX idx_tournament_participants_tournament ON tournament_participants(tournament_id);
CREATE INDEX idx_tournament_participants_user ON tournament_participants(user_id);
CREATE INDEX idx_matches_tournament ON matches(tournament_id);
CREATE INDEX idx_matches_status ON matches(status);
