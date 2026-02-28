import { TournamentMatch, TournamentState } from '../core/StateManager.js';

export class TournamentBracket {
  private element: HTMLDivElement;

  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'w-full overflow-x-auto';
  }

  render(tournament: TournamentState): HTMLDivElement {
    this.element.innerHTML = '';

    if (!tournament.started || tournament.matches.length === 0) {
      this.element.innerHTML = '<p class="text-purple-500 font-mono text-sm text-center py-8">No tournament in progress.</p>';
      return this.element;
    }

    const bracketWrap = document.createElement('div');
    bracketWrap.className = 'flex items-stretch gap-0 min-w-max mx-auto px-4';

    const totalRounds = tournament.matches.length;

    tournament.matches.forEach((round, roundIndex) => {
      const roundLabel = this.getRoundLabel(roundIndex, totalRounds);

      const roundCol = document.createElement('div');
      roundCol.className = 'flex flex-col';

      const header = document.createElement('div');
      header.className = [
        'font-pixel', 'text-xs', 'text-purple-400',
        'uppercase', 'tracking-widest',
        'text-center', 'pb-4',
        'min-w-[140px]',
        roundIndex === tournament.currentRound ? 'text-purple-200' : 'text-purple-600',
      ].join(' ');
      header.textContent = roundLabel;
      roundCol.appendChild(header);

      const matchesContainer = document.createElement('div');
      matchesContainer.className = 'flex flex-col justify-around flex-1';

      round.forEach((match, matchIndex) => {
        const isCurrent =
          roundIndex === tournament.currentRound &&
          matchIndex === tournament.currentMatchIndex &&
          !match.played;
        const matchEl = this.buildMatchNode(match, isCurrent, roundIndex < totalRounds - 1);
        matchesContainer.appendChild(matchEl);
      });

      roundCol.appendChild(matchesContainer);
      bracketWrap.appendChild(roundCol);
    });

    this.element.appendChild(bracketWrap);
    return this.element;
  }

  private buildMatchNode(
    match: TournamentMatch,
    isCurrent: boolean,
    hasConnector: boolean
  ): HTMLDivElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex items-center flex-1 relative py-2';

    const card = document.createElement('div');
    card.className = [
      'w-[130px]',
      'border-2',
      'transition-all',
      isCurrent
        ? 'border-purple-400 shadow-[0_0_12px_rgba(147,51,234,0.6)] bg-purple-900/60'
        : match.played
          ? 'border-purple-700 bg-[#1a0d2e]'
          : 'border-purple-800 bg-[#150827]',
    ].join(' ');

    const makeRow = (name: string | null, isWinner: boolean, isBye: boolean): HTMLDivElement => {
      const row = document.createElement('div');
      row.className = [
        'px-3 py-2',
        'font-pixel text-[9px] uppercase tracking-wider',
        'border-b border-purple-800/50',
        'last:border-b-0',
        isBye
          ? 'text-purple-700 italic'
          : isWinner
            ? 'text-yellow-300 bg-purple-800/40'
            : name
              ? 'text-purple-200'
              : 'text-purple-700',
        'truncate',
        'max-w-full',
      ].join(' ');

      const displayName = isBye ? 'BYE' : (name ?? '—');
      row.textContent = displayName;

      if (isWinner && !isBye) {
        const crown = document.createElement('span');
        crown.textContent = ' ★';
        crown.className = 'text-yellow-400';
        row.appendChild(crown);
      }

      if (name && name.length > 10) {
        row.setAttribute('title', name);
      }

      return row;
    };

    const p1IsBye = match.player1 === null;
    const p2IsBye = match.player2 === null;

    card.appendChild(makeRow(
      match.player1,
      match.winner === match.player1 && !p1IsBye,
      p1IsBye
    ));
    card.appendChild(makeRow(
      match.player2,
      match.winner === match.player2 && !p2IsBye,
      p2IsBye
    ));

    wrapper.appendChild(card);

    if (hasConnector) {
      const conn = document.createElement('div');
      conn.className = [
        'h-px w-[20px]',
        isCurrent ? 'bg-purple-400' : 'bg-purple-700',
      ].join(' ');
      wrapper.appendChild(conn);
    }

    return wrapper;
  }

  private getRoundLabel(roundIndex: number, totalRounds: number): string {
    const remaining = totalRounds - roundIndex;
    if (remaining === 1) return 'Final';
    if (remaining === 2) return 'Semi-Final';
    if (remaining === 3) return 'Quarter-Final';
    return `Round ${roundIndex + 1}`;
  }

  getElement(): HTMLDivElement {
    return this.element;
  }
}
