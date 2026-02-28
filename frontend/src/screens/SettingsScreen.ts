import { Router } from '../core/Router.js';
import { state, GameSettings } from '../core/StateManager.js';
import { Button } from '../components/Button.js';
import { i18n } from '../core/i18n.js';
import { apiSetLanguage } from '../utils/api.js';

export class SettingsScreen {
  private router: Router;
  private element: HTMLDivElement;
  private settings: GameSettings;
  private rebindTarget: keyof GameSettings | null = null;
  private listeningEl: HTMLElement | null = null;
  private _unsubI18n: (() => void) | null = null;
  private _container: HTMLElement | null = null;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
    this.settings = { ...state.get('settings') };
  }

  mount(container: HTMLElement): void {
    this._unsubI18n?.();
    this._unsubI18n = null;

    this._container = container;
    this.element.innerHTML = '';
    this.element.className = [
      'relative', 'w-full', 'h-full',
      'flex', 'flex-col',
      'bg-[#1F1135]',
      'overflow-y-auto',
      'scanlines',
    ].join(' ');

    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col max-w-lg mx-auto w-full px-6 py-8 gap-6';

    const header = document.createElement('div');
    header.className = 'border-b-4 border-purple-700 pb-4';
    const title = document.createElement('h1');
    title.className = 'font-pixel text-sm text-purple-200 tracking-widest uppercase';
    title.textContent = i18n.t('settings_title');
    header.appendChild(title);
    wrap.appendChild(header);

    wrap.appendChild(this.buildLanguageSection());

    wrap.appendChild(this.buildSection(i18n.t('settings_display'), [
      this.buildToggle(i18n.t('settings_scanlines'), 'scanlines'),
      this.buildToggle(i18n.t('settings_crt'), 'crtEffect'),
      this.buildFullscreenRow(),
    ]));

    wrap.appendChild(this.buildSection(i18n.t('settings_audio'), [
      this.buildSlider(i18n.t('settings_sfx'), 'sfxVolume', 0, 100),
      this.buildSlider(i18n.t('settings_music'), 'musicVolume', 0, 100),
    ]));

    wrap.appendChild(this.buildSection(i18n.t('settings_controls'), [
      this.buildKeyBind(i18n.t('settings_p1_up'), 'player1Up'),
      this.buildKeyBind(i18n.t('settings_p1_down'), 'player1Down'),
      this.buildKeyBind(i18n.t('settings_p2_up'), 'player2Up'),
      this.buildKeyBind(i18n.t('settings_p2_down'), 'player2Down'),
    ]));

    const btnRow = document.createElement('div');
    btnRow.className = 'flex gap-4 mt-4';

    const cancelBtn = new Button({
      text: i18n.t('settings_discard'),
      onClick: () => this.router.navigate('/menu'),
      variant: 'secondary',
      fullWidth: true,
    });
    btnRow.appendChild(cancelBtn.render());

    const saveBtn = new Button({
      text: i18n.t('settings_save'),
      onClick: () => this.save(),
      variant: 'primary',
      fullWidth: true,
    });
    btnRow.appendChild(saveBtn.render());
    wrap.appendChild(btnRow);

    this.element.appendChild(wrap);
    container.appendChild(this.element);

    // Dil değişince yeniden render et
    this._unsubI18n = i18n.on(() => {
      if (this._container) this.mount(this._container);
    });
  }

  unmount(): void {
    this._unsubI18n?.();
    this._unsubI18n = null;
    this.element.remove();
  }

  private buildLanguageSection(): HTMLDivElement {
    const section = document.createElement('div');
    section.className = [
      'border-4', 'border-purple-800',
      'bg-[#120820]',
      'pixel-corners',
      'overflow-hidden',
    ].join(' ');

    const header = document.createElement('div');
    header.className = [
      'px-4', 'py-2',
      'bg-purple-900/40',
      'border-b-2', 'border-purple-800',
      'font-pixel', 'text-xs', 'text-purple-500',
      'uppercase', 'tracking-widest',
    ].join(' ');
    header.textContent = i18n.t('settings_language');
    section.appendChild(header);

    const row = document.createElement('div');
    row.className = [
      'flex', 'items-center', 'gap-3',
      'px-4', 'py-3', 'flex-wrap',
    ].join(' ');

    for (const { value, label } of i18n.locales) {
      const btn = document.createElement('button');
      const isActive = i18n.locale === value;
      btn.textContent = label;
      btn.className = [
        'font-pixel text-xs px-3 py-1.5',
        'border-2 transition-colors duration-150 cursor-pointer focus:outline-none',
        isActive
          ? 'border-purple-400 bg-purple-700 text-purple-100'
          : 'border-purple-700 bg-transparent text-purple-500 hover:border-purple-500 hover:text-purple-300',
      ].join(' ');
      btn.addEventListener('click', () => {
        i18n.setLocale(value);
        // Backend'e kaydet (oturum açıksa)
        apiSetLanguage(value).catch(() => {});
      });
      row.appendChild(btn);
    }

    section.appendChild(row);
    return section;
  }

  private buildSection(title: string, rows: HTMLElement[]): HTMLDivElement {
    const section = document.createElement('div');
    section.className = [
      'border-4', 'border-purple-800',
      'bg-[#120820]',
      'pixel-corners',
      'overflow-hidden',
    ].join(' ');

    const header = document.createElement('div');
    header.className = [
      'px-4', 'py-2',
      'bg-purple-900/40',
      'border-b-2', 'border-purple-800',
      'font-pixel', 'text-xs', 'text-purple-500',
      'uppercase', 'tracking-widest',
    ].join(' ');
    header.textContent = title;
    section.appendChild(header);

    for (const row of rows) section.appendChild(row);

    return section;
  }

  private buildToggle(label: string, key: 'scanlines' | 'crtEffect'): HTMLDivElement {
    const row = document.createElement('div');
    row.className = [
      'flex', 'items-center', 'justify-between',
      'px-4', 'py-3',
      'border-b', 'border-purple-800/50',
      'last:border-b-0',
    ].join(' ');

    const labelEl = document.createElement('span');
    labelEl.className = 'font-mono text-sm text-purple-300';
    labelEl.textContent = label;
    row.appendChild(labelEl);

    const toggle = this.buildToggleSwitch(this.settings[key] as boolean, (val) => {
      (this.settings as unknown as Record<string, unknown>)[key] = val;
      this.applyLiveSettings();
    });
    row.appendChild(toggle);

    return row;
  }

  private buildToggleSwitch(initial: boolean, onChange: (val: boolean) => void): HTMLDivElement {
    let value = initial;

    const wrap = document.createElement('div');
    wrap.className = 'flex items-center gap-2';

    const offLabel = document.createElement('span');
    offLabel.className = `font-pixel text-xs ${!value ? 'text-purple-300' : 'text-purple-700'}`;
    offLabel.textContent = i18n.t('common_off');

    const track = document.createElement('button');
    track.className = [
      'relative',
      'w-12', 'h-6',
      'border-2',
      value ? 'border-purple-400 bg-purple-700' : 'border-purple-700 bg-[#0a0515]',
      'cursor-pointer',
      'transition-all',
      'duration-150',
      'focus:outline-none',
    ].join(' ');

    const thumb = document.createElement('div');
    thumb.className = [
      'absolute', 'top-0.5',
      'w-4', 'h-4',
      value ? 'right-0.5 bg-purple-300' : 'left-0.5 bg-purple-700',
      'transition-all', 'duration-150',
    ].join(' ');
    track.appendChild(thumb);

    const onLabel = document.createElement('span');
    onLabel.className = `font-pixel text-xs ${value ? 'text-purple-300' : 'text-purple-700'}`;
    onLabel.textContent = i18n.t('common_on');

    const update = () => {
      if (value) {
        track.className = track.className
          .replace('border-purple-700', 'border-purple-400')
          .replace('bg-[#0a0515]', 'bg-purple-700');
        thumb.className = thumb.className
          .replace('left-0.5', 'right-0.5')
          .replace('bg-purple-700', 'bg-purple-300');
        offLabel.className = offLabel.className.replace('text-purple-300', 'text-purple-700');
        onLabel.className = onLabel.className.replace('text-purple-700', 'text-purple-300');
      } else {
        track.className = track.className
          .replace('border-purple-400', 'border-purple-700')
          .replace('bg-purple-700', 'bg-[#0a0515]');
        thumb.className = thumb.className
          .replace('right-0.5', 'left-0.5')
          .replace('bg-purple-300', 'bg-purple-700');
        offLabel.className = offLabel.className.replace('text-purple-700', 'text-purple-300');
        onLabel.className = onLabel.className.replace('text-purple-300', 'text-purple-700');
      }
    };

    track.addEventListener('click', () => {
      value = !value;
      update();
      onChange(value);
    });

    wrap.appendChild(offLabel);
    wrap.appendChild(track);
    wrap.appendChild(onLabel);
    return wrap;
  }

  private buildSlider(label: string, key: 'sfxVolume' | 'musicVolume', min: number, max: number): HTMLDivElement {
    const row = document.createElement('div');
    row.className = [
      'flex', 'items-center', 'justify-between',
      'px-4', 'py-3',
      'border-b', 'border-purple-800/50',
      'last:border-b-0',
      'gap-4',
    ].join(' ');

    const labelEl = document.createElement('span');
    labelEl.className = 'font-mono text-sm text-purple-300 flex-shrink-0';
    labelEl.textContent = label;
    row.appendChild(labelEl);

    const sliderWrap = document.createElement('div');
    sliderWrap.className = 'flex items-center gap-3 flex-1';

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.value = String(this.settings[key] as number);
    input.className = [
      'flex-1',
      'appearance-none',
      'h-2',
      'bg-purple-900',
      'accent-purple-500',
      'cursor-pointer',
    ].join(' ');

    const valueLabel = document.createElement('span');
    valueLabel.className = 'font-pixel text-xs text-purple-300 w-8 text-right';
    valueLabel.textContent = `${this.settings[key]}%`;

    input.addEventListener('input', () => {
      const val = parseInt(input.value, 10);
      (this.settings as unknown as Record<string, unknown>)[key] = val;
      valueLabel.textContent = `${val}%`;
    });

    sliderWrap.appendChild(input);
    sliderWrap.appendChild(valueLabel);
    row.appendChild(sliderWrap);

    return row;
  }

  private buildKeyBind(label: string, key: keyof GameSettings): HTMLDivElement {
    const row = document.createElement('div');
    row.className = [
      'flex', 'items-center', 'justify-between',
      'px-4', 'py-3',
      'border-b', 'border-purple-800/50',
      'last:border-b-0',
    ].join(' ');

    const labelEl = document.createElement('span');
    labelEl.className = 'font-mono text-sm text-purple-300';
    labelEl.textContent = label;
    row.appendChild(labelEl);

    const bindBtn = document.createElement('button');
    bindBtn.className = [
      'font-pixel', 'text-xs',
      'px-3', 'py-2',
      'border-2', 'border-purple-700',
      'text-purple-300',
      'hover:border-purple-400',
      'cursor-pointer',
      'min-w-[80px]',
      'uppercase',
      'transition-colors',
      'focus:outline-none',
    ].join(' ');
    bindBtn.textContent = this.formatKey(this.settings[key] as string);

    bindBtn.addEventListener('click', () => {
      if (this.rebindTarget === key) {
        this.rebindTarget = null;
        bindBtn.textContent = this.formatKey(this.settings[key] as string);
        bindBtn.classList.remove('border-yellow-400', 'text-yellow-300', 'animate-pulse');
        this.listeningEl = null;
        return;
      }

      if (this.listeningEl) {
        this.listeningEl.textContent = this.formatKey(this.settings[this.rebindTarget! as keyof GameSettings] as string);
        this.listeningEl.classList.remove('border-yellow-400', 'text-yellow-300', 'animate-pulse');
      }

      this.rebindTarget = key;
      this.listeningEl = bindBtn;
      bindBtn.textContent = i18n.t('settings_press');
      bindBtn.classList.add('border-yellow-400', 'text-yellow-300', 'animate-pulse');

      const onKey = (e: KeyboardEvent) => {
        e.preventDefault();
        const newKey = e.key;
        if (newKey === 'Escape') {
          bindBtn.textContent = this.formatKey(this.settings[key] as string);
        } else {
          (this.settings as unknown as Record<string, unknown>)[key] = newKey;
          bindBtn.textContent = this.formatKey(newKey);
        }
        bindBtn.classList.remove('border-yellow-400', 'text-yellow-300', 'animate-pulse');
        this.rebindTarget = null;
        this.listeningEl = null;
        window.removeEventListener('keydown', onKey);
      };

      window.addEventListener('keydown', onKey);
    });

    row.appendChild(bindBtn);
    return row;
  }

  private buildFullscreenRow(): HTMLDivElement {
    const row = document.createElement('div');
    row.className = [
      'flex', 'items-center', 'justify-between',
      'px-4', 'py-3',
      'border-b', 'border-purple-800/50',
      'last:border-b-0',
    ].join(' ');

    const labelEl = document.createElement('span');
    labelEl.className = 'font-mono text-sm text-purple-300';
    labelEl.textContent = 'Fullscreen';
    row.appendChild(labelEl);

    const btn = new Button({
      text: i18n.t('settings_toggle_fs'),
      onClick: () => {
        if (document.fullscreenElement) {
          document.exitFullscreen();
        } else {
          document.documentElement.requestFullscreen();
        }
      },
      variant: 'ghost',
    });
    row.appendChild(btn.render());

    return row;
  }

  private formatKey(key: string): string {
    const map: Record<string, string> = {
      'ArrowUp': '↑',
      'ArrowDown': '↓',
      'ArrowLeft': '←',
      'ArrowRight': '→',
      ' ': 'SPACE',
    };
    return (map[key] ?? key).toUpperCase();
  }

  private applyLiveSettings(): void {
    const root = document.getElementById('app-root');
    if (!root) return;
    if (this.settings.scanlines) {
      root.classList.add('scanlines');
    } else {
      root.classList.remove('scanlines');
    }
    if (this.settings.crtEffect) {
      root.classList.add('crt-screen');
    } else {
      root.classList.remove('crt-screen');
    }
  }

  private save(): void {
    state.set('settings', { ...this.settings });
    state.saveSettings();
    this.applyLiveSettings();
    this.router.navigate('/menu');
  }
}
