/**
 * frontend-bridge.ts
 *
 * Babylon.js oyun motorunu frontend UI'ına bağlayan köprü.
 * Bu dosya GameEngine'i doğrudan başlatmaz; pong:start eventi gelince başlatır.
 *
 * UI → Oyun  : pong:start, pong:pause, pong:resume, pong:stop
 * Oyun → UI  : pong:score, pong:gameOver
 */

import { Color3, MeshBuilder, StandardMaterial, Vector3 } from '@babylonjs/core';

import { CollisionComponent, CollisionLayer } from './engine/ecs/components/CollisionComponent.js';
import { TransformComponent } from './engine/ecs/components/TransformComponent.js';
import { VelocityComponent } from './engine/ecs/components/VelocityComponent.js';
import { InputComponent } from './engine/ecs/components/InputComponent.js';
import { MeshComponent } from './engine/ecs/components/MeshComponent.js';

import { CollisionSystem, CollisionEvent } from './engine/ecs/systems/CollisionSystem.js';
import { MovementSystem } from './engine/ecs/systems/MovementSystem.js';
import { RenderSystem } from './engine/ecs/systems/RenderSystem.js';
import { InputSystem } from './engine/ecs/systems/InputSystem.js';

import { World } from './engine/ecs/core/World.js';

import { GameStateManager } from './engine/game/GameStateManager.js';
import { GameManager } from './engine/game/GameManager.js';

import { GameEngine } from './engine/core/GameEngine.js';
import { SceneManager } from './engine/render/SceneManager.js';
import { CollisionDetection } from './engine/physics/CollisionDetection.js';
import { isMobile, TouchControls } from './engine/ui/TouchControls.js';
import type { TouchRowConfig } from './engine/ui/TouchControls.js';

// ─── Oyun sabitleri ────────────────────────────────────────────────────────────

const ARENA_WIDTH = 20;
const ARENA_HEIGHT = 12;

// ─── Bridge state ──────────────────────────────────────────────────────────────

let engineInstance: GameEngine | null = null;
let isInitialized = false;
let touchControlsInstance: TouchControls | null = null;

// ─── Yardımcı: UI'ya skor gönder ──────────────────────────────────────────────

function emitScore(player: 1 | 2, score: number): void {
	window.dispatchEvent(
		new CustomEvent('pong:score', {
			detail: { player, score },
		})
	);
}

function emitGameOver(winner: string): void {
	window.dispatchEvent(
		new CustomEvent('pong:gameOver', {
			detail: { winner },
		})
	);
}

// ─── Yardımcı: event.key → event.code dönüşümü ───────────────────────────────
// InputManager event.code kullanır (KeyW, KeyS, ArrowUp, ...)
// SettingsScreen event.key saklar ('w', 's', 'ArrowUp', ...)

function toEventCode(key: string): string {
	if (key.length === 1 && /[a-zA-Z]/.test(key)) {
		return `Key${key.toUpperCase()}`; // 'w' → 'KeyW'
	}
	if (key === ' ') return 'Space';
	if (/^\d$/.test(key)) return `Digit${key}`; // '1' → 'Digit1'
	return key; // ArrowUp, ArrowDown, vb. zaten doğru format
}

// ─── Oyunu başlat ─────────────────────────────────────────────────────────────

function initGame(
	player1Name: string,
	player2Name: string,
	settings?: Record<string, unknown>
): void {
	if (isInitialized) {
		// Önceki instance'ı tam temizle
		touchControlsInstance?.dispose();
		touchControlsInstance = null;
		engineInstance?.dispose();
		engineInstance = null;
		isInitialized = false;
	}

	// Singleton'ları sıfırla, eski callback'leri temizle
	{
		const gm = GameManager.getInstance();
		gm.clearCallbacks();
		gm.reset();
	}

	const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
	if (!canvas) {
		console.error('[PongBridge] #gameCanvas bulunamadı! GameScreen henüz mount edilmedi.');
		return;
	}

	// ── Motor ────────────────────────────────────────────────────
	const engine = new GameEngine({
		canvasId: 'gameCanvas',
		antialias: true,
		targetFPS: 60,
	});
	engineInstance = engine;

	const sceneManager = new SceneManager(engine);
	sceneManager.setupDefaultLighting();

	const mobile = isMobile();
	if (mobile) {
		sceneManager.setupMobileTopDownCamera(Vector3.Zero());
	} else {
		sceneManager.setupDefaultCamera();
	}

	const scene = sceneManager.getScene();

	// ── Yöneticiler ──────────────────────────────────────────────
	const gameManager = GameManager.getInstance();
	GameStateManager.getInstance(); // motoru aktif tut

	gameManager.initialize({
		maxScore: 5,
		ballSpeed: 7,
		paddleSpeed: (settings?.paddleSpeed as number) ?? 8,
	});

	// ── Skor callback'i — UI'ya ilet ────────────────────────────
	gameManager.onScoreChange((scores) => {
		emitScore(1, scores.player1);
		emitScore(2, scores.player2);
	});

	// ── Oyun bitti callback'i ─────────────────────────────────────
	gameManager.onGameOver((winner) => {
		const winnerName = winner === 'player1' ? player1Name : player2Name;
		emitGameOver(winnerName);
	});

	// ── ECS ───────────────────────────────────────────────────────
	const world = new World();
	world.addSystem(new InputSystem());
	world.addSystem(new RenderSystem());
	world.addSystem(new MovementSystem());
	world.addSystem(new CollisionSystem());

	const collisionSystem = world.getSystem('CollisionSystem') as CollisionSystem;
	const config = gameManager.getConfig();
	const BALL_SPEED = config.ballSpeed;

	// ── Zemin ─────────────────────────────────────────────────────
	const ground = MeshBuilder.CreateGround(
		'ground',
		{ width: ARENA_WIDTH, height: ARENA_HEIGHT },
		scene
	);
	const groundMat = new StandardMaterial('groundMat', scene);
	groundMat.diffuseColor = new Color3(0.05, 0.02, 0.1);
	ground.material = groundMat;

	// ── Duvarlar ──────────────────────────────────────────────────
	const wallMat = new StandardMaterial('wallMat', scene);
	wallMat.diffuseColor = new Color3(0.4, 0.2, 0.6);
	wallMat.emissiveColor = new Color3(0.1, 0.05, 0.2);

	function makeWall(name: string, z: number) {
		const mesh = MeshBuilder.CreateBox(name, { width: ARENA_WIDTH, height: 1, depth: 0.5 }, scene);
		mesh.material = wallMat;
		const entity = world.createEntity(name);
		entity.addComponent(new TransformComponent(new Vector3(0, 0.5, z)));
		entity.addComponent(new MeshComponent(mesh));
		entity.addComponent(
			new CollisionComponent(
				new Vector3(ARENA_WIDTH, 1, 0.5),
				CollisionLayer.Wall,
				CollisionLayer.Ball,
				false,
				true
			)
		);
		entity.addComponent(new VelocityComponent());
		return entity;
	}
	makeWall('TopWall', -ARENA_HEIGHT / 2);
	makeWall('BottomWall', +ARENA_HEIGHT / 2);

	// ── Paddle 1 (W/S) ───────────────────────────────────────────
	const p1Key = toEventCode((settings?.player1Up as string) ?? 'w');
	const p1KeyDown = toEventCode((settings?.player1Down as string) ?? 's');

	const paddle1Mesh = MeshBuilder.CreateBox('paddle1', { width: 0.5, height: 1, depth: 3 }, scene);
	const paddle1Mat = new StandardMaterial('paddle1Mat', scene);
	paddle1Mat.diffuseColor = new Color3(0.2, 0.6, 1);
	paddle1Mat.emissiveColor = new Color3(0.05, 0.2, 0.5);
	paddle1Mesh.material = paddle1Mat;

	const paddle1Entity = world.createEntity('Player1Paddle');
	paddle1Entity.addComponent(new TransformComponent(new Vector3(-ARENA_WIDTH / 2 + 1, 0.5, 0)));
	paddle1Entity.addComponent(new VelocityComponent());
	paddle1Entity.addComponent(new MeshComponent(paddle1Mesh));
	paddle1Entity.addComponent(
		new InputComponent({ vertical: { negative: p1KeyDown, positive: p1Key } })
	);
	paddle1Entity.addComponent(
		new CollisionComponent(
			new Vector3(0.5, 1, 3),
			CollisionLayer.Player,
			CollisionLayer.Ball,
			false,
			true
		)
	);

	// ── Paddle 2 (↑/↓) ───────────────────────────────────────────
	const p2Key = (settings?.player2Up as string) ?? 'ArrowUp';
	const p2KeyDown = (settings?.player2Down as string) ?? 'ArrowDown';

	const paddle2Mesh = MeshBuilder.CreateBox('paddle2', { width: 0.5, height: 1, depth: 3 }, scene);
	const paddle2Mat = new StandardMaterial('paddle2Mat', scene);
	paddle2Mat.diffuseColor = new Color3(1, 0.3, 0.3);
	paddle2Mat.emissiveColor = new Color3(0.5, 0.05, 0.05);
	paddle2Mesh.material = paddle2Mat;

	const paddle2Entity = world.createEntity('Player2Paddle');
	paddle2Entity.addComponent(new TransformComponent(new Vector3(+ARENA_WIDTH / 2 - 1, 0.5, 0)));
	paddle2Entity.addComponent(new VelocityComponent());
	paddle2Entity.addComponent(new MeshComponent(paddle2Mesh));
	paddle2Entity.addComponent(
		new InputComponent({ vertical: { negative: p2KeyDown, positive: p2Key } })
	);
	paddle2Entity.addComponent(
		new CollisionComponent(
			new Vector3(0.5, 1, 3),
			CollisionLayer.Player,
			CollisionLayer.Ball,
			false,
			true
		)
	);

	// ── Top ───────────────────────────────────────────────────────
	const ballMesh = MeshBuilder.CreateSphere('ball', { diameter: 0.8 }, scene);
	const ballMat = new StandardMaterial('ballMat', scene);
	ballMat.diffuseColor = new Color3(1, 0.9, 0.2);
	ballMat.emissiveColor = new Color3(0.8, 0.7, 0.05);
	ballMesh.material = ballMat;

	const ballEntity = world.createEntity('Ball');
	ballEntity.addComponent(new TransformComponent(new Vector3(0, 0.5, 0)));
	ballEntity.addComponent(new MeshComponent(ballMesh));
	ballEntity.addComponent(new VelocityComponent(new Vector3(BALL_SPEED, 0, BALL_SPEED * 0.5)));
	ballEntity.addComponent(
		new CollisionComponent(
			new Vector3(0.8, 0.8, 0.8),
			CollisionLayer.Ball,
			CollisionLayer.Player | CollisionLayer.Wall
		)
	);

	collisionSystem.registerCollisionCallback(ballEntity.id, (event: CollisionEvent) => {
		const ballVel = ballEntity.getComponent<VelocityComponent>('Velocity');
		const ballTransform = ballEntity.getComponent<TransformComponent>('Transform');
		if (!ballVel || !ballTransform) return;

		const isBallA = event.entityA.id === ballEntity.id;
		const dot = Vector3.Dot(ballVel.linear, event.normal);
		if (isBallA ? dot <= 0 : dot >= 0) return;

		const other = isBallA ? event.entityB : event.entityA;
		const speed = ballVel.linear.length();

		if (other.name === 'Player1Paddle' || other.name === 'Player2Paddle') {
			// Classic Pong angle: center → straight, edge → ±60°
			const paddleTransform = other.getComponent<TransformComponent>('Transform');
			const isLeft = other.name === 'Player1Paddle';
			const paddleHalfDepth = 1.5;
			const paddleZ = paddleTransform?.position.z ?? 0;
			const hitOffset = Math.max(-1, Math.min(1,
				(ballTransform.position.z - paddleZ) / paddleHalfDepth
			));
			const maxAngle = Math.PI / 3; // 60°
			const angle = hitOffset * maxAngle;
			const xDir = isLeft ? 1 : -1;

			ballVel.linear.x = Math.cos(angle) * speed * xDir;
			ballVel.linear.y = 0;
			ballVel.linear.z = Math.sin(angle) * speed;

			// Push ball clear of the paddle face
			ballTransform.position.x = isLeft
				? -ARENA_WIDTH / 2 + 1 + 0.25 + 0.4
				: +ARENA_WIDTH / 2 - 1 - 0.25 - 0.4;
		} else {
			// Wall: plain reflection
			const reflected = CollisionDetection.reflect(ballVel.linear, event.normal);
			ballVel.linear.copyFrom(reflected);
		}

		// 5% speed boost per hit
		ballVel.linear.normalize().scaleInPlace(speed * 1.05);
	});

	// ── Top sıfırlama ─────────────────────────────────────────────
	function resetBall(): void {
		const t = ballEntity.getComponent<TransformComponent>('Transform');
		const v = ballEntity.getComponent<VelocityComponent>('Velocity');
		if (t && v) {
			t.position.set(0, 0.5, 0);
			v.linear.set(
				BALL_SPEED * (Math.random() > 0.5 ? 1 : -1),
				0,
				BALL_SPEED * (Math.random() - 0.5)
			);
		}
	}

	// ── Güncelleme döngüsü ────────────────────────────────────────
	engine.registerUpdateCallback((deltaTime: number) => {
		if (!gameManager.isGameActive()) {
			const rs = world.getSystem('RenderSystem') as RenderSystem;
			rs?.update(world.getEntities(), deltaTime);
			return;
		}

		// Sub-step: prevent tunneling at high ball speeds
		const ballVelComp = ballEntity.getComponent<VelocityComponent>('Velocity');
		const ballSpeed = ballVelComp ? ballVelComp.linear.length() : 0;
		const steps = Math.max(1, Math.ceil((ballSpeed * deltaTime) / 0.2));
		const dt = deltaTime / steps;

		for (let i = 0; i < steps; i++) {
			world.update(dt);

			for (const entity of [paddle1Entity, paddle2Entity]) {
				const t = entity.getComponent<TransformComponent>('Transform');
				if (t) {
					const half = ARENA_HEIGHT / 2 - 0.25 - 1.5;
					if (t.position.z < -half) t.position.z = -half;
					if (t.position.z > +half) t.position.z = +half;
				}
			}

			const bt = ballEntity.getComponent<TransformComponent>('Transform');
			if (bt) {
				if (bt.position.x < -ARENA_WIDTH / 2) {
					gameManager.addScore('player2');
					resetBall();
					break;
				} else if (bt.position.x > +ARENA_WIDTH / 2) {
					gameManager.addScore('player1');
					resetBall();
					break;
				}
			}
		}
	});

	// ── Motor başlat ──────────────────────────────────────────────
	engine.setScene(scene);
	engine.start();

	// ── Mobil dokunmatik kontroller ───────────────────────────────
	if (mobile) {
		const p1UpKey = (settings?.player1Up as string) ?? 'w';
		const p1DownKey = (settings?.player1Down as string) ?? 's';
		const p2UpKey = (settings?.player2Up as string) ?? 'ArrowUp';
		const p2DownKey = (settings?.player2Down as string) ?? 'ArrowDown';

		// alpha = 0 → ekranda sol = +Z, sağ = -Z
		// Positive key (+Z) → ekranda sol, Negative key (-Z) → ekranda sağ
		touchControlsInstance = new TouchControls([
			{
				position: 'top',
				config: {
					leftKey: p2UpKey,
					leftCode: toEventCode(p2UpKey),
					rightKey: p2DownKey,
					rightCode: toEventCode(p2DownKey),
				},
			},
			{
				position: 'bottom',
				config: {
					leftKey: p1UpKey,
					leftCode: toEventCode(p1UpKey),
					rightKey: p1DownKey,
					rightCode: toEventCode(p1DownKey),
				},
			},
		]);
		const gameContainer = canvas.parentElement;
		if (gameContainer) touchControlsInstance.mount(gameContainer);
	}

	// Oyunu başlat
	gameManager.startGame();
	resetBall();

	isInitialized = true;
	console.log(`[PongBridge] ▶ Oyun başladı: ${player1Name} vs ${player2Name}`);
}

// ─── Online Multiplayer modu ───────────────────────────────────────────────────

let onlineWsCleanup: (() => void) | null = null;

function initOnlineGame(playerName: string, token: string, inviteRoomId?: string): void {
	if (isInitialized) {
		if (onlineWsCleanup) {
			onlineWsCleanup();
			onlineWsCleanup = null;
		}
		touchControlsInstance?.dispose();
		touchControlsInstance = null;
		engineInstance?.dispose();
		engineInstance = null;
		isInitialized = false;
	}

	const gm = GameManager.getInstance();
	gm.clearCallbacks();
	gm.reset();

	const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
	if (!canvas) {
		console.error('[PongBridge] #gameCanvas bulunamadı!');
		return;
	}

	const engine = new GameEngine({ canvasId: 'gameCanvas', antialias: true, targetFPS: 60 });
	engineInstance = engine;

	const sceneManager = new SceneManager(engine);
	sceneManager.setupDefaultLighting();

	const onlineMobile = isMobile();
	
	if (onlineMobile) {
		sceneManager.setupMobileTopDownCamera(Vector3.Zero(), 0);
	} else {
		sceneManager.setupDefaultCamera();
	}

	const scene = sceneManager.getScene();

	// Online state
	let myPlayerNumber: 1 | 2 | null = null;
	let opponentName = 'Opponent';
	let lastState: { ballX: number; ballZ: number; p1z: number; p2z: number } | null = null;

	// ── Zemin ──────────────────────────────────────────────────────
	const ground = MeshBuilder.CreateGround(
		'ground',
		{ width: ARENA_WIDTH, height: ARENA_HEIGHT },
		scene
	);
	const groundMat = new StandardMaterial('groundMat', scene);
	groundMat.diffuseColor = new Color3(0.05, 0.02, 0.1);
	ground.material = groundMat;

	// ── Duvarlar ───────────────────────────────────────────────────
	const wallMat = new StandardMaterial('wallMat', scene);
	wallMat.diffuseColor = new Color3(0.4, 0.2, 0.6);
	wallMat.emissiveColor = new Color3(0.1, 0.05, 0.2);
	const makeW = (name: string, z: number) => {
		const m = MeshBuilder.CreateBox(name, { width: ARENA_WIDTH, height: 1, depth: 0.5 }, scene);
		m.position = new Vector3(0, 0.5, z);
		m.material = wallMat;
	};
	makeW('TopWall', -ARENA_HEIGHT / 2);
	makeW('BottomWall', +ARENA_HEIGHT / 2);

	// ── Paddle 1 (mavi) ─────────────────────────────────────────────
	const p1Mesh = MeshBuilder.CreateBox('ol_paddle1', { width: 0.5, height: 1, depth: 3 }, scene);
	const p1Mat = new StandardMaterial('ol_paddle1Mat', scene);
	p1Mat.diffuseColor = new Color3(0.2, 0.6, 1);
	p1Mat.emissiveColor = new Color3(0.05, 0.2, 0.5);
	p1Mesh.material = p1Mat;
	p1Mesh.position = new Vector3(-ARENA_WIDTH / 2 + 1, 0.5, 0);

	// ── Paddle 2 (kırmızı) ──────────────────────────────────────────
	const p2Mesh = MeshBuilder.CreateBox('ol_paddle2', { width: 0.5, height: 1, depth: 3 }, scene);
	const p2Mat = new StandardMaterial('ol_paddle2Mat', scene);
	p2Mat.diffuseColor = new Color3(1, 0.3, 0.3);
	p2Mat.emissiveColor = new Color3(0.5, 0.05, 0.05);
	p2Mesh.material = p2Mat;
	p2Mesh.position = new Vector3(+ARENA_WIDTH / 2 - 1, 0.5, 0);

	// ── Top ─────────────────────────────────────────────────────────
	const ballMesh = MeshBuilder.CreateSphere('ol_ball', { diameter: 0.8 }, scene);
	const ballMat = new StandardMaterial('ol_ballMat', scene);
	ballMat.diffuseColor = new Color3(1, 0.9, 0.2);
	ballMat.emissiveColor = new Color3(0.8, 0.7, 0.05);
	ballMesh.material = ballMat;
	ballMesh.position = new Vector3(0, 0.5, 0);

	// ── Klavye input (W/S veya ↑/↓) ─────────────────────────────────
	const pressedKeys = new Set<string>();
	const getVerticalInput = (): number => {
		const up = pressedKeys.has('w') || pressedKeys.has('W') || pressedKeys.has('ArrowUp');
		const down = pressedKeys.has('s') || pressedKeys.has('S') || pressedKeys.has('ArrowDown');
		if (up && !down) return 1;
		if (down && !up) return -1;
		return 0;
	};
	const onKD = (e: KeyboardEvent) => {
		pressedKeys.add(e.key);
	};
	const onKU = (e: KeyboardEvent) => {
		pressedKeys.delete(e.key);
	};
	window.addEventListener('keydown', onKD);
	window.addEventListener('keyup', onKU);

	// ── Render döngüsü: sunucudan gelen konumları uygula ────────────
	engine.registerUpdateCallback((_dt: number) => {
		if (!lastState) return;
		ballMesh.position.set(lastState.ballX, 0.5, lastState.ballZ);
		p1Mesh.position.z = lastState.p1z;
		p2Mesh.position.z = lastState.p2z;
	});

	// ── WebSocket ────────────────────────────────────────────────────
	const ws = new WebSocket(`wss://${window.location.host}/ws?token=${token}`);
	let inputTick: ReturnType<typeof setInterval> | null = null;

	const onPlayerReady = () => {
		if (ws.readyState === WebSocket.OPEN) {
			ws.send(JSON.stringify({ type: 'player_ready' }));
		}
	};
	window.addEventListener('pong:online:playerReady', onPlayerReady);

	ws.onopen = () => {
		if (inviteRoomId) {
			ws.send(JSON.stringify({ type: 'join_room', roomId: inviteRoomId }));
		} else {
			ws.send(JSON.stringify({ type: 'find_match' }));
			window.dispatchEvent(new CustomEvent('pong:online:waiting'));
		}

		// 60fps input gönder
		inputTick = setInterval(() => {
			if (ws.readyState === WebSocket.OPEN && myPlayerNumber !== null) {
				ws.send(JSON.stringify({ type: 'input', vertical: getVerticalInput() }));
			}
		}, 1000 / 60);
	};

	ws.onmessage = (ev: MessageEvent) => {
		try {
			const msg = JSON.parse(ev.data as string);
			switch (msg.type) {
				case 'welcome':
					break;

				case 'match_found':
					myPlayerNumber = msg.playerNumber as 1 | 2;
					opponentName = msg.opponentName ?? 'Opponent';

					// Kamerayı oyuncunun paddle'ı alta gelecek şekilde döndür
					{
						const cam = sceneManager.getCamera();
						if (cam) {
							// P1 → alpha=PI (P1 altta), P2 → alpha=0 (P2 altta)
							const alpha = myPlayerNumber === 1 ? Math.PI : 0;
							cam.alpha = alpha;
							cam.lowerAlphaLimit = alpha;
							cam.upperAlphaLimit = alpha;
						}
					}

					// Mobilde dokunmatik butonlar
					if (onlineMobile) {
						touchControlsInstance?.dispose();
						if (myPlayerNumber === 1) {
							touchControlsInstance = new TouchControls([{
								position: 'bottom',
								config: { leftKey: 'w', leftCode: 'KeyW', rightKey: 's', rightCode: 'KeyS' },
							}]);
						} else {
							touchControlsInstance = new TouchControls([{
								position: 'bottom',
								config: { leftKey: 's', leftCode: 'KeyS', rightKey: 'w', rightCode: 'KeyW' },
							}]);
						}
						const gameContainer = canvas?.parentElement;
						if (gameContainer) touchControlsInstance.mount(gameContainer);
					}

					window.dispatchEvent(
						new CustomEvent('pong:online:matchFound', {
							detail: {
								playerNumber: myPlayerNumber,
								opponentName,
								opponentId: msg.opponentId ?? null,
							},
						})
					);
					break;

				case 'both_ready':
					window.dispatchEvent(new CustomEvent('pong:online:bothReady'));
					break;

				case 'game_state':
					lastState = {
						ballX: msg.ball.position.x,
						ballZ: msg.ball.position.z,
						p1z: msg.paddle1.z,
						p2z: msg.paddle2.z,
					};
					emitScore(1, msg.score.player1);
					emitScore(2, msg.score.player2);
					break;

				case 'goal_scored':
					break; // skor game_state ile güncelleniyor

				case 'game_over': {
					const p1Name = myPlayerNumber === 1 ? playerName : opponentName;
					const p2Name = myPlayerNumber === 2 ? playerName : opponentName;
					emitGameOver(msg.winner === 1 ? p1Name : p2Name);
					// Stop input immediately but keep WS open briefly so
					// tournament_bracket_update / tournament_finished can arrive.
					// The WS will be properly closed by pong:stop when
					// the user navigates away from the game screen.
					if (inputTick) {
						clearInterval(inputTick);
						inputTick = null;
					}
					window.removeEventListener('keydown', onKD);
					window.removeEventListener('keyup', onKU);
					window.removeEventListener('pong:online:playerReady', onPlayerReady);
					break;
				}
				case 'opponent_disconnected':
					window.dispatchEvent(new CustomEvent('pong:online:opponentLeft'));
					doCleanup();
					break;

				case 'error':
					console.error('[OnlineGame]', msg.message);
					window.dispatchEvent(
						new CustomEvent('pong:online:error', { detail: { message: msg.message } })
					);
					doCleanup();
					break;

				// ── Tournament events arrive on this socket while in-game ──────
				// Forward them as window events so main.ts global handlers can update state.
				case 'tournament_bracket_update':
				case 'tournament_finished':
				case 'tournament_match_ready':
				case 'tournament_cancelled':
					window.dispatchEvent(new CustomEvent(`pong:ws:${msg.type}`, { detail: msg }));
					break;
			}
		} catch (e) {
			console.error('[OnlineGame] parse error:', e);
		}
	};

	ws.onclose = () => {
		doCleanup();
	};
	ws.onerror = () => {
		window.dispatchEvent(
			new CustomEvent('pong:online:error', { detail: { message: 'Connection failed' } })
		);
		doCleanup();
	};

	function doCleanup() {
		if (inputTick) {
			clearInterval(inputTick);
			inputTick = null;
		}
		window.removeEventListener('keydown', onKD);
		window.removeEventListener('keyup', onKU);
		window.removeEventListener('pong:online:playerReady', onPlayerReady);
		if (ws.readyState !== WebSocket.CLOSED && ws.readyState !== WebSocket.CLOSING) ws.close();
	}

	onlineWsCleanup = doCleanup;

	engine.setScene(scene);
	engine.start();
	isInitialized = true;
	console.log(`[PongBridge] 🌐 Online oyun: ${playerName}`);
}

// ─── UI event dinleyicileri ────────────────────────────────────────────────────

window.addEventListener('pong:start', (e: Event) => {
	const detail = (
		e as CustomEvent<{
			mode?: string;
			player1?: string;
			player2?: string;
			playerName?: string;
			token?: string;
			settings?: Record<string, unknown>;
		}>
	).detail;

	if (detail.mode === 'online') {
		initOnlineGame(detail.playerName ?? 'Player', detail.token ?? '', (detail as any).inviteRoomId);
	} else {
		initGame(detail.player1 ?? 'Player 1', detail.player2 ?? 'Player 2', detail.settings);
	}
});

window.addEventListener('pong:pause', () => {
	if (isInitialized) {
		GameManager.getInstance().pauseGame();
	}
});

window.addEventListener('pong:resume', () => {
	if (isInitialized) {
		GameManager.getInstance().resumeGame();
	}
});

window.addEventListener('pong:stop', () => {
	if (onlineWsCleanup) {
		onlineWsCleanup();
		onlineWsCleanup = null;
	}
	touchControlsInstance?.dispose();
	touchControlsInstance = null;
	if (isInitialized) {
		engineInstance?.dispose();
		engineInstance = null;
		isInitialized = false;
		const gm = GameManager.getInstance();
		gm.clearCallbacks();
		gm.reset();
	}
});

console.log('[PongBridge] Hazır — pong:start eventi bekleniyor.');
