import { db } from './index.js';

export function recordOnlineMatch({ player1Id, player2Id, player1Score, player2Score, winnerId }) {
	return db
		.prepare(
			`INSERT INTO online_matches
				(player1_id, player2_id, player1_score, player2_score, winner_id)
			 VALUES (?, ?, ?, ?, ?)`
		)
		.run(player1Id, player2Id, player1Score, player2Score, winnerId ?? null);
}

export function getUserStats(userId) {
	const id = Number(userId);

	const onlineRow = db
		.prepare(
			`SELECT
				COUNT(*) AS total,
				SUM(CASE WHEN winner_id = ? THEN 1 ELSE 0 END) AS wins,
				SUM(CASE WHEN winner_id IS NOT NULL AND winner_id != ? THEN 1 ELSE 0 END) AS losses
			 FROM online_matches
			 WHERE player1_id = ? OR player2_id = ?`
		)
		.get(id, id, id, id);

	const tournamentRow = db
		.prepare(
			`SELECT
				COUNT(*) AS total,
				SUM(CASE WHEN winner_id = ? THEN 1 ELSE 0 END) AS wins,
				SUM(CASE WHEN winner_id IS NOT NULL AND winner_id != ? THEN 1 ELSE 0 END) AS losses
			 FROM matches
			 WHERE status = 'finished'
			   AND (player1_id = ? OR player2_id = ?)`
		)
		.get(id, id, id, id);

	const onlineWins       = Number(onlineRow.wins)       || 0;
	const onlineLosses     = Number(onlineRow.losses)     || 0;
	const onlineTotal      = Number(onlineRow.total)      || 0;
	const tournamentWins   = Number(tournamentRow.wins)   || 0;
	const tournamentLosses = Number(tournamentRow.losses) || 0;
	const tournamentTotal  = Number(tournamentRow.total)  || 0;

	return {
		wins:              onlineWins + tournamentWins,
		losses:            onlineLosses + tournamentLosses,
		total_games:       onlineTotal + tournamentTotal,
		online_wins:       onlineWins,
		online_losses:     onlineLosses,
		online_total:      onlineTotal,
		tournament_wins:   tournamentWins,
		tournament_losses: tournamentLosses,
		tournament_total:  tournamentTotal,
	};
}

export function getMatchHistory(userId) {
	const id = Number(userId);

	const onlineMatches = db
		.prepare(
			`SELECT
				om.id,
				'online'         AS mode,
				om.played_at,
				NULL             AS tournament_id,
				CASE WHEN om.player1_id = ? THEN om.player2_id ELSE om.player1_id END AS opponent_id,
				opp.username     AS opponent_username,
				opp.avatar_url   AS opponent_avatar,
				CASE WHEN om.player1_id = ? THEN om.player1_score ELSE om.player2_score END AS user_score,
				CASE WHEN om.player1_id = ? THEN om.player2_score ELSE om.player1_score END AS opponent_score,
				CASE
					WHEN om.winner_id IS NULL     THEN 'draw'
					WHEN om.winner_id = ?         THEN 'win'
					ELSE                               'loss'
				END AS result
			 FROM online_matches om
			 JOIN users opp ON opp.id = (
				CASE WHEN om.player1_id = ? THEN om.player2_id ELSE om.player1_id END
			 )
			 WHERE om.player1_id = ? OR om.player2_id = ?`
		)
		.all(id, id, id, id, id, id, id);

	const tournamentMatches = db
		.prepare(
			`SELECT
				m.id,
				'tournament'    AS mode,
				m.played_at,
				m.tournament_id,
				CASE WHEN m.player1_id = ? THEN m.player2_id ELSE m.player1_id END AS opponent_id,
				opp.username    AS opponent_username,
				opp.avatar_url  AS opponent_avatar,
				CASE WHEN m.player1_id = ? THEN m.player1_score ELSE m.player2_score END AS user_score,
				CASE WHEN m.player1_id = ? THEN m.player2_score ELSE m.player1_score END AS opponent_score,
				CASE
					WHEN m.winner_id IS NULL    THEN 'draw'
					WHEN m.winner_id = ?        THEN 'win'
					ELSE                             'loss'
				END AS result
			 FROM matches m
			 JOIN users opp ON opp.id = (
				CASE WHEN m.player1_id = ? THEN m.player2_id ELSE m.player1_id END
			 )
			 WHERE m.status = 'finished'
			   AND (m.player1_id = ? OR m.player2_id = ?)`
		)
		.all(id, id, id, id, id, id, id);

	return [...onlineMatches, ...tournamentMatches].sort((a, b) => {
		const ta = a.played_at ? new Date(a.played_at).getTime() : 0;
		const tb = b.played_at ? new Date(b.played_at).getTime() : 0;
		return tb - ta;
	});
}
