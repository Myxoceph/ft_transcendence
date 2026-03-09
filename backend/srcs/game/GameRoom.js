import { GameState } from './GameState.js';

export class GameRoom {
	constructor(id) {
		this.id = id;
		this.player1 = null;
		this.player2 = null;
		this.isActive = false;
		this.tickRate = 60;
		this.gameState = new GameState();
		this.lastTickTime = Date.now();
		this.tickInterval = null;
		this.onGameComplete = null;
		this.player1Ready = false;
		this.player2Ready = false;
	}

	addPlayer(player) {
		if (!this.player1) {
			this.player1 = player;
			player.roomID = this.id;
			player.playerN = 1;
			console.log(`Player ${player.name} joined room ${this.id} as Player 1`);
			return true;
		}

		if (!this.player2) {
			this.player2 = player;
			player.roomID = this.id;
			player.playerN = 2;
			console.log(`Player ${player.name} joined room ${this.id} as Player 2`);
			this._startGame();
			return true;
		}

		return false;
	}

	removePlayer(playerId) {
		let disconnectedPlayer = null;
		let remainingPlayer = null;

		if (this.player1?.id === playerId) {
			console.log(`Player 1 (${this.player1.name}) left room ${this.id}`);
			disconnectedPlayer = this.player1;
			remainingPlayer = this.player2;
			this.player1 = null;
		} else if (this.player2?.id === playerId) {
			console.log(`Player 2 (${this.player2.name}) left room ${this.id}`);
			disconnectedPlayer = this.player2;
			remainingPlayer = this.player1;
			this.player2 = null;
		}

		if (this.isActive) {
			this._stopGame();
			this._notifyOpponentDisconnected(disconnectedPlayer, remainingPlayer);
		}
	}

	isEmpty() {
		return !this.player1 && !this.player2;
	}

	isFull() {
		return !!this.player1 && !!this.player2;
	}

	_startGame() {
		if (!this.player1 || !this.player2) {
			console.error('Cannot start game: Room not full');
			return;
		}

		this.player1._opponentId = this.player2.id;
		this.player2._opponentId = this.player1.id;

		console.log(`Starting game in room ${this.id}`);

		this.isActive = true;
		this.lastTickTime = Date.now();

		this.gameState.reset();

		this.player1.send({
			type: 'match_found',
			roomId: this.id,
			playerNumber: 1,
			opponentName: this.player2.name,
			opponentId: Number(this.player2.id),
		});

		this.player2.send({
			type: 'match_found',
			roomId: this.id,
			playerNumber: 2,
			opponentName: this.player1.name,
			opponentId: Number(this.player1.id),
		});
	}

	setPlayerReady(playerN) {
		if (playerN === 1) this.player1Ready = true;
		if (playerN === 2) this.player2Ready = true;

		if (this.player1Ready && this.player2Ready) {
			this.player1?.send({ type: 'both_ready' });
			this.player2?.send({ type: 'both_ready' });
			this.lastTickTime = Date.now();
			this._startGameLoop();
		}
	}

	_startGameLoop() {
		const tickMs = 1000 / this.tickRate;
		let expected = Date.now() + tickMs;

		const loop = () => {
			if (!this.isActive) return;
			this._tick();
			const drift = Date.now() - expected;
			expected += tickMs;
			this.tickInterval = setTimeout(loop, Math.max(0, tickMs - drift));
		};

		this.tickInterval = setTimeout(loop, tickMs);
		console.log(`Game loop started (${this.tickRate} ticks/sec) in room ${this.id}`);
	}

	_tick() {
		if (!this.isActive || !this.player1 || !this.player2) return;

		const now = Date.now();
		const deltaTime = Math.min((now - this.lastTickTime) / 1000, 0.05);

		this.lastTickTime = now;

		const previousScore = { ...this.gameState.score };

		this.gameState.update(deltaTime, {
			player1: this.player1.input,
			player2: this.player2.input,
		});

		this.player1.paddlePos = this.gameState.paddle1Position;
		this.player2.paddlePos = this.gameState.paddle2Position;

		if (
			this.gameState.score.player1 !== previousScore.player1 ||
			this.gameState.score.player2 !== previousScore.player2
		) {
			this._handleGoal(previousScore);
		}

		if (this.gameState.isGameOver) {
			this._broadcastGameState();
			this._handleGameOver();
			return;
		}

		this._broadcastGameState();
	}

	_broadcastGameState() {
		if (!this.player1 || !this.player2) return;

		const message = {
			type: 'game_state',
			timestamp: Date.now(),
			ball: {
				position: {
					x: this.gameState.ballPosition.x,
					y: this.gameState.ballPosition.y,
					z: this.gameState.ballPosition.z,
				},
			},
			paddle1: { z: this.gameState.paddle1Position },
			paddle2: { z: this.gameState.paddle2Position },
			score: {
				player1: this.gameState.score.player1,
				player2: this.gameState.score.player2,
			},

			countdown: Math.ceil(this.gameState.frozenFor),
		};

		this.player1.send(message);
		this.player2.send(message);
	}

	_handleGoal(previousScore) {
		if (!this.player1 || !this.player2) return;

		const scorer = this.gameState.score.player1 > previousScore.player1 ? 1 : 2;

		const message = {
			type: 'goal_scored',
			scorer,
			score: {
				player1: this.gameState.score.player1,
				player2: this.gameState.score.player2,
			},
		};

		this.player1.send(message);
		this.player2.send(message);

		console.log(
			`Goal! Player ${scorer} scored. Score: ${this.gameState.score.player1} - ${this.gameState.score.player2}`
		);
	}

	_handleGameOver() {
		if (!this.player1 || !this.player2) return;

		const winner = this.gameState.score.player1 >= this.gameState.maxScore ? 1 : 2;

		const message = {
			type: 'game_over',
			winner,
			finalScore: {
				player1: this.gameState.score.player1,
				player2: this.gameState.score.player2,
			},
		};

		this.player1.send(message);
		this.player2.send(message);

		console.log(
			`Game Over! Player ${winner} wins! Final score: ${this.gameState.score.player1} - ${this.gameState.score.player2}`
		);

		this.onMatchResult?.({
			player1Id: parseInt(this.player1.id),
			player2Id: parseInt(this.player2.id),
			player1Score: this.gameState.score.player1,
			player2Score: this.gameState.score.player2,
			winnerId: winner === 1 ? parseInt(this.player1.id) : parseInt(this.player2.id),
		});

		this._finalizeGame();
	}

	_notifyOpponentDisconnected(disconnectedPlayer, remainingPlayer) {
		if (remainingPlayer) {
			remainingPlayer.send({ type: 'opponent_disconnected' });
		}

		// Award the win to the remaining player
		if (remainingPlayer && disconnectedPlayer) {
			const winnerId = parseInt(remainingPlayer.id);
			const loserId = parseInt(disconnectedPlayer.id);
			if (!isNaN(winnerId) && !isNaN(loserId)) {
				this.onMatchResult?.({
					player1Id: winnerId,
					player2Id: loserId,
					player1Score: this.gameState.score[remainingPlayer.playerN === 1 ? 'player1' : 'player2'],
					player2Score: this.gameState.score[disconnectedPlayer.playerN === 1 ? 'player1' : 'player2'],
					winnerId,
				});
			}
		} else if (!remainingPlayer && disconnectedPlayer) {
			// Both players disconnected — no winner
			console.log(`Room ${this.id}: both players disconnected, no result recorded`);
		}

		this._finalizeGame();
	}

	_finalizeGame() {
		this._stopGame();
		this.onGameComplete?.(this.id);
	}

	_stopGame() {
		if (this.tickInterval) {
			clearTimeout(this.tickInterval);
			this.tickInterval = null;
		}

		this.isActive = false;

		console.log(`Game stopped in room ${this.id}`);
	}

	dispose() {
		this._stopGame();
		this.player1 = null;
		this.player2 = null;
	}
}
