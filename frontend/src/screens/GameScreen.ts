import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { Scoreboard } from '../components/Scoreboard.js';
import { Modal } from '../components/Modal.js';
import { Button } from '../components/Button.js';
import { getToken } from '../utils/api.js';
import { ChatService } from '../utils/ChatService.js';

export class GameScreen {
  private router: Router;
  private element: HTMLDivElement;
  private canvas: HTMLCanvasElement | null = null;
  private scoreboard: Scoreboard | null = null;
  private isPaused = false;
  private pauseOverlay: HTMLDivElement | null = null;
  private matchmakingOverlay: HTMLDivElement | null = null;
  private victoryOverlay: HTMLDivElement | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private pongScoreHandler: ((e: Event) => void) | null = null;
  private pongGameOverHandler: ((e: Event) => void) | null = null;
  private onlineWaitingHandler: ((e: Event) => void) | null = null;
  private onlineMatchFoundHandler: ((e: Event) => void) | null = null;
  private onlineOpponentLeftHandler: ((e: Event) => void) | null = null;
  private onlineErrorHandler: ((e: Event) => void) | null = null;
  private onlineBothReadyHandler: ((e: Event) => void) | null = null;
  private unsubPause: (() => void) | null = null;
  private startOverlay: HTMLDivElement | null = null;
  private spaceStartHandler: ((e: KeyboardEvent) => void) | null = null;
  private onlineMatchInfoHandler: ((e: Event) => void) | null = null;
  private onlineOpponentId: number | null = null;
  private onlineRematchRequestedHandler: ((e: Event) => void) | null = null;
  private onlineInviteRestartHandler: ((e: Event) => void) | null = null;
  private gameHasEnded = false;
  private wasInviteGame = false;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
  }

  mount(container: HTMLElement): void {
    this.onlineOpponentId = null;
    this.gameHasEnded = false;
    this.wasInviteGame = !!state.get('inviteRoomId');

    this.element.innerHTML = '';
    this.element.className = [
      'relative', 'w-full', 'h-full',
      'flex', 'flex-col',
      'bg-[#0d0717]',
    ].join(' ');

    this.scoreboard = new Scoreboard();
    const score = state.get('score');
    const mode = state.get('gameMode');
    const match = state.getCurrentMatch();

    if (mode === 'tournament' && match) {
      this.scoreboard.setLabel(this.buildRoundLabel());
      state.resetScore(match.player1 ?? 'P1', match.player2 ?? 'P2');
    } else {
      state.resetScore();
    }

    this.element.appendChild(this.scoreboard.render());

    const gameArea = document.createElement('div');
    gameArea.id = 'game-container';
    gameArea.className = [
      'relative',
      'flex-1',
      'flex', 'items-center', 'justify-center',
      'overflow-hidden',
      'bg-black',
      'crt-screen',
    ].join(' ');

    this.canvas = document.createElement('canvas');
    this.canvas.id = 'gameCanvas';
    this.canvas.className = 'w-full h-full block';
    this.canvas.setAttribute('aria-label', 'Pong game canvas');
    gameArea.appendChild(this.canvas);

    this.pauseOverlay = this.buildPauseOverlay();
    gameArea.appendChild(this.pauseOverlay);

    if (mode === 'online') {
      const isInvite = !!state.get('inviteRoomId');
      this.matchmakingOverlay = this.buildMatchmakingOverlay(isInvite);
      if (isInvite) this.matchmakingOverlay.classList.remove('hidden');
      gameArea.appendChild(this.matchmakingOverlay);
    }

    this.element.appendChild(gameArea);

    this.element.appendChild(this.buildControlsBar());

    container.appendChild(this.element);

    this.attachListeners();

    if (mode === 'local') {
      this.showStartOverlay();
    } else {
      this.dispatchGameStart();
    }
  }

  unmount(): void {
    this.hideStartOverlay();
    // Notify opponent we left (if game ended and they're still on victory screen)
    // Skip for online tournaments — the server handles match results already
    const isOnlineTournament = !!state.get('onlineTournament');
    if (this.gameHasEnded && this.onlineOpponentId !== null && !isOnlineTournament) {
      ChatService.sendPongLeave(this.onlineOpponentId);
    }
    this.detachListeners();
    this.scoreboard?.destroy();
    // Dispose engine + close game WS before removing canvas
    window.dispatchEvent(new CustomEvent('pong:stop'));
    this.canvas = null;
    this.element.remove();
    if (state.get('gameMode') === 'online') {
      ChatService.connect();
    }
  }

  private showStartOverlay(): void {
    this.startOverlay?.remove();
    this.startOverlay = this.buildStartOverlay();
    const container = this.element.querySelector('#game-container');
    if (container) container.appendChild(this.startOverlay);

    this.spaceStartHandler = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.hideStartOverlay();
        this.dispatchGameStart();
      }
    };
    window.addEventListener('keydown', this.spaceStartHandler);
  }

  private hideStartOverlay(): void {
    if (this.spaceStartHandler) {
      window.removeEventListener('keydown', this.spaceStartHandler);
      this.spaceStartHandler = null;
    }
    this.startOverlay?.remove();
    this.startOverlay = null;
  }

  private buildStartOverlay(): HTMLDivElement {
    const overlay = document.createElement('div');
    overlay.className = [
      'absolute', 'inset-0',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'bg-black/90',
      'z-30',
    ].join(' ');

    const title = document.createElement('div');
    title.className = 'font-pixel text-2xl text-purple-300 tracking-widest mb-4 neon-glow-text animate-pulse';
    title.textContent = 'READY?';
    overlay.appendChild(title);

    const hint = document.createElement('div');
    hint.className = 'font-pixel text-sm text-purple-500 tracking-widest';
    hint.textContent = 'PRESS SPACE TO START';
    overlay.appendChild(hint);

    return overlay;
  }

  private dispatchGameStart(): void {
    const mode  = state.get('gameMode');
    const score = state.get('score');

    if (mode === 'online') {
      ChatService.disconnect();

      const playerName  = state.get('authUser')?.username ?? 'Player';
      const token       = getToken() ?? '';
      const inviteRoomId = state.get('inviteRoomId') ?? undefined;
      state.set('inviteRoomId', null);
      window.dispatchEvent(new CustomEvent('pong:start', {
        detail: { mode: 'online', playerName, token, inviteRoomId }
      }));
    } else {
      window.dispatchEvent(new CustomEvent('pong:start', {
        detail: {
          mode,
          player1: score.player1Name,
          player2: score.player2Name,
          settings: state.get('settings'),
        }
      }));
    }
  }

  private attachListeners(): void {
    this.keyHandler = this.handleKey.bind(this);
    window.addEventListener('keydown', this.keyHandler);

    this.pongScoreHandler = (e: Event) => {
      const { player, score } = (e as CustomEvent<{ player: 1 | 2; score: number }>).detail;
      state.merge('score', player === 1 ? { player1: score } : { player2: score });
    };
    window.addEventListener('pong:score', this.pongScoreHandler);

    this.pongGameOverHandler = (e: Event) => {
      const { winner } = (e as CustomEvent<{ winner: string }>).detail;
      this.gameHasEnded = true;
      this.matchmakingOverlay?.remove();
      // Reconnect chat WS so pong_leave signals can be exchanged on the victory screen
      ChatService.connect();
      this.showVictoryScreen(winner);
    };
    window.addEventListener('pong:gameOver', this.pongGameOverHandler);

    this.onlineMatchInfoHandler = (e: Event) => {
      const { opponentId } = (e as CustomEvent<{ opponentId: number | null }>).detail;
      if (opponentId) this.onlineOpponentId = opponentId;
    };
    window.addEventListener('pong:online:matchFound', this.onlineMatchInfoHandler);

    this.onlineWaitingHandler = () => {
      if (this.matchmakingOverlay) this.matchmakingOverlay.classList.remove('hidden');
    };
    window.addEventListener('pong:online:waiting', this.onlineWaitingHandler);

    this.onlineMatchFoundHandler = (e: Event) => {
      const { playerNumber, opponentName } = (e as CustomEvent<{ playerNumber: 1|2; opponentName: string }>).detail;
      const myName = state.get('authUser')?.username?.toUpperCase() ?? 'YOU';
      if (playerNumber === 1) {
        state.merge('score', { player1Name: myName, player2Name: opponentName.toUpperCase() });
      } else {
        state.merge('score', { player1Name: opponentName.toUpperCase(), player2Name: myName });
      }
      if (this.matchmakingOverlay) {
        this.matchmakingOverlay.innerHTML = '';
        this.matchmakingOverlay.classList.remove('hidden');

        const vs = document.createElement('div');
        vs.className = 'font-pixel text-lg text-purple-300 tracking-widest mb-2';
        vs.textContent = `VS ${opponentName.toUpperCase()}`;
        this.matchmakingOverlay.appendChild(vs);

        const ready = document.createElement('div');
        ready.className = 'font-pixel text-2xl text-purple-200 tracking-widest mb-4 neon-glow-text animate-pulse';
        ready.textContent = 'READY?';
        this.matchmakingOverlay.appendChild(ready);

        const hint = document.createElement('div');
        hint.className = 'font-pixel text-sm text-purple-500 tracking-widest';
        hint.textContent = 'PRESS SPACE TO START';
        this.matchmakingOverlay.appendChild(hint);

        this.spaceStartHandler = (ev: KeyboardEvent) => {
          if (ev.code === 'Space') {
            ev.preventDefault();
            if (this.spaceStartHandler) {
              window.removeEventListener('keydown', this.spaceStartHandler);
              this.spaceStartHandler = null;
            }
            // Tell the server this player is ready
            window.dispatchEvent(new CustomEvent('pong:online:playerReady'));
            // Update overlay to waiting state
            if (this.matchmakingOverlay) {
              this.matchmakingOverlay.innerHTML = '';
              const spinner = document.createElement('div');
              spinner.className = 'w-12 h-12 border-4 border-purple-700 border-t-purple-300 rounded-full animate-spin mb-6';
              this.matchmakingOverlay.appendChild(spinner);
              const waiting = document.createElement('div');
              waiting.className = 'font-pixel text-lg text-purple-300 tracking-widest';
              waiting.textContent = 'WAITING FOR OPPONENT...';
              this.matchmakingOverlay.appendChild(waiting);
            }
          }
        };
        window.addEventListener('keydown', this.spaceStartHandler);
      }
    };
    window.addEventListener('pong:online:matchFound', this.onlineMatchFoundHandler);

    this.onlineOpponentLeftHandler = () => {
      // If the game already ended normally, ignore late disconnect/leave signals
      if (this.gameHasEnded) return;
      this.onlineOpponentId = null; // already left, no need to notify them
      this.showOnlineDisconnectOverlay('OPPONENT DISCONNECTED');
    };
    window.addEventListener('pong:online:opponentLeft', this.onlineOpponentLeftHandler);

    this.onlineErrorHandler = (e: Event) => {
      const { message } = (e as CustomEvent<{ message: string }>).detail;
      this.showOnlineDisconnectOverlay(message ?? 'CONNECTION ERROR');
    };
    window.addEventListener('pong:online:error', this.onlineErrorHandler);

    this.onlineBothReadyHandler = () => {
      this.matchmakingOverlay?.classList.add('hidden');
    };
    window.addEventListener('pong:online:bothReady', this.onlineBothReadyHandler);

    this.onlineRematchRequestedHandler = () => {
      const btnEl = this.element.querySelector('.rematch-request-btn') as HTMLButtonElement | null;
      if (btnEl && !btnEl.disabled) {
        btnEl.textContent = 'OPPONENT WANTS REMATCH!';
        btnEl.classList.add('animate-pulse');
      }
    };
    window.addEventListener('pong:online:rematchRequested', this.onlineRematchRequestedHandler);

    this.onlineInviteRestartHandler = (e: Event) => {
      const { roomId } = (e as CustomEvent<{ roomId: string }>).detail;
      this.victoryOverlay?.remove();
      this.victoryOverlay = null;
      this.gameHasEnded   = false;
      this.wasInviteGame  = true;
      this.onlineOpponentId = null;
      state.set('inviteRoomId', roomId);
      const container = this.element.querySelector('#game-container');
      if (container) {
        this.matchmakingOverlay?.remove();
        this.matchmakingOverlay = this.buildMatchmakingOverlay(true);
        this.matchmakingOverlay.classList.remove('hidden');
        container.appendChild(this.matchmakingOverlay);
      }
      this.dispatchGameStart();
    };
    window.addEventListener('pong:online:inviteRestart', this.onlineInviteRestartHandler);

    this.unsubPause = state.on('isPaused', (paused) => {
      paused ? this.showPause() : this.hidePause();
    });
  }

  private detachListeners(): void {
    if (this.keyHandler) window.removeEventListener('keydown', this.keyHandler);
    if (this.pongScoreHandler) window.removeEventListener('pong:score', this.pongScoreHandler);
    if (this.pongGameOverHandler) window.removeEventListener('pong:gameOver', this.pongGameOverHandler);
    if (this.onlineWaitingHandler) window.removeEventListener('pong:online:waiting', this.onlineWaitingHandler);
    if (this.onlineMatchFoundHandler) window.removeEventListener('pong:online:matchFound', this.onlineMatchFoundHandler);
    if (this.onlineMatchInfoHandler) window.removeEventListener('pong:online:matchFound', this.onlineMatchInfoHandler);
    if (this.onlineOpponentLeftHandler) window.removeEventListener('pong:online:opponentLeft', this.onlineOpponentLeftHandler);
    if (this.onlineErrorHandler) window.removeEventListener('pong:online:error', this.onlineErrorHandler);
    if (this.onlineBothReadyHandler) window.removeEventListener('pong:online:bothReady', this.onlineBothReadyHandler);
    if (this.onlineRematchRequestedHandler) window.removeEventListener('pong:online:rematchRequested', this.onlineRematchRequestedHandler);
    if (this.onlineInviteRestartHandler) window.removeEventListener('pong:online:inviteRestart', this.onlineInviteRestartHandler);
    this.unsubPause?.();
    if (this.spaceStartHandler) window.removeEventListener('keydown', this.spaceStartHandler);
  }

  private handleKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.togglePause();
    }
    if (e.key.toLowerCase() === 'p') {
      e.preventDefault();
      this.togglePause();
    }
  }

  private togglePause(): void {
    const paused = !state.get('isPaused');
    state.set('isPaused', paused);
    window.dispatchEvent(new CustomEvent(paused ? 'pong:pause' : 'pong:resume'));
  }

  private showPause(): void {
    if (this.pauseOverlay) {
      this.pauseOverlay.classList.remove('hidden');
      this.canvas?.classList.add('blur-sm');
    }
  }

  private hidePause(): void {
    if (this.pauseOverlay) {
      this.pauseOverlay.classList.add('hidden');
      this.canvas?.classList.remove('blur-sm');
    }
  }

  showVictoryScreen(winner: string): void {
    const mode = state.get('gameMode');

    this.victoryOverlay?.remove();
    const tournamentMatch = state.get('tournamentMatch');
    this.victoryOverlay = this.buildVictoryOverlay(winner, mode === 'tournament', !!tournamentMatch);
    const container = this.element.querySelector('#game-container');
    if (container) container.appendChild(this.victoryOverlay);

    if (mode === 'tournament') {
      const finished = state.recordMatchWinner(winner);
      if (finished) {
        setTimeout(() => this.showChampionScreen(winner), 1500);
      }
    }

    // Clear tournament match context — the result has been recorded server-side via GameRoom callback
    if (tournamentMatch) {
      state.set('tournamentMatch', null);
    }
  }

  private showChampionScreen(champion: string): void {
    const modal = new Modal({
      title: '🏆 TOURNAMENT CHAMPION',
      content: this.buildChampionContent(champion),
      closeable: false,
      actions: [
        {
          label: 'NEW TOURNAMENT',
          variant: 'secondary',
          onClick: () => {
            modal.close();
            state.resetTournament();
            this.router.navigate('/tournament');
          },
        },
        {
          label: 'MAIN MENU',
          variant: 'primary',
          onClick: () => {
            modal.close();
            state.resetTournament();
            this.router.navigate('/menu');
          },
        },
      ],
    });
    modal.open();
  }

  private buildRoundLabel(): string {
    const t = state.get('tournament');
    const total = t.matches.length;
    const r = t.currentRound;
    if (total - r === 1) return 'FINAL';
    if (total - r === 2) return 'SEMI-FINAL';
    if (total - r === 3) return 'QUARTER-FINAL';
    return `ROUND ${r + 1}`;
  }

  private buildPauseOverlay(): HTMLDivElement {
    const overlay = document.createElement('div');
    overlay.className = [
      'hidden',
      'absolute', 'inset-0',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'bg-black/70', 'backdrop-blur-sm',
      'z-20',
    ].join(' ');

    const title = document.createElement('div');
    title.className = 'font-pixel text-2xl text-purple-300 tracking-widest mb-8 neon-glow-text';
    title.textContent = 'PAUSED';
    overlay.appendChild(title);

    const resumeBtn = new Button({
      text: 'RESUME',
      shortcut: '[P]',
      onClick: () => this.togglePause(),
      variant: 'primary',
    });
    overlay.appendChild(resumeBtn.render());

    const gap = document.createElement('div');
    gap.className = 'h-3';
    overlay.appendChild(gap);

    const menuBtn = new Button({
      text: 'MAIN MENU',
      shortcut: '[ESC]',
      onClick: () => {
        state.set('isPaused', false);
        window.dispatchEvent(new CustomEvent('pong:stop'));
        this.router.navigate('/menu');
      },
      variant: 'secondary',
    });
    overlay.appendChild(menuBtn.render());

    return overlay;
  }

  private buildVictoryOverlay(winner: string, isTournament: boolean, isTournamentOnline = false): HTMLDivElement {
    const overlay = document.createElement('div');
    overlay.className = [
      'absolute', 'inset-0',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'bg-black/80', 'backdrop-blur-sm',
      'z-20',
      'animate-fadeIn',
    ].join(' ');

    const text = document.createElement('div');
    text.className = [
      'font-pixel', 'text-xl', 'text-yellow-300',
      'tracking-widest', 'mb-2',
      'neon-glow-text',
    ].join(' ');
    text.textContent = 'GAME OVER';
    overlay.appendChild(text);

    const winnerText = document.createElement('div');
    winnerText.className = 'font-pixel text-sm text-purple-200 tracking-widest mb-8';
    winnerText.textContent = `${winner.toUpperCase()} WINS!`;
    overlay.appendChild(winnerText);

    if (isTournamentOnline) {
      // Online tournament: no rematch, just return to bracket
      const backBtn = new Button({
        text: 'BACK TO TOURNAMENT →',
        onClick: () => {
          overlay.remove();
          state.set('isPaused', false);
          this.router.navigate('/tournament/online');
        },
        variant: 'primary',
      });
      overlay.appendChild(backBtn.render());
    } else if (isTournament) {
      const nextBtn = new Button({
        text: 'NEXT MATCH →',
        onClick: () => {
          overlay.remove();
          state.set('isPaused', false);
          const match = state.getCurrentMatch();
          if (match) {
            state.resetScore(match.player1 ?? 'P1', match.player2 ?? 'P2');
            this.router.navigate('/tournament/bracket');
          }
        },
        variant: 'primary',
      });
      overlay.appendChild(nextBtn.render());
    } else {
      if (!this.wasInviteGame) {
        const rematchBtn = new Button({
          text: 'REMATCH',
          onClick: () => {
            overlay.remove();
            state.set('isPaused', false);
            state.resetScore();
            if (state.get('gameMode') === 'local') {
              this.showStartOverlay();
            } else {
              this.matchmakingOverlay = this.buildMatchmakingOverlay();
              const container = this.element.querySelector('#game-container');
              if (container) container.appendChild(this.matchmakingOverlay);
              this.gameHasEnded = false;
              this.onlineOpponentId = null;
              this.dispatchGameStart();
            }
          },
          variant: 'primary',
        });
        overlay.appendChild(rematchBtn.render());

        const gap = document.createElement('div');
        gap.className = 'h-3';
        overlay.appendChild(gap);
      } else if (this.onlineOpponentId !== null) {
        const opponentId = this.onlineOpponentId;
        const rematchBtn = new Button({
          text: 'REMATCH',
          onClick: () => {
            ChatService.sendPongRematchRequest(opponentId);
            const btnEl = overlay.querySelector('.rematch-request-btn') as HTMLButtonElement | null;
            if (btnEl) { btnEl.textContent = 'WAITING FOR OPPONENT...'; btnEl.disabled = true; }
          },
          variant: 'primary',
        });
        const rematchEl = rematchBtn.render();
        rematchEl.classList.add('rematch-request-btn');
        overlay.appendChild(rematchEl);

        const gap = document.createElement('div');
        gap.className = 'h-3';
        overlay.appendChild(gap);
      }

      const menuBtn = new Button({
        text: 'MAIN MENU',
        onClick: () => {
          overlay.remove();
          this.router.navigate('/menu');
        },
        variant: 'secondary',
      });
      overlay.appendChild(menuBtn.render());
    }

    return overlay;
  }

  private buildChampionContent(champion: string): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'text-center';

    const crown = document.createElement('div');
    crown.className = 'text-6xl mb-4';
    crown.textContent = '🏆';
    wrap.appendChild(crown);

    const name = document.createElement('div');
    name.className = 'font-pixel text-lg text-yellow-300 tracking-widest mb-4';
    name.textContent = champion.toUpperCase();
    wrap.appendChild(name);

    const msg = document.createElement('p');
    msg.className = 'font-mono text-sm text-purple-300';
    msg.textContent = 'congratulations, champion!';
    wrap.appendChild(msg);

    const t = state.get('tournament');
    if (t.players.length > 0) {
      const table = document.createElement('table');
      table.className = 'mt-6 w-full font-mono text-xs text-purple-300 border-collapse';
      table.innerHTML = `
        <thead>
          <tr class="border-b border-purple-700">
            <th class="text-left py-1 px-2 text-purple-500">PLAYER</th>
            <th class="py-1 px-2 text-purple-500">W</th>
            <th class="py-1 px-2 text-purple-500">L</th>
          </tr>
        </thead>
        <tbody>
          ${t.players.map(p => `
            <tr class="border-b border-purple-800/40 ${p.alias === champion ? 'text-yellow-300' : ''}">
              <td class="text-left py-1 px-2">${p.alias}</td>
              <td class="text-center py-1 px-2">${p.wins}</td>
              <td class="text-center py-1 px-2">${p.losses}</td>
            </tr>
          `).join('')}
        </tbody>
      `;
      wrap.appendChild(table);
    }

    return wrap;
  }

  private buildControlsBar(): HTMLDivElement {
    const bar = document.createElement('div');
    bar.className = [
      'flex', 'items-center', 'justify-between',
      'px-6', 'py-2',
      'bg-[#0a0515]',
      'border-t-2', 'border-purple-900',
      'text-purple-600', 'font-mono', 'text-xs',
    ].join(' ');

    const mode = state.get('gameMode');
    if (mode === 'online') {
      bar.innerHTML = `
        <span>W/S or ↑/↓ — MOVE</span>
        <span class="text-purple-700">[ESC] DISCONNECT</span>
        <span class="text-green-700">● ONLINE</span>
      `;
    } else {
      const s = state.get('settings');
      bar.innerHTML = `
        <span>${s.player1Up.toUpperCase()}/${s.player1Down.toUpperCase()} — P1 MOVE</span>
        <span class="text-purple-700">[ESC]/[P] PAUSE · [F] FULLSCREEN</span>
        <span>${s.player2Up === 'ArrowUp' ? '↑' : s.player2Up}/${s.player2Down === 'ArrowDown' ? '↓' : s.player2Down} — P2 MOVE</span>
      `;
    }

    return bar;
  }


  private buildMatchmakingOverlay(isInvite = false): HTMLDivElement {
    const overlay = document.createElement('div');
    overlay.className = [
      'hidden',
      'absolute', 'inset-0',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'bg-black/85', 'backdrop-blur-sm',
      'z-30',
    ].join(' ');

    if (!isInvite) {
      const spinner = document.createElement('div');
      spinner.className = 'w-12 h-12 border-4 border-purple-700 border-t-purple-300 rounded-full animate-spin mb-6';
      overlay.appendChild(spinner);
    }

    const title = document.createElement('div');
    title.className = 'font-pixel text-lg text-purple-300 tracking-widest mb-2';
    title.textContent = isInvite ? 'JOINING MATCH...' : 'FINDING OPPONENT...';
    overlay.appendChild(title);

    const status = document.createElement('div');
    status.className = 'font-mono text-xs text-purple-600 tracking-widest mm-status';
    status.textContent = isInvite ? 'connecting to room' : 'connecting to server';
    overlay.appendChild(status);

    if (!isInvite) {
      const cancelBtn = new Button({
        text: 'CANCEL',
        onClick: () => {
          window.dispatchEvent(new CustomEvent('pong:stop'));
          this.router.navigate('/menu');
        },
        variant: 'secondary',
      });
      const btnWrap = document.createElement('div');
      btnWrap.className = 'mt-8';
      btnWrap.appendChild(cancelBtn.render());
      overlay.appendChild(btnWrap);
    }

    return overlay;
  }

  private showOnlineDisconnectOverlay(message: string): void {
    const overlay = document.createElement('div');
    overlay.className = [
      'absolute', 'inset-0',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'bg-black/85', 'backdrop-blur-sm',
      'z-30',
    ].join(' ');

    const icon = document.createElement('div');
    icon.className = 'font-pixel text-4xl text-red-400 mb-4';
    icon.textContent = '✗';
    overlay.appendChild(icon);

    const msg = document.createElement('div');
    msg.className = 'font-pixel text-sm text-red-300 tracking-widest mb-8';
    msg.textContent = message;
    overlay.appendChild(msg);

    // If in an online tournament, offer returning to the bracket
    const isOnlineTournament = !!state.get('onlineTournament');
    if (isOnlineTournament) {
      const tourBtn = new Button({
        text: 'BACK TO TOURNAMENT',
        onClick: () => {
          overlay.remove();
          state.set('isPaused', false);
          this.router.navigate('/tournament/online');
        },
        variant: 'primary',
      });
      overlay.appendChild(tourBtn.render());
    }

    const menuBtn = new Button({
      text: isOnlineTournament ? 'MAIN MENU' : 'MAIN MENU',
      onClick: () => {
        overlay.remove();
        window.dispatchEvent(new CustomEvent('pong:stop'));
        this.router.navigate('/menu');
      },
      variant: isOnlineTournament ? 'secondary' : 'primary',
    });
    overlay.appendChild(menuBtn.render());

    const container = this.element.querySelector('#game-container');
    if (container) container.appendChild(overlay);
  }
}
