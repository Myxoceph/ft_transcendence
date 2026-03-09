import { Color3, Vector3, Mesh, MeshBuilder, Scene, StandardMaterial } from '@babylonjs/core';

import { CollisionComponent, CollisionLayer	} from './engine/ecs/components/CollisionComponent.js'	;
import { TransformComponent					} from './engine/ecs/components/TransformComponent.js'	;
import { VelocityComponent					} from './engine/ecs/components/VelocityComponent.js'	;
import { InputComponent						} from './engine/ecs/components/InputComponent.js'		;
import { MeshComponent						} from './engine/ecs/components/MeshComponent.js'		;

import { CollisionSystem, CollisionEvent	} from './engine/ecs/systems/CollisionSystem.js';
import { MovementSystem						} from './engine/ecs/systems/MovementSystem.js'	;
import { RenderSystem						} from './engine/ecs/systems/RenderSystem.js'	;
import { InputSystem						} from './engine/ecs/systems/InputSystem.js'	;

import { GameManager						} from './engine/game/GameManager.js'		;
import { GameStateManager					} from './engine/game/GameStateManager.js'	;

import { ChatService						} from '../utils/ChatService.js';

import { GameEngine							} from './engine/core/GameEngine.js'	;
import { SceneManager						} from './engine/render/SceneManager.js';
import { CollisionDetection					} from './engine/physics/CollisionDetection.js';

import { World } from './engine/ecs/core/World.js';

import { isMobile, TouchControls	} from './engine/ui/TouchControls.js'	;

// ─── Game Const ──────────────────────────────────────────────────────────────

const CANVAS_ID			= 'gameCanvas';

const ARENA_W			= 20;
const ARENA_H			= 12;

const MESH_Y = 0.5;

const WALL_H			= 1.0;
const WALL_D			= 0.5;
const WALL_HALF_D		= WALL_D / 2;

const PADDLE_W 			= 0.5;
const PADDLE_H 			= 1;
const PADDLE_D 			= 3;

const PADDLE_HALF_W		= PADDLE_W / 2;
const PADDLE_HALF_D		= PADDLE_D / 2;

const PADDLE_X_OFFSET	= 1;

const BALL_DIAMTR		= 0.8;
const BALL_RADIUS		= BALL_DIAMTR / 2;

const DEF_MAX_SCORE		= 5;

const DEF_BALL_SPEED	= 7;
const DEF_PADD_SPEED	= 8;

const BALL_SPEED_BOOST	= 1.05;
const MAX_PADDLE_ANGLE	= Math.PI / 3; // 60°

const SUBSTEP_THRESHOLD = 0.2;

const TARGET_FPS		= 60;
const INPUT_TICK_MS		= 1000 / TARGET_FPS;

const COUNTDOWN_SECS	= 3;

const EV =
{
	STOP			: 'pong:stop'		,
	START			: 'pong:start'		,
	PAUSE			: 'pong:pause'		,
	SCORE			: 'pong:score'		,
	RESUME			: 'pong:resume'		,
	GAME_OVER		: 'pong:gameOver'	,
	COUNTDOWN		: 'pong:countdown'	,

	OL_ERROR		: 'pong:online:error'		,
	OL_WAITING		: 'pong:online:waiting'		,
	OL_BOTH_READY	: 'pong:online:bothReady'	,
	OL_MATCH_FOUND	: 'pong:online:matchFound'	,
	OL_PLAYER_READY	: 'pong:online:playerReady'	,
	OL_OPPONENT_LEFT: 'pong:online:opponentLeft',
} as const;

const NAME =
{
	PLAYER1_PADDLE	: 'Player1Paddle',
	PLAYER2_PADDLE	: 'Player2Paddle',

	BALL			: 'Ball',

	TOP_WALL		: 'TopWall',
	BOT_WALL		: 'BottomWall',
} as const;

// ─── Bridge state ────────────────────────────────────────────────────────────

let engineInstance			: GameEngine	| null = null;

let isInitialized = false;

let touchControlsInstance	: TouchControls	| null = null;

let onlineWsCleanup: (() => void) | null = null;

// ─── Session Management ──────────────────────────────────────────────────────

function resetSession(): void
{
	if (onlineWsCleanup)
	{
		onlineWsCleanup();
		onlineWsCleanup = null;
	}

	touchControlsInstance?.dispose();
	touchControlsInstance = null;

	engineInstance?.dispose();
	engineInstance = null;

	isInitialized = false;

	const gm = GameManager.getInstance();

	gm.clearCallbacks	();
	gm.reset			();
}

// ─── Engine Bootstrapping ────────────────────────────────────────────────────

interface BootResult
{
	engine			: GameEngine;

	sceneManager	: SceneManager;
	scene			: Scene;

	mobile			: boolean;
	canvas			: HTMLCanvasElement;
}

function bootEngine(mobileAlpha = Math.PI): BootResult | null
{
	const canvas = document.getElementById(CANVAS_ID) as HTMLCanvasElement | null;
	if  (!canvas)
	{
		console.error('[PongBridge] #GameCanvas not found!');
		return null;
	}

	const engine		= new GameEngine	({ canvasId: CANVAS_ID, antialias: true, targetFPS: TARGET_FPS });

	engineInstance		= engine;

	const sceneManager	= new SceneManager	(engine);
	sceneManager.setupDefaultLighting		();

	const mobile = isMobile();

	if (mobile)
		sceneManager.setupMobileTopDownCamera	(Vector3.Zero(), mobileAlpha);
	else
		sceneManager.setupDefaultCamera			();

	return { engine, sceneManager, scene: sceneManager.getScene(), mobile, canvas };
}

// ─── Send score to UI ────────────────────────────────────────────────────────

function emitScore		(player: 1 | 2, score: number): void
{
	window.dispatchEvent(
		new CustomEvent(EV.SCORE,
		{
			detail: { player, score },
		})
	);
}

function emitGameOver	(winner: string): void
{
	window.dispatchEvent(
		new CustomEvent(EV.GAME_OVER,
		{
			detail: { winner },
		})
	);
}

// ─── event.key → event.code conversion ───────────────────────────────────────

function toEventCode(key: string): string
{
	if (key.length === 1 && /[a-zA-Z]/.test(key))
	{
		return `Key${key.toUpperCase()}`;
	}
	if (key === ' '		) return 'Space'		;
	if (/^\d$/.test(key)) return `Digit${key}`	;

	return key;
}

// ─── Const Meshes ────────────────────────────────────────────────────────────

interface ArenaMeshes
{
	topWall: Mesh;
	botWall: Mesh;

	paddle1: Mesh;
	paddle2: Mesh;

	ball: Mesh;
}

function buildArena(scene: Scene): ArenaMeshes
{
	const ground = MeshBuilder.CreateGround(
		'ground',
		{ width: ARENA_W, height: ARENA_H },
		scene
	);

	const groundMat				= new StandardMaterial	('groundMat', scene);
	groundMat	.diffuseColor	= new Color3			(0.05, 0.02, 0.1);
	ground		.material		= groundMat;

	const wallMat				= new StandardMaterial	('wallMat', scene);
	wallMat.diffuseColor		= new Color3			(0.4, 0.20, 0.6);
	wallMat.emissiveColor		= new Color3			(0.1, 0.05, 0.2);

	const topWall = MeshBuilder.CreateBox(
		NAME.TOP_WALL,
		{ width: ARENA_W, height: WALL_H, depth: WALL_D },
		scene
	);
	topWall.material = wallMat;
	topWall.position.set(0, MESH_Y, -ARENA_H / 2);

	const botWall = MeshBuilder.CreateBox(
		NAME.BOT_WALL,
		{ width: ARENA_W, height: WALL_H, depth: WALL_D },
		scene
	);
	botWall.material = wallMat;
	botWall.position.set(0, MESH_Y, +ARENA_H / 2);

	const paddle1		= MeshBuilder.CreateBox(
		'paddle1',
		{ width: PADDLE_W, height: PADDLE_H, depth: PADDLE_D },
		scene
	);
	const p1Mat			= new StandardMaterial('paddle1Mat', scene);

	p1Mat.diffuseColor	= new Color3(0.20, 0.6, 1.0);
	p1Mat.emissiveColor	= new Color3(0.05, 0.2, 0.5);

	paddle1.material	= p1Mat;

	paddle1.position.set(-ARENA_W / 2 + PADDLE_X_OFFSET, MESH_Y, 0);

	const paddle2		= MeshBuilder.CreateBox(
		'paddle2',
		{ width: PADDLE_W, height: PADDLE_H, depth: PADDLE_D },
		scene
	);
	const p2Mat			= new StandardMaterial('paddle2Mat', scene);

	p2Mat.diffuseColor	= new Color3(1.0, 0.30, 0.30);
	p2Mat.emissiveColor	= new Color3(0.5, 0.05, 0.05);

	paddle2.material	= p2Mat;

	paddle2.position.set(+ARENA_W / 2 - PADDLE_X_OFFSET, MESH_Y, 0);

	const ball				= MeshBuilder.CreateSphere	('ball', { diameter: BALL_DIAMTR }, scene);
	const ballMat			= new StandardMaterial		('ballMat', scene);

	ballMat.diffuseColor	= new Color3(1.0, 0.9, 0.20);
	ballMat.emissiveColor	= new Color3(0.8, 0.7, 0.05);

	ball.material			= ballMat;

	ball.position.set(0, MESH_Y, 0);

	return { topWall, botWall, paddle1, paddle2, ball };
}

// ─── ECS Paddle Entity Helper ────────────────────────────────────────────────

function createPaddleEntity(
	world	: World	,

	name	: string,

	mesh	: Mesh	,

	x		: number,

	upKey	: string,
	dwKey	: string
)
{
	const entity = world.createEntity(name);

	entity.addComponent(new TransformComponent	(new Vector3(x, MESH_Y, 0)));
	entity.addComponent(new VelocityComponent	()		);
	entity.addComponent(new MeshComponent		(mesh)	);

	entity.addComponent(new InputComponent		({ vertical: { negative: dwKey, positive: upKey } }));

	entity.addComponent(
		new CollisionComponent
		(
			new Vector3(PADDLE_W, PADDLE_H, PADDLE_D),

			CollisionLayer.Player	,
			CollisionLayer.Ball		,

			false,
			true
		)
	);

	return entity;
}

// ─── Game Start ──────────────────────────────────────────────────────────────

function initGame(
	player1Name: string,
	player2Name: string,
	settings?: Record<string, unknown>
): void
{
	resetSession();

	const boot = bootEngine();
	if  (!boot) return ;

	const { engine, scene, mobile, canvas } = boot;

	const gameManager = GameManager.getInstance();

	GameStateManager.getInstance();

	gameManager.initialize
	({
		maxScore	: DEF_MAX_SCORE	,

		ballSpeed	: DEF_BALL_SPEED,
		paddSpeed	: (settings?.paddleSpeed as number) ?? DEF_PADD_SPEED,
	});

	gameManager.onScoreChange((scores) =>
	{
		emitScore(1, scores.player1);
		emitScore(2, scores.player2);
	});

	gameManager.onGameOver((winner) =>
		{
		const winnerName = winner === 'player1' ? player1Name : player2Name;
		emitGameOver(winnerName);
	});

	const world = new World();

	world.addSystem(new InputSystem		());
	world.addSystem(new RenderSystem	());
	world.addSystem(new MovementSystem	());
	world.addSystem(new CollisionSystem	());

	const collisionSystem	= world			.getSystem('CollisionSystem') as CollisionSystem;
	const config			= gameManager	.getConfig();

	const BALL_SPEED		= config.ballSpeed;

	const
	{
		topWall	: topWall,
		botWall	: botWall,

		paddle1	: paddle1Mesh,
		paddle2	: paddle2Mesh,

		ball	: ballMesh,

	} = buildArena(scene);

	function makeWall(mesh: Mesh, z: number)
	{
		const entity = world.createEntity(mesh.name);

		entity.addComponent(new TransformComponent	(new Vector3(0, MESH_Y, z)));
		entity.addComponent(new MeshComponent		(mesh));

		entity.addComponent(
			new CollisionComponent(
				new Vector3(ARENA_W, WALL_H, WALL_D),
				CollisionLayer.Wall,
				CollisionLayer.Ball,
				false,
				true
			)
		);

		entity.addComponent(new VelocityComponent());

		return entity;
	}

	makeWall(topWall, -ARENA_H / 2);
	makeWall(botWall, +ARENA_H / 2);

	const p1Key		= toEventCode((settings?.player1Up		as string) ?? 'w');
	const p1KeyDown	= toEventCode((settings?.player1Down	as string) ?? 's');

	const p2Key		= toEventCode((settings?.player2Up		as string) ?? 'ArrowUp'		);
	const p2KeyDown	= toEventCode((settings?.player2Down	as string) ?? 'ArrowDown'	);

	const paddle1Entity = createPaddleEntity(
		world,

		NAME.PLAYER1_PADDLE,

		paddle1Mesh,

		-ARENA_W / 2 + PADDLE_X_OFFSET,

		p1Key,
		p1KeyDown
	);

	const paddle2Entity = createPaddleEntity(
		world,

		NAME.PLAYER2_PADDLE,

		paddle2Mesh,

		+ARENA_W / 2 - PADDLE_X_OFFSET,

		p2Key,
		p2KeyDown
	);

	const ballEntity = world.createEntity(NAME.BALL);

	ballEntity.addComponent(new TransformComponent	(new Vector3(0, MESH_Y, 0)));
	ballEntity.addComponent(new MeshComponent		(ballMesh));

	ballEntity.addComponent(new VelocityComponent	(new Vector3(BALL_SPEED, 0, BALL_SPEED * 0.5)));

	ballEntity.addComponent
	(
		new CollisionComponent
		(
			new Vector3(BALL_DIAMTR, BALL_DIAMTR, BALL_DIAMTR),

			CollisionLayer.Ball,
			CollisionLayer.Player | CollisionLayer.Wall
		)
	);

	collisionSystem.registerCollisionCallback(ballEntity.id, (event: CollisionEvent) =>
	{
		const ballVelocity	= ballEntity.getComponent<VelocityComponent	>('Velocity' );
		const ballTransform	= ballEntity.getComponent<TransformComponent>('Transform');

		if (!ballVelocity || !ballTransform) return;

		const isBallA	= event.entityA.id === ballEntity.id;
		const dot		= Vector3.Dot(ballVelocity.linear, event.normal);

		if (isBallA ? dot <= 0 : dot >= 0) return ;

		const other = isBallA ? event.entityB : event.entityA;

		const speed = ballVelocity.linear.length();

		if (other.name === NAME.PLAYER1_PADDLE || other.name === NAME.PLAYER2_PADDLE)
		{
			const paddleTransform = other.getComponent<TransformComponent>('Transform');

			const isLeft	= other.name === NAME.PLAYER1_PADDLE;
			const paddleZ	= paddleTransform?.position.z ?? 0;

			const hitOffset	= Math.max(
				-1,
				Math.min(1, (ballTransform.position.z - paddleZ) / PADDLE_HALF_D)
			);

			const angle	= hitOffset * MAX_PADDLE_ANGLE;
			const xDir	= isLeft ? 1 : -1;

			ballVelocity.linear.x = Math.cos(angle) * speed * xDir;
			ballVelocity.linear.y = 0;
			ballVelocity.linear.z = Math.sin(angle) * speed;

			ballTransform.position.x = isLeft
				? -ARENA_W / 2 + PADDLE_X_OFFSET + PADDLE_HALF_W + BALL_RADIUS
				: +ARENA_W / 2 - PADDLE_X_OFFSET - PADDLE_HALF_W - BALL_RADIUS;
		}
		else
		{
			const reflected = CollisionDetection.reflect(ballVelocity.linear, event.normal);

			ballVelocity.linear.copyFrom(reflected);
		}

		ballVelocity.linear.normalize().scaleInPlace(speed * BALL_SPEED_BOOST);
	});

	let frozenUntil			= 0;
	let lastCountdownVal	= 0;

	function resetBall(): void
	{
		const t = ballEntity.getComponent<TransformComponent>('Transform');
		const v = ballEntity.getComponent<VelocityComponent >('Velocity' );

		if (!t || !v) return ;

		t.position	.set(0, MESH_Y, 0);
		v.linear	.set(0, 0, 0);

		frozenUntil			= Date.now() + COUNTDOWN_SECS * 1000;
		lastCountdownVal	= COUNTDOWN_SECS;

		window.dispatchEvent(new CustomEvent(EV.COUNTDOWN, { detail: { countdown: COUNTDOWN_SECS } }));
	}

	engine.registerUpdateCallback((deltaTime: number) =>
	{
		if (!gameManager.isGameActive())
		{
			const rs = world.getSystem	('RenderSystem') as RenderSystem;
			rs?.update(world.getEntities(), deltaTime);

			return ;
		}

		if (frozenUntil > 0)
		{
			const now  = Date.now();
			const secs = Math.ceil((frozenUntil - now) / 1000);

			if (now >= frozenUntil)
			{
				frozenUntil = 0;

				const fv	= ballEntity.getComponent<VelocityComponent>('Velocity');

				if (fv)
				{
					fv.linear.set(
						BALL_SPEED * (Math.random() > 0.5 ? 1 : -1),
						0,
						BALL_SPEED * (Math.random() - 0.5)
					);
				}

				if (lastCountdownVal !== 0)
				{
					lastCountdownVal = 0;
					window.dispatchEvent(new CustomEvent(EV.COUNTDOWN, { detail: { countdown: 0 } }));
				}
			}
			else if (secs !== lastCountdownVal)
			{
				lastCountdownVal = secs;

				window.dispatchEvent(new CustomEvent(EV.COUNTDOWN, { detail: { countdown: secs } }));
			}
		}

		const ballVelComp	= ballEntity.getComponent<VelocityComponent>('Velocity');
		const ballSpeed		= ballVelComp ? ballVelComp.linear.length() : 0;

		const steps	= Math.max(1, Math.ceil((ballSpeed * deltaTime) / SUBSTEP_THRESHOLD));
		const dt	= deltaTime / steps;

		for (let i = 0; i < steps; i++)
		{
			world.update(dt);

			for (const entity of [paddle1Entity, paddle2Entity])
			{
				const t = entity.getComponent<TransformComponent>('Transform');

				if (t)
				{
					const half = ARENA_H / 2 - WALL_HALF_D - PADDLE_HALF_D;

					if (t.position.z < -half) t.position.z = -half;
					if (t.position.z > +half) t.position.z = +half;
				}
			}

			const bt = ballEntity.getComponent<TransformComponent>('Transform');

			if (bt)
			{
				if (bt.position.x < -ARENA_W / 2)
				{
					gameManager.addScore('player2');
					resetBall();
					break ;
				}
				else if (bt.position.x > +ARENA_W / 2)
				{
					gameManager.addScore('player1');
					resetBall();
					break ;
				}
			}
		}
	});

	engine.setScene	(scene);
	engine.start	();

	if (mobile)
	{
		const p1UpKey	= (settings?.player1Up		as string) ?? 'w';
		const p1DownKey	= (settings?.player1Down	as string) ?? 's';

		const p2UpKey	= (settings?.player2Up		as string) ?? 'ArrowUp'  ;
		const p2DownKey	= (settings?.player2Down	as string) ?? 'ArrowDown';

		touchControlsInstance = new TouchControls
		([
			{
				position: 'top',
				config:
				{
					leftKey  : p2UpKey,
					leftCode : toEventCode(p2UpKey),

					rightKey : p2DownKey,
					rightCode: toEventCode(p2DownKey),
				},
			},
			{
				position: 'bot',
				config:
				{
					leftKey  : p1UpKey,
					leftCode : toEventCode(p1UpKey),

					rightKey : p1DownKey,
					rightCode: toEventCode(p1DownKey),
				},
			},
		]);
		const gameContainer = canvas.parentElement;

		if (gameContainer) touchControlsInstance.mount(gameContainer);
	}

	gameManager.startGame();

	resetBall();

	isInitialized = true;

	console.log(`[PongBridge] ▶ Game started: ${player1Name} vs ${player2Name}`);
}

// ─── Online Mode ─────────────────────────────────────────────────────────────

function initOnlineGame(playerName: string, _token: string, inviteRoomId?: string): void
{
	resetSession();

	const boot = bootEngine(0);
	if  (!boot) return ;

	const { engine, sceneManager, scene, mobile: onlineMobile, canvas } = boot;

	let myPlayerNumber	: 1 | 2 | null = null;

	let opponentName	= 'Opponent';

	type NetState = { ballX: number; ballZ: number; p1z: number; p2z: number; countdown: number };

	let prevState			: NetState | null = null;
	let currState			: NetState | null = null;

	let stateInterval		= INPUT_TICK_MS;
	let lastStateTime		=  0;
	let lastCountdownVal	= -1;

	const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

	const { paddle1: p1Mesh, paddle2: p2Mesh, ball: ballMesh } = buildArena(scene);

	const pressedKeys	= new Set<string>();

	const getVerticalInput = (): number =>
	{
		const pos = pressedKeys.has('a') || pressedKeys.has('A') || pressedKeys.has('ArrowLeft' );
		const neg = pressedKeys.has('d') || pressedKeys.has('D') || pressedKeys.has('ArrowRight');

		if (pos && !neg) return +1;
		if (neg && !pos) return -1;

		return 0;
	};
	const onKU = (e: KeyboardEvent) =>
	{
		pressedKeys.delete	(e.key);
	};
	const onKD = (e: KeyboardEvent) =>
	{
		pressedKeys.add		(e.key);
	};

	window.addEventListener('keyup'  , onKU);
	window.addEventListener('keydown', onKD);

	engine.registerUpdateCallback((_dt: number) =>
	{
		if (!currState) return ;

		if (currState.countdown > 0)
		{
			ballMesh.position.set(0, MESH_Y, 0);
			p1Mesh.position.z	= currState.p1z;
			p2Mesh.position.z	= currState.p2z;
			return ;
		}

		const elapsed	= Date.now() - lastStateTime;
		const t			= Math.min(elapsed / stateInterval, 1.5);

		const canLerp	= prevState !== null && prevState.countdown === 0;

		ballMesh.position.set(
			canLerp ? lerp(prevState!.ballX, currState.ballX, t) : currState.ballX,
			MESH_Y,
			canLerp ? lerp(prevState!.ballZ, currState.ballZ, t) : currState.ballZ,
		);

		p1Mesh.position.z = canLerp ? lerp(prevState!.p1z, currState.p1z, t) : currState.p1z;
		p2Mesh.position.z = canLerp ? lerp(prevState!.p2z, currState.p2z, t) : currState.p2z;
	});

	/* ── Use the shared ChatService WebSocket instead of opening a second one ── */

	const unsubs: (() => void)[] = [];

	let inputTick: ReturnType<typeof setInterval> | null = null;

	const onPlayerReady = () =>
	{
		if (ChatService.isConnected())
		{
			ChatService.sendRaw({ type: 'player_ready' });
		}
	};
	window.addEventListener(EV.OL_PLAYER_READY, onPlayerReady);

	/* Send initial game action once ChatService is confirmed open */
	const startGame = () =>
	{
		if (inviteRoomId)
		{
			ChatService.sendRaw({ type: 'join_room', roomId: inviteRoomId });
		}
		else
		{
			ChatService.sendRaw({ type: 'find_match' });
			window.dispatchEvent(new CustomEvent(EV.OL_WAITING));
		}

		inputTick = setInterval(() =>
		{
			if (ChatService.isConnected() && myPlayerNumber !== null)
				ChatService.sendRaw({ type: 'input', vertical: getVerticalInput() * (myPlayerNumber === 2 ? -1 : 1) });
		}, INPUT_TICK_MS);
	};

	if (ChatService.isConnected())
	{
		startGame();
	}
	else
	{
		const off = ChatService.on('connected', () => { off(); startGame(); });
		unsubs.push(off);
	}

	/* ── Game event listeners via ChatService ── */

	unsubs.push(ChatService.on('match_found', (msg: any) =>
	{
		opponentName	= msg.opponentName ?? 'Opponent';
		myPlayerNumber	= msg.playerNumber as 1 | 2;

		{
			const cam = sceneManager.getCamera();

			if   (cam)
			{
				const alpha = myPlayerNumber === 1 ? Math.PI : 0;

				cam.alpha = alpha;

				cam.lowerAlphaLimit = alpha;
				cam.upperAlphaLimit = alpha;
			}
		}

		if (onlineMobile)
		{
			touchControlsInstance?.dispose();

			const isP1 = myPlayerNumber === 1;

			touchControlsInstance = new TouchControls
			([
				{
					position: 'bot',
					config	: isP1
				? { leftKey: 'a', leftCode: 'KeyA', rightKey: 'd', rightCode: 'KeyD' }
				: { leftKey: 'd', leftCode: 'KeyD', rightKey: 'a', rightCode: 'KeyA' },
				},
			]);

			if (canvas.parentElement) touchControlsInstance.mount(canvas.parentElement);
		}

		window.dispatchEvent(
			new CustomEvent(EV.OL_MATCH_FOUND,
			{
				detail: {
					playerNumber: myPlayerNumber,

					opponentName,
					opponentId	: msg.opponentId ?? null,
				},
			})
		);
	}));

	unsubs.push(ChatService.on('both_ready', () =>
	{
		window.dispatchEvent(new CustomEvent(EV.OL_BOTH_READY));
	}));

	unsubs.push(ChatService.on('game_state', (msg: any) =>
	{
		const now	= Date.now();

		if (lastStateTime > 0)
			stateInterval = Math.max(8, now - lastStateTime);

		lastStateTime	= now;

		prevState		= currState;
		currState		=
		{
			ballX		: msg.ball.position.x,
			ballZ		: msg.ball.position.z,
			p1z			: msg.paddle1.z,
			p2z			: msg.paddle2.z,
			countdown	: (msg.countdown as number) ?? 0,
		};

		emitScore(1, msg.score.player1);
		emitScore(2, msg.score.player2);
		{
			const cd = currState.countdown;

			if (cd !== lastCountdownVal)
			{
				lastCountdownVal = cd;
				window.dispatchEvent(new CustomEvent(EV.COUNTDOWN, { detail: { countdown: cd } }));
			}
		}
	}));

	unsubs.push(ChatService.on('game_over', (msg: any) =>
	{
		const p1Name = myPlayerNumber === 1 ? playerName : opponentName;
		const p2Name = myPlayerNumber === 2 ? playerName : opponentName;
		emitGameOver(msg.winner === 1 ? p1Name : p2Name);

		if (inputTick)
		{
			clearInterval(inputTick);
			inputTick = null;
		}
		window.removeEventListener('keyup'	, onKU);
		window.removeEventListener('keydown', onKD);
		window.removeEventListener(EV.OL_PLAYER_READY, onPlayerReady);
	}));

	unsubs.push(ChatService.on('opponent_disconnected', () =>
	{
		window.dispatchEvent(new CustomEvent(EV.OL_OPPONENT_LEFT));
		doCleanup			();
	}));

	unsubs.push(ChatService.on('game_error', (msg: any) =>
	{
		console.error('[OnlineGame]', msg.message);

		window.dispatchEvent
		(
			new CustomEvent('pong:online:error', { detail: { message: msg.message } })
		);
		doCleanup();
	}));

	/* Forward tournament events that arrive during a game */
	for (const tEvt of ['tournament_cancelled', 'tournament_bracket_update', 'tournament_finished', 'tournament_match_ready'] as const)
	{
		unsubs.push(ChatService.on(tEvt, (msg: any) =>
		{
			window.dispatchEvent(new CustomEvent(`pong:ws:${tEvt}`, { detail: msg }));
		}));
	}

	unsubs.push(ChatService.on('disconnected', () =>
	{
		window.dispatchEvent
		(
			new CustomEvent(EV.OL_ERROR, { detail: { message: 'Connection lost' } })
		);
		doCleanup();
	}));

	let cleanupFired = false;

	function doCleanup()
	{
		if (inputTick)
		{
			clearInterval(inputTick);
			inputTick = null;
		}
		window.removeEventListener('keyup', onKU);
		window.removeEventListener('keydown', onKD);
		window.removeEventListener(EV.OL_PLAYER_READY, onPlayerReady);

		// Unsubscribe all ChatService listeners registered by this game session
		for (const off of unsubs) off();
		unsubs.length = 0;

		if (!cleanupFired) {
			cleanupFired = true;
			window.dispatchEvent(new CustomEvent('pong:game:cleanup'));
		}
	}

	onlineWsCleanup = doCleanup;

	engine.setScene	(scene);
	engine.start	();

	isInitialized = true;

	console.log(`[PongBridge] 🌐 Online game: ${playerName}`);
}

// ─── UI Event ────────────────────────────────────────────────────────────────

window.addEventListener(EV.START, (e: Event) =>
{
	const detail = (
		e as CustomEvent<{
			mode		?: string;

			player1		?: string;
			player2		?: string;
			playerName	?: string;

			token		?: string;

			settings	?: Record<string, unknown>;
		}>
	).detail;

	if (detail.mode === 'online')
	{
		initOnlineGame	(detail.playerName ?? 'Player', detail.token ?? '', (detail as any).inviteRoomId);
	}
	else
	{
		initGame		(detail.player1 ?? 'Player 1', detail.player2 ?? 'Player 2', detail.settings);
	}
});

window.addEventListener(EV.PAUSE, () =>
{
	if (isInitialized)
	{
		GameManager.getInstance().pauseGame();
	}
});

window.addEventListener(EV.RESUME, () =>
{
	if (isInitialized)
	{
		GameManager.getInstance().resumeGame();
	}
});

window.addEventListener(EV.STOP, resetSession);

console.log('[PongBridge] Ready — waiting for pong:start event.');
