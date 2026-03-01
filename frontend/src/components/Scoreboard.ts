import { state, GameScore } from '../core/StateManager.js';

export class Scoreboard {
  private element: HTMLDivElement;
  private p1ScoreEl!: HTMLSpanElement;
  private p2ScoreEl!: HTMLSpanElement;
  private p1NameEl!: HTMLSpanElement;
  private p2NameEl!: HTMLSpanElement;
  private roundEl?: HTMLSpanElement;

  private unsubscribe: (() => void) | null = null;

  constructor() {
    this.element = this.build();
    this.bindState();
  }

  private build(): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.className = [
      'flex', 'items-center', 'justify-between',
      'px-6', 'py-2',
      'bg-[#120820]',
      'border-b-4', 'border-purple-700',
    ].join(' ');

    const p1Block = document.createElement('div');
    p1Block.className = 'flex items-center gap-3';

    this.p1NameEl = document.createElement('span');
    this.p1NameEl.className = 'font-pixel text-xs text-purple-300 uppercase tracking-widest';
    this.p1NameEl.textContent = 'P1';

    this.p1ScoreEl = document.createElement('span');
    this.p1ScoreEl.className = [
      'font-pixel', 'text-2xl', 'text-purple-100',
      'min-w-[2ch]', 'text-center',
      'score-flash',
    ].join(' ');
    this.p1ScoreEl.textContent = '0';

    p1Block.appendChild(this.p1NameEl);
    p1Block.appendChild(this.p1ScoreEl);

    const center = document.createElement('div');
    center.className = 'text-center';

    const title = document.createElement('div');
    title.className = 'font-pixel text-xs text-purple-400 tracking-[0.3em] uppercase';
    title.textContent = 'PONG 3000';

    this.roundEl = document.createElement('div');
    this.roundEl.className = 'font-mono text-xs text-purple-600 mt-1';
    this.roundEl.textContent = '';

    center.appendChild(title);
    center.appendChild(this.roundEl);

    const p2Block = document.createElement('div');
    p2Block.className = 'flex items-center gap-3';

    this.p2ScoreEl = document.createElement('span');
    this.p2ScoreEl.className = [
      'font-pixel', 'text-2xl', 'text-purple-100',
      'min-w-[2ch]', 'text-center',
      'score-flash',
    ].join(' ');
    this.p2ScoreEl.textContent = '0';

    this.p2NameEl = document.createElement('span');
    this.p2NameEl.className = 'font-pixel text-xs text-purple-300 uppercase tracking-widest';
    this.p2NameEl.textContent = 'P2';

    p2Block.appendChild(this.p2ScoreEl);
    p2Block.appendChild(this.p2NameEl);

    wrap.appendChild(p1Block);
    wrap.appendChild(center);
    wrap.appendChild(p2Block);

    return wrap;
  }

  private bindState(): void {
    this.unsubscribe = state.on('score', (score: GameScore) => {
      this.update(score);
    });

    this.update(state.get('score'));
  }

  private update(score: GameScore): void {
    this.p1NameEl.textContent = score.player1Name;
    this.p2NameEl.textContent = score.player2Name;

    const flash = (el: HTMLSpanElement, newVal: string) => {
      if (el.textContent !== newVal) {
        el.textContent = newVal;
        el.classList.remove('score-flash-active');
        void el.offsetWidth;
        el.classList.add('score-flash-active');
      }
    };

    flash(this.p1ScoreEl, String(score.player1));
    flash(this.p2ScoreEl, String(score.player2));
  }

  setLabel(label: string): void {
    if (this.roundEl) this.roundEl.textContent = label;
  }

  destroy(): void {
    this.unsubscribe?.();
  }

  render(): HTMLDivElement {
    return this.element;
  }
}
