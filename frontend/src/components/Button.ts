
export interface ButtonOptions {
  text: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  shortcut?: string;
  fullWidth?: boolean;
  id?: string;
}

export class Button {
  private element: HTMLButtonElement;

  constructor(options: ButtonOptions) {
    this.element = document.createElement('button');
    this.build(options);
  }

  private build(options: ButtonOptions): void {
    const { text, onClick, variant = 'primary', disabled = false, shortcut, fullWidth = false, id } = options;

    if (id) this.element.id = id;
    if (disabled) this.element.disabled = true;

    const base = [
      'relative',
      'px-6', 'py-3',
      'font-pixel',
      'text-xs',
      'uppercase',
      'tracking-widest',
      'border-4',
      'transition-all',
      'duration-150',
      'select-none',
      'cursor-pointer',
      'focus:outline-none',
      fullWidth ? 'w-full' : '',
    ].filter(Boolean);

    const variants: Record<string, string[]> = {
      primary: [
        'bg-purple-700',
        'border-purple-400',
        'text-purple-100',
        'hover:bg-purple-600',
        'hover:border-purple-300',
        'hover:text-white',
        'hover:shadow-[0_0_20px_rgba(147,51,234,0.8)]',
        'active:translate-y-0.5',
        'disabled:opacity-40',
        'disabled:cursor-not-allowed',
        'disabled:hover:shadow-none',
      ],
      secondary: [
        'bg-transparent',
        'border-purple-500',
        'text-purple-300',
        'hover:bg-purple-900',
        'hover:border-purple-400',
        'hover:text-purple-100',
        'hover:shadow-[0_0_12px_rgba(168,85,247,0.5)]',
        'active:translate-y-0.5',
      ],
      danger: [
        'bg-red-900',
        'border-red-500',
        'text-red-200',
        'hover:bg-red-800',
        'hover:border-red-400',
        'hover:shadow-[0_0_12px_rgba(239,68,68,0.6)]',
        'active:translate-y-0.5',
      ],
      ghost: [
        'bg-transparent',
        'border-transparent',
        'text-purple-400',
        'hover:text-purple-200',
        'hover:border-purple-600',
        'active:translate-y-0.5',
      ],
    };

    this.element.className = [...base, ...(variants[variant] ?? variants.primary)].join(' ');

    const inner = document.createElement('span');
    inner.className = 'flex items-center justify-center gap-3';

    if (shortcut) {
      const sc = document.createElement('span');
      sc.className = 'text-purple-400 font-mono text-xs';
      sc.textContent = shortcut;
      inner.appendChild(sc);
    }

    const label = document.createElement('span');
    label.textContent = text;
    inner.appendChild(label);
    this.element.appendChild(inner);

    this.addCornerNotches();

    this.element.addEventListener('click', (e) => {
      if (!this.element.disabled) {
        e.stopPropagation();
        onClick();
      }
    });
  }

  private addCornerNotches(): void {
    this.element.classList.add('pixel-corners');
  }

  setDisabled(disabled: boolean): void {
    this.element.disabled = disabled;
    if (disabled) {
      this.element.classList.add('opacity-40', 'cursor-not-allowed');
    } else {
      this.element.classList.remove('opacity-40', 'cursor-not-allowed');
    }
  }

  setText(text: string): void {
    const span = this.element.querySelector('span > span:last-child');
    if (span) span.textContent = text;
  }

  render(): HTMLButtonElement {
    return this.element;
  }
}
