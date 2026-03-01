import { Button } from './Button.js';

export interface ModalAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
}

export interface ModalOptions {
  title: string;
  content: string | HTMLElement;
  actions?: ModalAction[];
  closeable?: boolean;
  onClose?: () => void;
  width?: string;
}

export class Modal {
  private overlay: HTMLDivElement;
  private dialog: HTMLDivElement;
  private options: ModalOptions;

  constructor(options: ModalOptions) {
    this.options = options;
    this.overlay = this.buildOverlay();
    this.dialog = this.buildDialog();
    this.overlay.appendChild(this.dialog);
  }

  private buildOverlay(): HTMLDivElement {
    const overlay = document.createElement('div');
    overlay.className = [
      'fixed', 'inset-0', 'z-50',
      'flex', 'items-center', 'justify-center',
      'bg-black/80',
      'backdrop-blur-sm',
      'animate-fadeIn',
    ].join(' ');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    if (this.options.closeable !== false) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.close();
      });
    }

    return overlay;
  }

  private buildDialog(): HTMLDivElement {
    const { title, content, actions = [], closeable = true, width = 'max-w-lg' } = this.options;

    const dialog = document.createElement('div');
    dialog.className = [
      'relative',
      'w-full', width,
      'mx-4',
      'bg-[#1F1135]',
      'border-4', 'border-purple-500',
      'shadow-[0_0_40px_rgba(147,51,234,0.5)]',
      'pixel-corners',
      'animate-slideUp',
    ].join(' ');

    const header = document.createElement('div');
    header.className = [
      'flex', 'items-center', 'justify-between',
      'px-6', 'py-4',
      'border-b-4', 'border-purple-600',
      'bg-purple-900/40',
    ].join(' ');

    const titleEl = document.createElement('h2');
    titleEl.className = 'font-pixel text-xs text-purple-200 tracking-wider uppercase';
    titleEl.textContent = title;
    header.appendChild(titleEl);

    if (closeable) {
      const closeBtn = document.createElement('button');
      closeBtn.className = [
        'text-purple-400',
        'hover:text-purple-200',
        'font-pixel', 'text-xs',
        'ml-4',
        'transition-colors',
        'cursor-pointer',
      ].join(' ');
      closeBtn.textContent = '[ X ]';
      closeBtn.setAttribute('aria-label', 'Close');
      closeBtn.addEventListener('click', () => this.close());
      header.appendChild(closeBtn);
    }

    dialog.appendChild(header);

    const body = document.createElement('div');
    body.className = 'px-6 py-6 text-purple-200 font-mono text-sm leading-relaxed';

    if (typeof content === 'string') {
      body.innerHTML = content;
    } else {
      body.appendChild(content);
    }
    dialog.appendChild(body);

    if (actions.length > 0) {
      const footer = document.createElement('div');
      footer.className = [
        'flex', 'gap-4', 'justify-end',
        'px-6', 'py-4',
        'border-t-4', 'border-purple-700/50',
      ].join(' ');

      for (const action of actions) {
        const btn = new Button({
          text: action.label,
          onClick: () => {
            action.onClick();
          },
          variant: action.variant ?? 'primary',
        });
        footer.appendChild(btn.render());
      }
      dialog.appendChild(footer);
    }

    return dialog;
  }

  open(): void {
    document.body.appendChild(this.overlay);
    requestAnimationFrame(() => {
      const firstBtn = this.dialog.querySelector('button');
      if (firstBtn) (firstBtn as HTMLButtonElement).focus();
    });
  }

  close(): void {
    this.overlay.remove();
    this.options.onClose?.();
  }

  static confirm(title: string, message: string, onConfirm: () => void, onCancel?: () => void): Modal {
    let modal: Modal;
    modal = new Modal({
      title,
      content: message,
      closeable: true,
      onClose: onCancel,
      actions: [
        {
          label: 'Cancel',
          variant: 'secondary',
          onClick: () => { modal.close(); onCancel?.(); },
        },
        {
          label: 'Confirm',
          variant: 'primary',
          onClick: () => { modal.close(); onConfirm(); },
        },
      ],
    });
    return modal;
  }

  static alert(title: string, message: string, onOk?: () => void): void {
    const modal = new Modal({
      title,
      content: message,
      closeable: true,
      onClose: onOk,
      actions: [
        {
          label: 'OK',
          variant: 'primary',
          onClick: () => { modal.close(); onOk?.(); },
        },
      ],
    });
    modal.open();
  }
}
