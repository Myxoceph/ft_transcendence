/**
 * TournamentManager
 *
 * In-memory online tournament bracket manager.
 * One instance lives per active tournament (lobby → active → finished).
 *
 * Bracket structure mirrors the frontend StateManager but is server-authoritative.
 * All match results flow from GameRoom callbacks → handleTournamentMatchResult → here.
 */

export class TournamentManager {
	constructor(id, name, size, creatorId, creatorUsername) {
		this.id          = id;          // DB row id (number)
		this.name        = name;
		this.size        = size;        // 2 | 4 | 8
		this.creatorId   = creatorId;
		this.status      = 'lobby';     // 'lobby' | 'active' | 'finished'

		// userId (number) → { userId, username }
		this.participants   = new Map([[creatorId, { userId: creatorId, username: creatorUsername }]]);
		// set of userIds with outstanding invites (not yet accepted/declined)
		this.pendingInvites = new Set();

		/** @type {Array<Array<TournamentMatch>>|null} */
		this.bracket     = null;
		this.finished    = false;
		this.champion    = null;        // winnerId
	}

	// ─── Participant management ──────────────────────────────────────────────

	get participantCount() { return this.participants.size; }
	get isFull()           { return this.participants.size >= this.size; }

	addPendingInvite(userId) { this.pendingInvites.add(userId); }
	hasPendingInvite(userId) { return this.pendingInvites.has(userId); }

	addParticipant(userId, username) {
		this.participants.set(userId, { userId, username });
		this.pendingInvites.delete(userId);
		return this.isFull;
	}

	removeParticipant(userId) {
		this.participants.delete(userId);
		this.pendingInvites.delete(userId);
	}

	// ─── Bracket ─────────────────────────────────────────────────────────────

	/** Build the bracket from current participants and set status to 'active'. */
	startBracket() {
		this.status = 'active';

		const playerIds = [...this.participants.keys()];

		// Fisher–Yates shuffle for random seeding
		for (let i = playerIds.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[playerIds[i], playerIds[j]] = [playerIds[j], playerIds[i]];
		}

		// Pad to next power of 2 with null = BYE
		const size = _nextPow2(playerIds.length);
		while (playerIds.length < size) playerIds.push(null);

		const rounds = [];
		let   matchNum = 0;

		// Round 0
		const round0 = [];
		for (let i = 0; i < playerIds.length; i += 2) {
			const p2 = playerIds[i + 1];
			round0.push({
				id:      `t${this.id}_m${matchNum++}`,
				round:   0,
				player1: playerIds[i],
				player2: p2,
				winner:  p2 === null ? playerIds[i] : null,
				played:  p2 === null,
				roomId:  null,
			});
		}
		rounds.push(round0);

		// Future rounds (empty slots)
		let prevSize = round0.length;
		let roundNum = 1;
		while (prevSize > 1) {
			const next = [];
			for (let i = 0; i < prevSize / 2; i++) {
				next.push({ id: `t${this.id}_m${matchNum++}`, round: roundNum, player1: null, player2: null, winner: null, played: false, roomId: null });
			}
			rounds.push(next);
			prevSize = next.length;
			roundNum++;
		}

		this.bracket = rounds;
		this._propagateWinners(0);
		return this;
	}

	/**
	 * Returns all unplayed matches in the *earliest* round that contains
	 * unplayed matches where both players are known.
	 * (Games in the same round run simultaneously.)
	 */
	getPlayableMatches() {
		if (!this.bracket) return [];

		for (const round of this.bracket) {
			const playable = round.filter(
				m => !m.played && m.player1 !== null && m.player2 !== null && !m.roomId
			);
			if (playable.length > 0) return playable;

			// If some unplayed matches are still waiting for players from prev round, stop here
			const waiting = round.filter(m => !m.played);
			if (waiting.length > 0) return [];
		}
		return [];
	}

	/** Record the result of a match and propagate winners. */
	recordMatchResult(matchId, winnerId) {
		if (!this.bracket) return;

		for (const round of this.bracket) {
			const match = round.find(m => m.id === matchId);
			if (!match) continue;
			match.winner = winnerId;
			match.played = true;
			match.roomId = null;
			this._propagateWinners(match.round, false); // false = no BYE auto-advance
			break;
		}

		// Check if the tournament is over (final match played)
		const finalMatch = this.bracket[this.bracket.length - 1][0];
		if (finalMatch.played && finalMatch.winner != null) {
			this.finished  = true;
			this.champion  = finalMatch.winner;
			this.status    = 'finished';
		}
	}

	// ─── Serialisation ───────────────────────────────────────────────────────

	/** Full public representation sent to clients. */
	toPublicJSON() {
		return {
			id:               this.id,
			name:             this.name,
			size:             this.size,
			creatorId:        this.creatorId,
			status:           this.status,
			participants:     [...this.participants.values()],
			pendingInvites:   [...this.pendingInvites],
			bracket:          this.serializeBracket(),
			finished:         this.finished,
			champion:         this.champion,
			championUsername: this.champion != null
				? (this.participants.get(this.champion)?.username ?? null)
				: null,
		};
	}

	/** Bracket with username annotations. */
	serializeBracket() {
		if (!this.bracket) return null;
		return this.bracket.map(round =>
			round.map(m => ({
				id:              m.id,
				round:           m.round,
				player1:         m.player1,
				player2:         m.player2,
				winner:          m.winner,
				played:          m.played,
				player1Username: m.player1 != null ? (this.participants.get(m.player1)?.username ?? null) : null,
				player2Username: m.player2 != null ? (this.participants.get(m.player2)?.username ?? null) : null,
				winnerUsername:  m.winner  != null ? (this.participants.get(m.winner)?.username  ?? null) : null,
			}))
		);
	}

	// ─── Private helpers ─────────────────────────────────────────────────────

	_propagateWinners(fromRound, byeAutoAdvance = true) {
		if (!this.bracket || fromRound >= this.bracket.length - 1) return;

		const curr = this.bracket[fromRound];
		const next = this.bracket[fromRound + 1];

		for (let i = 0; i < curr.length; i++) {
			const m = curr[i];
			if (m.winner == null) continue;

			const ni   = Math.floor(i / 2);
			const slot = i % 2 === 0 ? 'player1' : 'player2';
			next[ni][slot] = m.winner;

			// BYE auto-advance: only during initial bracket setup, never during live match propagation.
			// During live play, a null slot means the other semi-final is still in progress — not a BYE.
			if (byeAutoAdvance) {
				const nm = next[ni];
				if (nm.player1 != null && nm.player2 === null) {
					nm.winner = nm.player1; nm.played = true;
					this._propagateWinners(fromRound + 1, true);
				} else if (nm.player2 != null && nm.player1 === null) {
					nm.winner = nm.player2; nm.played = true;
					this._propagateWinners(fromRound + 1, true);
				}
			}
		}
	}
}

function _nextPow2(n) {
	if (n <= 1) return 2;
	let p = 1;
	while (p < n) p <<= 1;
	return p;
}
