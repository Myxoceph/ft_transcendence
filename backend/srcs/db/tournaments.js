import { db } from './index.js';

export function createTournament({ name, maxPlayers = 8 }) {
	const stmt = db.prepare(`
		INSERT INTO tournaments (name, max_players, status)
		VALUES (?, ?, 'pending')
	`);
	return stmt.run(name, maxPlayers);
}

export function joinTournament(tournamentId, userId) {
	const stmt = db.prepare(`
		INSERT INTO tournament_participants (tournament_id, user_id)
		VALUES (?, ?)
	`);
	return stmt.run(tournamentId, userId);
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
