export enum ClientMessageType
{
	CONNECT			= 'CONNECT',
	DISCONNECT		= 'DISCONNECT',

	FIND_MATCH		= 'find_match',

	INPUT			= 'input',

	PING			= 'ping'
}

export enum ServerMessageType
{
	PONG			= 'pong',
	ERROR			= 'error',

	WELCOME			= 'welcome',

	GAME_OVER		= 'game_over',
	GAME_STATE		= 'game_state',

	MATCH_FOUND		= 'match_found',
	GOAL_SCORED		= 'goal_scored',

	OPPONENT_DISCND	= 'opponent_disconnected'
}

// Client Messages
export interface ConnectMessage
{
	type			: ClientMessageType.CONNECT;

	token?			: string;
	playerName?		: string;
}

export interface FindMatchMessage
{
	type			: ClientMessageType.FIND_MATCH;
}

export interface InputMessage
{
	type			: ClientMessageType.INPUT;

	input:
	{
		vertical	: number;
	}

	timestamp		: number;
}

export interface PingMessage
{
	type			: ClientMessageType.PING;

	timestamp		: number;
}

// Server Messages
export interface WelcomeMessage
{
	type			: ServerMessageType.WELCOME;

	playerId		: string;

	serverTime		: number;
}

export interface MatchFoundMessage
{
	type			: ServerMessageType.MATCH_FOUND;

	roomId			: string;

	playerNumber	: 1 | 2;
	opponentName?	: string;
}

export interface GameStateMessage
{
	type		: ServerMessageType.GAME_STATE;

	timestamp	: number;

	ball:
	{
		position: { x: number; y: number; z: number; }; //
	};

	paddle1:
	{
		z: number; //
	};
	paddle2:
	{
		z: number; //
	};

	score:
	{
		player1: number;
		player2: number;
	};
}

export interface GoalScoredMessage
{
	type		: ServerMessageType.GOAL_SCORED;

	scorer		: 1 | 2;

	score		:
	{
		player1	: number;
		player2	: number;
	};
}

export interface OpponentDiscndMsg
{
	type		: ServerMessageType.OPPONENT_DISCND;
}

export interface GameOverMessage
{
	type		: ServerMessageType.GAME_OVER;

	winner		: 1 | 2;

	finalScore	:
	{
		player1: number;
		player2: number;
	};
}

export interface ErrorMessage
{
	type		: ServerMessageType.ERROR;

	message		: string;
}

export interface PongMessage
{
	type		: ServerMessageType.PONG;

	timestamp	: number;
}

export type ClientMessage =
	| FindMatchMessage 
	| ConnectMessage 
	| InputMessage 
	| PingMessage;

export type ServerMessage = 
	| MatchFoundMessage 
	| GoalScoredMessage 
	| OpponentDiscndMsg 
	| GameStateMessage 
	| GameOverMessage 
	| WelcomeMessage 
	| ErrorMessage 
	| PongMessage;
