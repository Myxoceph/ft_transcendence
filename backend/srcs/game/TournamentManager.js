export class TournamentManager {
	constructor(id, name, size, creatorId, creatorUsername) {
		this.id = id; // DB row id (number)
		this.name = name;
		this.size = size; // 4 | 8 | 16
		this.creatorId = creatorId;
		this.status = 'lobby'; // 'lobby' | 'active' | 'finished'

		this.participants = new Map([[creatorId, { userId: creatorId, username: creatorUsername }]]);
		this.pendingInvites = new Set();

		/** @type {Array<Array<TournamentMatch>>|null} */
		this.bracket = null;
		this.finished = false;
		this.champion = null; // winnerId
	}

	get participantCount() {
		return this.participants.size;
	}
	get isFull() {
		return this.participants.size >= this.size;
	}

	addPendingInvite(userId) {
		this.pendingInvites.add(userId);
	}
	hasPendingInvite(userId) {
		return this.pendingInvites.has(userId);
	}

	addParticipant(userId, username) {
		this.participants.set(userId, { userId, username });
		this.pendingInvites.delete(userId);
		return this.isFull;
	}

	removeParticipant(userId) {
		this.participants.delete(userId);
		this.pendingInvites.delete(userId);
	}

	startBracket() {
		this.status = 'active';

		const playerIds = [...this.participants.keys()];
		for (let i = playerIds.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[playerIds[i], playerIds[j]] = [playerIds[j], playerIds[i]];
		}

		const size = _nextPow2(playerIds.length);
		while (playerIds.length < size) playerIds.push(null);

		const rounds = [];
		let matchNum = 0;
		const round0 = [];
		for (let i = 0; i < playerIds.length; i += 2) {
			const p2 = playerIds[i + 1];
			round0.push({
				id: `t${this.id}_m${matchNum++}`,
				round: 0,
				player1: playerIds[i],
				player2: p2,
				winner: p2 === null ? playerIds[i] : null,
				played: p2 === null,
				roomId: null,
			});
		}
		rounds.push(round0);

		let prevSize = round0.length;
		let roundNum = 1;
		while (prevSize > 1) {
			const next = [];
			for (let i = 0; i < prevSize / 2; i++) {
				next.push({
					id: `t${this.id}_m${matchNum++}`,
					round: roundNum,
					player1: null,
					player2: null,
					winner: null,
					played: false,
					roomId: null,
				});
			}
			rounds.push(next);
			prevSize = next.length;
			roundNum++;
		}

		this.bracket = rounds;
		this._propagateWinners(0);
		return this;
	}

	getPlayableMatches() {
		if (!this.bracket) return [];

		for (const round of this.bracket) {
			const playable = round.filter(
				(m) => !m.played && m.player1 !== null && m.player2 !== null && !m.roomId
			);
			if (playable.length > 0) return playable;

			const waiting = round.filter((m) => !m.played);
			if (waiting.length > 0) return [];
		}
		return [];
	}

	recordMatchResult(matchId, winnerId) {
		if (!this.bracket) return;

		for (const round of this.bracket) {
			const match = round.find((m) => m.id === matchId);
			if (!match) continue;
			match.winner = winnerId;
			match.played = true;
			match.roomId = null;
			this._propagateWinners(match.round, false);
			break;
		}

		const finalMatch = this.bracket[this.bracket.length - 1][0];
		if (finalMatch.played && finalMatch.winner != null) {
			this.finished = true;
			this.champion = finalMatch.winner;
			this.status = 'finished';
		}
	}

	toPublicJSON() {
		return {
			id: this.id,
			name: this.name,
			size: this.size,
			creatorId: this.creatorId,
			status: this.status,
			participants: [...this.participants.values()],
			pendingInvites: [...this.pendingInvites],
			bracket: this.serializeBracket(),
			finished: this.finished,
			champion: this.champion,
			championUsername:
				this.champion != null ? (this.participants.get(this.champion)?.username ?? null) : null,
		};
	}

	serializeBracket() {
		if (!this.bracket) return null;
		return this.bracket.map((round) =>
			round.map((m) => ({
				id: m.id,
				round: m.round,
				player1: m.player1,
				player2: m.player2,
				winner: m.winner,
				played: m.played,
				player1Username:
					m.player1 != null ? (this.participants.get(m.player1)?.username ?? null) : null,
				player2Username:
					m.player2 != null ? (this.participants.get(m.player2)?.username ?? null) : null,
				winnerUsername:
					m.winner != null ? (this.participants.get(m.winner)?.username ?? null) : null,
			}))
		);
	}

	_propagateWinners(fromRound, byeAutoAdvance = true) {
		if (!this.bracket || fromRound >= this.bracket.length - 1) return;

		const curr = this.bracket[fromRound];
		const next = this.bracket[fromRound + 1];

		for (let i = 0; i < curr.length; i++) {
			const m = curr[i];
			if (m.winner == null) continue;

			const ni = Math.floor(i / 2);
			const slot = i % 2 === 0 ? 'player1' : 'player2';
			next[ni][slot] = m.winner;

			const nm = next[ni];

			if (byeAutoAdvance) {
				if (nm.player1 != null && nm.player2 === null) {
					nm.winner = nm.player1;
					nm.played = true;
					this._propagateWinners(fromRound + 1, true);
				} else if (nm.player2 != null && nm.player1 === null) {
					nm.winner = nm.player2;
					nm.played = true;
					this._propagateWinners(fromRound + 1, true);
				}
			} else {
				const otherI = i % 2 === 0 ? i + 1 : i - 1;
				const otherFeeder = curr[otherI];
				const otherSlot = i % 2 === 0 ? 'player2' : 'player1';

				if (nm[otherSlot] === null && otherFeeder && otherFeeder.played && otherFeeder.winner === null) {
				} else if (nm.player1 != null && nm.player2 === null && otherFeeder && otherFeeder.played) {
					nm.winner = nm.player1;
					nm.played = true;
					this._propagateWinners(fromRound + 1, false);
				} else if (nm.player2 != null && nm.player1 === null && otherFeeder && otherFeeder.played) {
					nm.winner = nm.player2;
					nm.played = true;
					this._propagateWinners(fromRound + 1, false);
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
