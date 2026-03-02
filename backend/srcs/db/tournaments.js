import { db } from './index.js';

export function createTournament({ name, maxPlayers = 8 }) {
	const stmt = db.prepare(`
		INSERT INTO tournaments (name, max_players, status)
		VALUES (?, ?, 'pending')
	`);
	return stmt.run(name, maxPlayers);
}

export function getTournamentById(id) {
	return db
		.prepare(
			`
		SELECT 
			t.*,
			u.username as winner_username
		FROM tournaments t
		LEFT JOIN users u ON t.winner_id = u.id
		WHERE t.id = ?
	`
		)
		.get(id);
}

export function getAllTournaments(status = null) {
	if (status) {
		return db
			.prepare(
				`
			SELECT 
				t.*,
				u.username as winner_username,
				COUNT(DISTINCT tp.id) as participant_count
			FROM tournaments t
			LEFT JOIN users u ON t.winner_id = u.id
			LEFT JOIN tournament_participants tp ON t.id = tp.tournament_id
			WHERE t.status = ?
			GROUP BY t.id
			ORDER BY t.created_at DESC
		`
			)
			.all(status);
	}
	return db
		.prepare(
			`
		SELECT 
			t.*,
			u.username as winner_username,
			COUNT(DISTINCT tp.id) as participant_count
		FROM tournaments t
		LEFT JOIN users u ON t.winner_id = u.id
		LEFT JOIN tournament_participants tp ON t.id = tp.tournament_id
		GROUP BY t.id
		ORDER BY t.created_at DESC
	`
		)
		.all();
}

export function joinTournament(tournamentId, userId) {
	const stmt = db.prepare(`
		INSERT INTO tournament_participants (tournament_id, user_id)
		VALUES (?, ?)
	`);
	return stmt.run(tournamentId, userId);
}

export function getTournamentParticipants(tournamentId) {
	return db
		.prepare(
			`
		SELECT 
			tp.*,
			u.username,
			u.avatar_url
		FROM tournament_participants tp
		JOIN users u ON tp.user_id = u.id
		WHERE tp.tournament_id = ?
		ORDER BY tp.joined_at ASC
	`
		)
		.all(tournamentId);
}

export function getParticipantCount(tournamentId) {
	return db
		.prepare(
			`
		SELECT COUNT(*) as count
		FROM tournament_participants
		WHERE tournament_id = ?
	`
		)
		.get(tournamentId);
}

export function isUserInTournament(tournamentId, userId) {
	const result = db
		.prepare(
			`
		SELECT COUNT(*) as count
		FROM tournament_participants
		WHERE tournament_id = ? AND user_id = ?
	`
		)
		.get(tournamentId, userId);
	return result.count > 0;
}

export function startTournament(tournamentId) {
	const stmt = db.prepare(`
		UPDATE tournaments
		SET status = 'active', started_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`);
	return stmt.run(tournamentId);
}

export function finishTournament(tournamentId, winnerId) {
	const stmt = db.prepare(`
		UPDATE tournaments
		SET status = 'finished', finished_at = CURRENT_TIMESTAMP, winner_id = ?
		WHERE id = ?
	`);
	return stmt.run(winnerId, tournamentId);
}

export function createMatch({ tournamentId, round, matchNumber, player1Id, player2Id }) {
	const stmt = db.prepare(`
		INSERT INTO matches (tournament_id, round, match_number, player1_id, player2_id, status)
		VALUES (?, ?, ?, ?, ?, 'pending')
	`);
	return stmt.run(tournamentId, round, matchNumber, player1Id, player2Id);
}

export function getMatchById(id) {
	return db
		.prepare(
			`
		SELECT 
			m.*,
			p1.username as player1_username,
			p1.avatar_url as player1_avatar,
			p2.username as player2_username,
			p2.avatar_url as player2_avatar,
			w.username as winner_username
		FROM matches m
		JOIN users p1 ON m.player1_id = p1.id
		JOIN users p2 ON m.player2_id = p2.id
		LEFT JOIN users w ON m.winner_id = w.id
		WHERE m.id = ?
	`
		)
		.get(id);
}

export function getTournamentMatches(tournamentId) {
	return db
		.prepare(
			`
		SELECT 
			m.*,
			p1.username as player1_username,
			p1.avatar_url as player1_avatar,
			p2.username as player2_username,
			p2.avatar_url as player2_avatar,
			w.username as winner_username
		FROM matches m
		JOIN users p1 ON m.player1_id = p1.id
		JOIN users p2 ON m.player2_id = p2.id
		LEFT JOIN users w ON m.winner_id = w.id
		WHERE m.tournament_id = ?
		ORDER BY 
			CASE m.round
				WHEN 'finals' THEN 1
				WHEN 'semifinals' THEN 2
				WHEN 'quarterfinals' THEN 3
			END,
			m.match_number ASC
	`
		)
		.all(tournamentId);
}

export function updateMatchResult(matchId, player1Score, player2Score, winnerId) {
	const stmt = db.prepare(`
		UPDATE matches
		SET 
			player1_score = ?,
			player2_score = ?,
			winner_id = ?,
			status = 'finished',
			played_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`);
	return stmt.run(player1Score, player2Score, winnerId, matchId);
}

export function updateParticipantPlacement(tournamentId, userId, placement) {
	const stmt = db.prepare(`
		UPDATE tournament_participants
		SET placement = ?
		WHERE tournament_id = ? AND user_id = ?
	`);
	return stmt.run(placement, tournamentId, userId);
}

export function getUserTournamentHistory(userId) {
	return db
		.prepare(
			`
		SELECT
			t.id           AS tournament_id,
			t.name         AS tournament_name,
			t.status       AS tournament_status,
			t.created_at,
			t.finished_at,
			t.max_players,
			tp.placement,
			uw.username    AS winner_username,
			t.winner_id
		FROM tournament_participants tp
		JOIN tournaments t ON t.id = tp.tournament_id
		LEFT JOIN users uw ON uw.id = t.winner_id
		WHERE tp.user_id = ?
		  AND t.status IN ('active', 'finished')
		ORDER BY t.created_at DESC
	`
		)
		.all(userId);
}
