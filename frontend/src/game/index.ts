// Core Engine
export { GameLoop } from './engine/core/GameLoop.js';
export { GameEngine } from './engine/core/GameEngine.js';

// Input System
export { InputManager } from './engine/input/InputManager.js';

// Render System
export { SceneManager } from './engine/render/SceneManager.js';

// Physics
export { AABB } from './engine/physics/Bounds.js';
export { CollisionDetection } from './engine/physics/CollisionDetection.js';

// Game Management
export { GameState } from './engine/game/GameState.js';
export { GameManager } from './engine/game/GameManager.js';
export { GameStateManager } from './engine/game/GameStateManager.js';

export type { GameStateChangeEvent } from './engine/game/GameState.js';
export type { PlayerScore, GameConfig as GameManagerConfig } from './engine/game/GameManager.js';

// UI System
export { UIManager } from './engine/ui/UIManager.js';
export { HUDController } from './engine/ui/HUDController.js';
export { MenuController } from './engine/ui/MenuController.js';
export { TouchControls, isMobile } from './engine/ui/TouchControls.js';
export type { TouchRowConfig } from './engine/ui/TouchControls.js';

// Network System (YENİ)
export { NetworkManager } from './engine/network/NetworkManager.js';
export { WebSocketClient } from './engine/network/WebSocketClient.js';

export { ClientMessageType, ServerMessageType } from './engine/network/MessageTypes.js';
export type {
	ClientMessage,
	ServerMessage,
	WelcomeMessage,
	GameOverMessage,
	GameStateMessage,
	MatchFoundMessage,
	GoalScoredMessage,
} from './engine/network/MessageTypes.js';

// ECS Core
export { World } from './engine/ecs/core/World.js';
export { Entity } from './engine/ecs/core/Entity.js';
export { System } from './engine/ecs/core/System.js';

export type { Component, ComponentConstructor } from './engine/ecs/core/Component.js';

// ECS Components
export { MeshComponent } from './engine/ecs/components/MeshComponent.js';
export { InputComponent } from './engine/ecs/components/InputComponent.js';
export { VelocityComponent } from './engine/ecs/components/VelocityComponent.js';
export { TransformComponent } from './engine/ecs/components/TransformComponent.js';

export { CollisionComponent, CollisionLayer } from './engine/ecs/components/CollisionComponent.js';

export type { InputMapping } from './engine/ecs/components/InputComponent.js';

// ECS Systems
export { InputSystem } from './engine/ecs/systems/InputSystem.js';
export { RenderSystem } from './engine/ecs/systems/RenderSystem.js';
export { MovementSystem } from './engine/ecs/systems/MovementSystem.js';
export { CollisionSystem } from './engine/ecs/systems/CollisionSystem.js';

export type { CollisionEvent } from './engine/ecs/systems/CollisionSystem.js';

// Types
export type { GameConfig } from './types/index.js';
