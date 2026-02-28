export class Player {
	constructor(id, socket, name) {
		this.id       = id;
		this.socket   = socket;
		this.name     = name || `Player_${id}`;
		this.input    = 0;
		this.roomID   = null;
		this.playerN  = null;
		this.lastPing = Date.now();
		this.paddlePos = 0;
	}

	send(data) {
		if (this.socket.readyState === 1) {
			this.socket.send(JSON.stringify(data));
		}
	}

	isConnected() {
		return this.socket.readyState === 1;
	}

	updateInput(vertical) {
		this.input = Math.max(-1, Math.min(1, vertical));
	}

	reset() {
		this.input    = 0;
		this.paddlePos = 0;
	}
}
