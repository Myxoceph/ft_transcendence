import { GameStateManager	} from '../game/GameStateManager.js';
import { GameManager		} from '../game/GameManager.js';
import { GameState			} from '../game/GameState.js';
import
{
	ClientMessageType,
	ServerMessageType,
	type WelcomeMessage,
	type GameOverMessage,
	type GameStateMessage,
	type MatchFoundMessage,
	type GoalScoredMessage,
} from './MessageTypes.js';

import { WebSocketClient	} from './WebSocketClient.js';

const PONG_SERVER_URL = `wss://${typeof window !== 'undefined' ? window.location.hostname : 'localhost'}:4000/ws`;

export class NetworkManager
{
	private static instance	: NetworkManager;
	
	private client			: WebSocketClient;

	private playerNumber	: 1 | 2  | null = null;

	private gameManager		: GameManager;
	private stateManager	: GameStateManager;

	private isMultiplayer	: boolean = false;

	private onConnectedCallbacks	: Array<() => void> = [];

	private onGameStateCallbacks	: Array<(state	: GameStateMessage	) => void> = [];
	private onMatchFoundCallbacks	: Array<(data	: MatchFoundMessage	) => void> = [];

	private onDisconnectedCallbacks	: Array<() => void> = [];

	private constructor()
	{
		this.client			= new WebSocketClient(PONG_SERVER_URL);

		this.gameManager	= GameManager		.getInstance();
		this.stateManager	= GameStateManager	.getInstance();

		this.setupMessageHandlers();
	}

	public static getInstance(): NetworkManager
	{
		if (!NetworkManager.instance)
		{
			 NetworkManager.instance = new NetworkManager();
		}

		return NetworkManager.instance;
	}

	private setupMessageHandlers(): void
	{
		this.client.on(ServerMessageType.WELCOME, (_message: WelcomeMessage) =>
		{
			this.triggerConnectedCallbacks();
		});

		this.client.on(ServerMessageType.MATCH_FOUND, (message: MatchFoundMessage) =>
		{
			this.playerNumber = message.playerNumber;

			this.isMultiplayer = true;

			this.stateManager.setState		(GameState.Playing);
			
			this.triggerMatchFoundCallbacks	(message);
		});

		this.client.on(ServerMessageType.GAME_STATE, (message: GameStateMessage) =>
		{
			this.triggerGameStateCallbacks(message);
		});

		this.client.on(ServerMessageType.GOAL_SCORED, (message: GoalScoredMessage) =>
		{
			this.gameManager.setScores(message.score);
		});

		this.client.on(ServerMessageType.GAME_OVER, (message: GameOverMessage) =>
		{
			this.gameManager.setScores	(message.finalScore);
			this.gameManager.endGame	(message.winner === 1 ? 'player1' : 'player2');

			this.isMultiplayer = false;
		});

		this.client.on(ServerMessageType.OPPONENT_DISCND, () =>
		{
			alert		('Opponent disconnected. Returning to menu...');

			this.stateManager.setState(GameState.Menu);

			this.isMultiplayer = false;
		});

		this.client.on(ServerMessageType.ERROR, (message: any) =>
		{
			console.error('❌ Server error:', message.message);
		});
	}

	public async connect(_playerName?: string, token?: string): Promise<void>
	{
		if (token)
			this.client.setToken(token);

		await this.client.connect();
	}

	public findMatch(): void
	{
		if (!this.client.isConnected())
		{
			console.error('❌ Not connected to server');
			return ;
		}

		this.client.send
		({
			type: ClientMessageType.FIND_MATCH
		});
	}

	public sendInput(vertical: number): void
	{
		if (!this.isMultiplayer || !this.client.isConnected())
			return ;

		this.client.send
		({
			type		: ClientMessageType.INPUT,
			vertical
		} as any);
	}

	public disconnect(): void
	{
		this.client.disconnect();

		this.playerNumber	= null;

		this.isMultiplayer	= false;

		this.triggerDisconnectedCallbacks();
	}

	public getPlayerNumber(): 1 | 2 | null
	{
		return this.playerNumber;
	}	

	public isInMultiplayer(): boolean
	{
		return this.isMultiplayer;
	}

	public onConnected		(callback: () => void): void
	{
		this.onConnectedCallbacks.		push(callback);
	}

	public onGameState		(callback: (state: GameStateMessage) => void): void
	{
		this.onGameStateCallbacks.		push(callback);
	}

	public onMatchFound		(callback: (data: MatchFoundMessage) => void): void
	{
		this.onMatchFoundCallbacks.		push(callback);
	}

	public onDisconnected	(callback: () => void): void
	{
		this.onDisconnectedCallbacks.	push(callback);
	}

	private triggerConnectedCallbacks		(): void
	{
		this.onConnectedCallbacks.		forEach(cb => cb());
	}

	private triggerGameStateCallbacks		(other: GameStateMessage): void
	{
		this.onGameStateCallbacks.		forEach(cb => cb(other));
	}

	private triggerMatchFoundCallbacks		(other: MatchFoundMessage): void
	{
		this.onMatchFoundCallbacks.		forEach(cb => cb(other));
	}

	private triggerDisconnectedCallbacks	(): void
	{
		this.onDisconnectedCallbacks.	forEach(cb => cb());
	}

	public async getLatency(): Promise<number>
	{
		return this.client.measureLatency();
	}
}
