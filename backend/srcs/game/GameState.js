import { Physics } from './Physics.js';

export class GameState
{
	constructor()
	{
		this.ARENA_W = 20;
		this.ARENA_H = 12;

		this.PADDLE_W		= 0.5;
		this.PADDLE_H		= 1;
		this.PADDLE_DEPTH	= 3;

		this.PADDLE_SPEED	= 12;

		this.BALL_RADIUS	= 0.4;
		this.BALL_SPEED		= 10 ;

		this.maxScore	= 3;

		this.frozenFor	= 3;

		this.isGameOver = false;

		this.ballPosition = { x: 0, y: 0.5, z: 0 };
		this.ballVelocity = { x: 0, y: 0.0, z: 0 };

		this._pendingBallVelocity = this._getBallVelocity();

		this.paddle1Position = 0;
		this.paddle2Position = 0;

		this.score = { player1: 0, player2: 0 };

		this._pendingBallVelocity = this._getBallVelocity();
	}

	update(deltaTime, playerInput)
	{
		if (this.isGameOver) return ;

		if (this.frozenFor > 0)
		{
			this.frozenFor -= deltaTime;

			if (this.frozenFor <= 0)
			{
				this.frozenFor  = 0;

				if (this._pendingBallVelocity)
				{
					this.ballVelocity			= this._pendingBallVelocity;
					this._pendingBallVelocity	= null;
				}
			}
			this._updatePaddles(deltaTime, playerInput);

			return ;
		}

		const maxStep = this.BALL_RADIUS * 0.5;
		const speed = Math.hypot(this.ballVelocity.x, this.ballVelocity.z);
		const steps = Math.max(1, Math.ceil((speed * deltaTime) / maxStep));
		const dt = deltaTime / steps;

		for (let i = 0; i < steps; i++) {
			this._updatePaddles(dt, playerInput);
			this._updateBall(dt);
			this._checkCollisions();
			this._checkScore();
			if (this.isGameOver) return;
		}
	}

	_updatePaddles(deltaTime, playerInput) {
		this._updateSinglePaddle('paddle1Position', playerInput.player1, deltaTime);
		this._updateSinglePaddle('paddle2Position', playerInput.player2, deltaTime);
	}

	_updateSinglePaddle(key, input, deltaTime) {
		this[key] += input * this.PADDLE_SPEED * deltaTime;

		const halfArena = this.ARENA_H * 0.5;
		const wallHalf = 0.25;
		const paddleHalf = this.PADDLE_DEPTH * 0.5;

		const min = -(halfArena - wallHalf - paddleHalf);
		const max = +(halfArena - wallHalf - paddleHalf);

		this[key] = Math.max(min, Math.min(max, this[key]));
	}

	_updateBall(deltaTime) {
		this.ballPosition.x += this.ballVelocity.x * deltaTime;
		this.ballPosition.y += this.ballVelocity.y * deltaTime;
		this.ballPosition.z += this.ballVelocity.z * deltaTime;
	}

	_handlePaddleCollision(ballAABB, paddleAABB, isLeft)
	{
		if (!Physics.checkAABBCollision(ballAABB, paddleAABB)) return ;

		if ( isLeft && this.ballVelocity.x >= 0) return ;
		if (!isLeft && this.ballVelocity.x <= 0) return ;

		const normal = Physics.getCollisionNormal(ballAABB, paddleAABB);
		const speed  = Math.hypot(this.ballVelocity.x, this.ballVelocity.y, this.ballVelocity.z);

		if (Math.abs(normal.x) >= Math.abs(normal.z))
		{
			const paddleCenterZ   = (paddleAABB.min.z + paddleAABB.max.z) * 0.5;
			const paddleHalfDepth = (paddleAABB.max.z - paddleAABB.min.z) * 0.5;

			const hitOffset = Math.max(-1, Math.min(1,
				(this.ballPosition.z - paddleCenterZ) / paddleHalfDepth
			));

			const maxAngle = Math.PI / 3;
			const angle    = hitOffset * maxAngle;
			const xDir     = isLeft ? 1 : -1;

			this.ballVelocity.x = Math.cos(angle) * speed * xDir;
			this.ballVelocity.y = 0;
			this.ballVelocity.z = Math.sin(angle) * speed;

			this.ballPosition.x = isLeft
				? paddleAABB.max.x + this.BALL_RADIUS
				: paddleAABB.min.x - this.BALL_RADIUS;
		}
		else
		{
			this.ballVelocity.z = -this.ballVelocity.z;

			if (normal.z > 0)
			{
				this.ballPosition.z = paddleAABB.min.z - this.BALL_RADIUS;
			}
			else
			{
				this.ballPosition.z = paddleAABB.max.z + this.BALL_RADIUS;
			}
		}

		// 5% speed boost per hit
		const n = Physics.normalize(this.ballVelocity);
		this.ballVelocity = Physics.scale(n, speed * 1.05);
	}

	_checkCollisions() {
		const ballAABB = this._getBallAABB();
		const halfArena = this.ARENA_H * 0.5;

		const botLimit = -halfArena + this.BALL_RADIUS;
		const topLimit = +halfArena - this.BALL_RADIUS;

		if (this.ballPosition.z <= botLimit) {
			this.ballPosition.z = botLimit;
			this.ballVelocity.z = +Math.abs(this.ballVelocity.z);
		} else if (this.ballPosition.z >= topLimit) {
			this.ballPosition.z = topLimit;
			this.ballVelocity.z = -Math.abs(this.ballVelocity.z);
		}

		this._handlePaddleCollision(ballAABB, this._getPaddle1AABB(), true);
		this._handlePaddleCollision(ballAABB, this._getPaddle2AABB(), false);
	}

	_checkScore() {
		const halfArena = this.ARENA_W * 0.5;

		if (this.ballPosition.x < -halfArena) {
			this.score.player2++;
			this._resetBall();
		} else if (this.ballPosition.x > +halfArena) {
			this.score.player1++;
			this._resetBall();
		}

		if (this.score.player1 >= this.maxScore || this.score.player2 >= this.maxScore) {
			this.isGameOver = true;
		}
	}

	_resetBall() {
		this.ballPosition = { x: 0, y: 0.5, z: 0 };
		this.ballVelocity = { x: 0, y: 0, z: 0 };
		this._pendingBallVelocity = this._getBallVelocity();
		this.frozenFor = 3;
	}

	_getBallVelocity() {
		const maxAngle = Math.PI / 6;
		const angle = (Math.random() * 2 - 1) * maxAngle;
		const dir = Math.random() < 0.5 ? -1 : 1;
		const speed = this.BALL_SPEED;

		return {
			x: Math.cos(angle) * speed * dir,
			y: 0,
			z: Math.sin(angle) * speed,
		};
	}

	_getBallAABB() {
		const size = this.BALL_RADIUS * 2;
		return Physics.createAABB(Physics.emptyAABB(), this.ballPosition, {
			x: size,
			y: size,
			z: size,
		});
	}

	_getPaddle1AABB() {
		const x = -this.ARENA_W / 2 + 1;
		return Physics.createAABB(
			Physics.emptyAABB(),
			{ x, y: 0.5, z: this.paddle1Position },
			{ x: this.PADDLE_W, y: this.PADDLE_H, z: this.PADDLE_DEPTH }
		);
	}

	_getPaddle2AABB() {
		const x = +this.ARENA_W / 2 - 1;
		return Physics.createAABB(
			Physics.emptyAABB(),
			{ x, y: 0.5, z: this.paddle2Position },
			{ x: this.PADDLE_W, y: this.PADDLE_H, z: this.PADDLE_DEPTH }
		);
	}

	reset() {
		this.ballPosition = { x: 0, y: 0.5, z: 0 };
		this.ballVelocity = { x: 0, y: 0.0, z: 0 };
		this.paddle1Position = 0;
		this.paddle2Position = 0;
		this.score = { player1: 0, player2: 0 };
		this.isGameOver = false;
		this.frozenFor = 3;
		this._pendingBallVelocity = this._getBallVelocity();
	}
}
