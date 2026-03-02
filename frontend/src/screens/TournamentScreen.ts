import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { Button } from '../components/Button.js';
import { TournamentBracket } from '../components/TournamentBracket.js';
import { validateAlias } from '../utils/dom.js';


export class TournamentScreen {
  private router: Router;
  private element: HTMLDivElement;
  private playerCount: number = 4;
  private inputs: HTMLInputElement[] = [];
  private startBtn: Button | null = null;
  private inputContainer: HTMLDivElement | null = null;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
  }

  mount(container: HTMLElement): void {
    this.element.innerHTML = '';
    this.element.className = [
      'relative', 'w-full', 'h-full',
      'flex', 'flex-col',
      'bg-[#1F1135]',
      'overflow-y-auto',
    ].join(' ');

    const wrap = document.createElement('div');
    wrap.className = [
      'flex', 'flex-col',
      'max-w-lg', 'mx-auto', 'w-full',
      'px-6', 'py-8',
      'gap-6',
    ].join(' ');

    wrap.appendChild(this.buildHeader());

    wrap.appendChild(this.buildCountSelector());

    this.inputContainer = document.createElement('div');
    this.inputContainer.className = [
      'border-4', 'border-purple-700',
      'bg-[#120820]',
      'p-4',
      'flex', 'flex-col', 'gap-3',
      'pixel-corners',
    ].join(' ');
    this.buildInputs();
    wrap.appendChild(this.inputContainer);

    const hint = document.createElement('p');
    hint.className = 'font-mono text-xs text-purple-600 text-center';
    hint.textContent = 'Aliases: 3–12 chars, letters/digits/_ or -';
    wrap.appendChild(hint);

    const btnRow = document.createElement('div');
    btnRow.className = 'flex gap-4';

    const cancelBtn = new Button({
      text: 'CANCEL',
      onClick: () => this.router.navigate('/menu'),
      variant: 'secondary',
      fullWidth: true,
    });
    btnRow.appendChild(cancelBtn.render());

    this.startBtn = new Button({
      text: 'START TOURNAMENT',
      onClick: () => this.startTournament(),
      variant: 'primary',
      fullWidth: true,
      disabled: true,
    });
    btnRow.appendChild(this.startBtn.render());
    wrap.appendChild(btnRow);

    const onlineDivider = document.createElement('div');
    onlineDivider.className = 'flex items-center gap-3 mt-2';
    onlineDivider.innerHTML = `
      <div class="flex-1 h-px bg-purple-900"></div>
      <span class="font-pixel text-purple-800 text-[8px]">OR</span>
      <div class="flex-1 h-px bg-purple-900"></div>
    `;
    wrap.appendChild(onlineDivider);

    const onlineBtn = new Button({
      text: '🌐 ONLINE TOURNAMENT',
      onClick: () => this.router.navigate('/tournament/online'),
      variant: 'secondary',
      fullWidth: true,
    });
    wrap.appendChild(onlineBtn.render());

    this.element.appendChild(wrap);
    container.appendChild(this.element);

    this.validate();

    setTimeout(() => this.inputs[0]?.focus(), 50);
  }

  unmount(): void {
    this.inputs = [];
    this.startBtn = null;
    this.inputContainer = null;
    this.element.remove();
  }


  private buildHeader(): HTMLDivElement {
    const header = document.createElement('div');
    header.className = [
      'border-b-4', 'border-purple-700',
      'pb-4', 'mb-2',
    ].join(' ');

    const title = document.createElement('h1');
    title.className = 'font-pixel text-sm text-purple-200 tracking-widest uppercase';
    title.textContent = 'TOURNAMENT SETUP';
    header.appendChild(title);

    const sub = document.createElement('p');
    sub.className = 'font-mono text-xs text-purple-600 mt-2';
    sub.textContent = 'Enter player aliases and start the bracket.';
    header.appendChild(sub);

    return header;
  }

  private buildCountSelector(): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-4';

    const label = document.createElement('label');
    label.className = 'font-pixel text-xs text-purple-400 uppercase tracking-wider';
    label.textContent = 'Players:';
    row.appendChild(label);

    const select = document.createElement('select');
    select.className = [
      'bg-[#120820]',
      'border-2', 'border-purple-600',
      'text-purple-200',
      'font-mono', 'text-sm',
      'px-3', 'py-2',
      'cursor-pointer',
      'focus:outline-none',
      'focus:border-purple-400',
    ].join(' ');

    [2, 4, 8].forEach(n => {
      const opt = document.createElement('option');
      opt.value = String(n);
      opt.textContent = `${n} Players`;
      if (n === this.playerCount) opt.selected = true;
      select.appendChild(opt);
    });

    select.addEventListener('change', () => {
      this.playerCount = parseInt(select.value, 10);
      this.buildInputs();
      this.validate();
    });

    row.appendChild(select);

    const hint = document.createElement('span');
    hint.className = 'font-mono text-xs text-purple-700 ml-auto';
    hint.textContent = 'Power of 2 recommended';
    row.appendChild(hint);

    return row;
  }

  private buildInputs(): void {
    if (!this.inputContainer) return;
    this.inputContainer.innerHTML = '';
    this.inputs = [];

    for (let i = 0; i < this.playerCount; i++) {
      const row = this.buildInputRow(i);
      this.inputContainer.appendChild(row);
    }
  }

  private buildInputRow(index: number): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-3';

    const label = document.createElement('label');
    label.className = 'font-pixel text-xs text-purple-500 uppercase w-20 flex-shrink-0';
    label.textContent = `P${index + 1}:`;
    label.htmlFor = `player-${index}`;
    row.appendChild(label);

    const inputWrap = document.createElement('div');
    inputWrap.className = 'flex-1 relative';

    const input = document.createElement('input');
    input.type = 'text';
    input.id = `player-${index}`;
    input.placeholder = `Player ${index + 1}`;
    input.maxLength = 12;
    input.className = [
      'w-full',
      'bg-transparent',
      'border-2', 'border-purple-700',
      'text-purple-100', 'font-mono', 'text-sm',
      'px-3', 'py-2',
      'placeholder-purple-800',
      'focus:outline-none',
      'focus:border-purple-400',
      'focus:shadow-[0_0_8px_rgba(147,51,234,0.4)]',
      'transition-all',
    ].join(' ');

    const errorEl = document.createElement('span');
    errorEl.className = 'absolute right-2 top-1/2 -translate-y-1/2 font-mono text-xs text-red-400 hidden';
    inputWrap.appendChild(input);
    inputWrap.appendChild(errorEl);

    input.addEventListener('input', () => {
      errorEl.classList.add('hidden');
      this.validate();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if (index < this.inputs.length - 1) {
          this.inputs[index + 1].focus();
        } else {
          this.startTournament();
        }
      }
    });

    input.addEventListener('blur', () => {
      const err = validateAlias(input.value);
      if (input.value && err) {
        errorEl.textContent = err;
        errorEl.classList.remove('hidden');
        input.classList.add('border-red-600');
        input.classList.remove('border-purple-400');
      } else if (!input.value) {
      } else {
        input.classList.remove('border-red-600');
        input.classList.add('border-purple-400');
      }
    });

    row.appendChild(inputWrap);
    this.inputs.push(input);
    return row;
  }

  private validate(): void {
    const aliases = this.inputs.map(i => i.value.trim());

    const allValid = aliases.every(a => {
      if (!a) return false;
      return validateAlias(a) === null;
    });

    const unique = new Set(aliases.map(a => a.toLowerCase()));
    const noDupes = unique.size === aliases.length;

    this.startBtn?.setDisabled(!(allValid && noDupes));

    this.inputs.forEach((input, i) => {
      const val = input.value.trim().toLowerCase();
      const isDupe = val && aliases.filter(a => a.toLowerCase() === val).length > 1;
      if (isDupe) {
        input.classList.add('border-yellow-500');
        input.classList.remove('border-purple-400', 'border-purple-700');
      } else if (input.value && validateAlias(input.value) === null) {
        input.classList.add('border-purple-400');
        input.classList.remove('border-purple-700', 'border-yellow-500');
      } else {
        input.classList.remove('border-purple-400', 'border-yellow-500');
        input.classList.add('border-purple-700');
      }
    });
  }

  private startTournament(): void {
    const aliases = this.inputs.map(i => i.value.trim());

    for (const alias of aliases) {
      const err = validateAlias(alias);
      if (err) return;
    }
    const unique = new Set(aliases.map(a => a.toLowerCase()));
    if (unique.size !== aliases.length) return;

    state.set('gameMode', 'tournament');
    state.initTournament(aliases);
    this.router.navigate('/tournament/bracket');
  }
}


export class TournamentBracketScreen {
  private router: Router;
  private element: HTMLDivElement;
  private bracketComponent: TournamentBracket;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
    this.bracketComponent = new TournamentBracket();
  }

  mount(container: HTMLElement): void {
    this.element.innerHTML = '';
    this.element.className = [
      'relative', 'w-full', 'h-full',
      'flex', 'flex-col',
      'bg-[#1F1135]',
      'overflow-y-auto',
    ].join(' ');

    const t = state.get('tournament');

    if (!t.started) {
      this.router.navigate('/tournament');
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col max-w-4xl mx-auto w-full px-6 py-8 gap-6';

    const header = document.createElement('div');
    header.className = 'border-b-4 border-purple-700 pb-4';

    const title = document.createElement('h1');
    title.className = 'font-pixel text-sm text-purple-200 tracking-widest uppercase';
    const total = t.matches.length;
    title.textContent = `TOURNAMENT BRACKET — ${this.getRoundName(t.currentRound, total)}`;
    header.appendChild(title);

    wrap.appendChild(header);

    if (t.finished && t.champion) {
      const banner = document.createElement('div');
      banner.className = [
        'flex', 'items-center', 'justify-center', 'gap-4',
        'border-4', 'border-yellow-500',
        'bg-yellow-900/20',
        'p-4',
        'pixel-corners',
      ].join(' ');
      banner.innerHTML = `
        <span class="text-3xl">🏆</span>
        <div>
          <div class="font-pixel text-xs text-yellow-300 uppercase tracking-widest">CHAMPION</div>
          <div class="font-pixel text-lg text-yellow-200 uppercase tracking-wider mt-1">${t.champion}</div>
        </div>
      `;
      wrap.appendChild(banner);
    }

    const bracketEl = this.bracketComponent.render(t);
    wrap.appendChild(bracketEl);

    if (!t.finished) {
      const match = state.getCurrentMatch();
      if (match) {
        const matchInfo = document.createElement('div');
        matchInfo.className = [
          'border-4', 'border-purple-600',
          'bg-purple-900/30',
          'p-4',
          'flex', 'flex-col', 'gap-4',
          'pixel-corners',
        ].join(' ');

        const nextLabel = document.createElement('div');
        nextLabel.className = 'font-pixel text-xs text-purple-400 uppercase tracking-widest';
        nextLabel.textContent = 'NEXT MATCH';

        const players = document.createElement('div');
        players.className = 'font-pixel text-sm text-purple-100 tracking-wider text-center py-2';
        players.textContent = `${(match.player1 ?? 'TBD').toUpperCase()} VS ${(match.player2 ?? 'TBD').toUpperCase()}`;

        matchInfo.appendChild(nextLabel);
        matchInfo.appendChild(players);

        const btnRow = document.createElement('div');
        btnRow.className = 'flex gap-4';

        const backBtn = new Button({
          text: 'MAIN MENU',
          onClick: () => {
            state.resetTournament();
            this.router.navigate('/menu');
          },
          variant: 'secondary',
          fullWidth: true,
        });
        btnRow.appendChild(backBtn.render());

        const startBtn = new Button({
          text: 'START MATCH →',
          onClick: () => {
            this.router.navigate('/game');
          },
          variant: 'primary',
          fullWidth: true,
        });
        btnRow.appendChild(startBtn.render());
        matchInfo.appendChild(btnRow);

        wrap.appendChild(matchInfo);
      }
    } else {
      const actionRow = document.createElement('div');
      actionRow.className = 'flex gap-4';

      const newBtn = new Button({
        text: 'NEW TOURNAMENT',
        onClick: () => {
          state.resetTournament();
          this.router.navigate('/tournament');
        },
        variant: 'secondary',
        fullWidth: true,
      });
      const homeBtn = new Button({
        text: 'MAIN MENU',
        onClick: () => {
          state.resetTournament();
          this.router.navigate('/menu');
        },
        variant: 'primary',
        fullWidth: true,
      });
      actionRow.appendChild(newBtn.render());
      actionRow.appendChild(homeBtn.render());
      wrap.appendChild(actionRow);
    }

    this.element.appendChild(wrap);
    container.appendChild(this.element);
  }

  unmount(): void {
    this.element.remove();
  }

  private getRoundName(round: number, total: number): string {
    const remaining = total - round;
    if (remaining === 1) return 'FINAL';
    if (remaining === 2) return 'SEMI-FINAL';
    if (remaining === 3) return 'QUARTER-FINAL';
    return `ROUND ${round + 1} / ${total}`;
  }
}
