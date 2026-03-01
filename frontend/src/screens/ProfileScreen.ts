import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { apiGetMe, apiUpdateUsername, apiUploadAvatar, apiUpdateEmail, apiChangePassword, BASE_URL, api2FASetup, api2FAVerify, api2FADisable } from '../utils/api.js';
import type { AuthUser } from '../utils/api.js';
import { Button } from '../components/Button.js';
import { i18n } from '../core/i18n.js';

export type ProfileMode = 'setup' | 'edit';

export class ProfileScreen {
  private router: Router;
  private element: HTMLDivElement;
  private mode: ProfileMode = 'edit';
  private _unsubI18n: (() => void) | null = null;
  private _container: HTMLElement | null = null;

  constructor(router: Router) {
    this.router  = router;
    this.element = document.createElement('div');
  }

  setMode(mode: ProfileMode): void {
    this.mode = mode;
  }

  mount(container: HTMLElement): void {
    this._unsubI18n?.();
    this._unsubI18n = null;
    this._container = container;
    this.element.innerHTML = '';
    this.element.className = [
      'relative', 'w-full', 'h-full',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'bg-[#1F1135]', 'overflow-y-auto',
    ].join(' ');

    const overlay = document.createElement('div');
    overlay.className = 'absolute inset-0 pointer-events-none scanlines opacity-30';
    this.element.appendChild(overlay);

    const card = document.createElement('div');
    card.className = [
      'relative z-10 w-full max-w-md mx-auto',
      'px-6 py-8 my-8',
      'border-4 border-purple-700',
      'bg-black/60',
      'shadow-[0_0_40px_rgba(147,51,234,0.3)]',
      'flex flex-col gap-6',
    ].join(' ');

    const header = document.createElement('div');
    header.className = 'border-b-4 border-purple-800 pb-4';

    const title = document.createElement('h1');
    title.className = 'font-pixel text-sm text-purple-300 tracking-widest uppercase';
    title.textContent = this.mode === 'setup' ? i18n.t('profile_setup_title') : i18n.t('profile_edit_title');

    const subtitle = document.createElement('p');
    subtitle.className = 'font-pixel text-[8px] text-purple-600 mt-2 tracking-wide';
    subtitle.textContent = this.mode === 'setup'
      ? i18n.t('profile_setup_subtitle')
      : i18n.t('profile_edit_subtitle');

    header.append(title, subtitle);
    card.appendChild(header);

    card.appendChild(this.buildAvatarSection());

    card.appendChild(this.buildUsernameSection());

    if (this.mode === 'edit') {
      card.appendChild(this.buildEmailSection());
      card.appendChild(this.buildPasswordSection());
      card.appendChild(this.buildTwoFactorSection());
    }

    if (this.mode === 'edit') {
      const backBtn = document.createElement('button');
      backBtn.textContent = i18n.t('profile_back');
      backBtn.className = [
        'w-full py-2 font-pixel text-[9px] uppercase tracking-widest',
        'text-purple-600 border-4 border-purple-900 bg-transparent',
        'hover:text-purple-300 hover:border-purple-700',
        'transition-all duration-150 cursor-pointer focus:outline-none',
      ].join(' ');
      backBtn.addEventListener('click', () => this.router.navigate('/menu'));
      card.appendChild(backBtn);
    }

    this.element.appendChild(card);
    container.appendChild(this.element);

    this._unsubI18n = i18n.on(() => {
      if (this._container) this.mount(this._container);
    });
  }

  unmount(): void {
    this._unsubI18n?.();
    this._unsubI18n = null;
    this.element.innerHTML = '';
  }

  private buildAvatarSection(): HTMLDivElement {
    const user = state.get('authUser')!;

    const section = document.createElement('div');
    section.className = 'flex flex-col items-center gap-3';

    const ring = document.createElement('div');
    ring.className = [
      'relative w-24 h-24',
      'rounded-full',
      'border-4 border-purple-600',
      'shadow-[0_0_20px_rgba(147,51,234,0.5)]',
      'overflow-hidden cursor-pointer',
      'hover:shadow-[0_0_30px_rgba(147,51,234,0.9)]',
      'transition-shadow duration-200 group',
    ].join(' ');
    ring.title = 'Click to upload avatar';

    const img = document.createElement('img');
    img.id = 'profile-avatar-img';
    img.src = user.avatar_url
      ? `${BASE_URL}${user.avatar_url}`
      : this.defaultAvatarSvg();
    img.alt = 'Avatar';
    img.className = 'w-full h-full object-cover';
    img.onerror = () => { img.src = this.defaultAvatarSvg(); };

    const imgOverlay = document.createElement('div');
    imgOverlay.className = [
      'absolute inset-0 flex items-center justify-center',
      'bg-black/60 opacity-0 group-hover:opacity-100',
      'transition-opacity duration-150',
    ].join(' ');
    imgOverlay.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-purple-300"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`;

    ring.append(img, imgOverlay);

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/jpeg,image/png,image/gif,image/webp';
    fileInput.className = 'hidden';
    fileInput.id = 'profile-avatar-input';

    const uploadStatus = document.createElement('p');
    uploadStatus.className = 'font-pixel text-[8px] min-h-[1.2em] text-center';
    uploadStatus.id = 'avatar-status';

    ring.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;

      uploadStatus.textContent = i18n.t('profile_uploading');
      uploadStatus.className = 'font-pixel text-[8px] min-h-[1.2em] text-center text-purple-400';

      try {
        const updated = await apiUploadAvatar(file);
        state.set('authUser', updated);
        img.src = `${BASE_URL}${updated.avatar_url}?t=${Date.now()}`;
        uploadStatus.textContent = i18n.t('profile_avatar_updated');
        uploadStatus.className = 'font-pixel text-[8px] min-h-[1.2em] text-center text-green-400';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        uploadStatus.textContent = `> ${msg.toUpperCase()}`;
        uploadStatus.className = 'font-pixel text-[8px] min-h-[1.2em] text-center text-red-400';
      } finally {
        fileInput.value = '';
      }
    });

    const hint = document.createElement('p');
    hint.className = 'font-pixel text-[8px] text-purple-700 tracking-wide';
    hint.textContent = i18n.t('profile_avatar_hint');

    section.append(ring, fileInput, uploadStatus, hint);
    return section;
  }

  private buildUsernameSection(): HTMLDivElement {
    const user = state.get('authUser')!;

    const section = document.createElement('div');
    section.className = 'flex flex-col gap-4';

    const label = document.createElement('label');
    label.htmlFor = 'profile-username';
    label.textContent = i18n.t('profile_username_label');
    label.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'flex gap-2';

    const input = document.createElement('input');
    input.id = 'profile-username';
    input.type = 'text';
    input.value = user.username ?? '';
    input.placeholder = i18n.t('profile_username_ph');
    input.maxLength = 20;
    input.spellcheck = false;
    input.className = [
      'flex-1 px-4 py-3',
      'bg-black/70 border-4 border-purple-800',
      'font-mono text-xs text-purple-100',
      'placeholder:text-purple-800',
      'focus:outline-none focus:border-purple-500',
      'focus:shadow-[0_0_12px_rgba(147,51,234,0.4)]',
      'transition-all duration-150 caret-purple-400',
    ].join(' ');

    const rules = document.createElement('p');
    rules.className = 'font-pixel text-[7px] text-purple-800 tracking-wide leading-relaxed';
    rules.textContent = i18n.t('profile_username_rules');

    const errorEl = document.createElement('p');
    errorEl.id = 'username-error';
    errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = this.mode === 'setup' ? i18n.t('profile_save_continue') : i18n.t('profile_save');
    saveBtn.dataset.defaultText = saveBtn.textContent;
    saveBtn.className = [
      'px-4 py-3 min-w-[90px]',
      'bg-purple-700 border-4 border-purple-400',
      'font-pixel text-[9px] text-purple-100 uppercase tracking-widest',
      'hover:bg-purple-600 hover:border-purple-300 hover:text-white',
      'hover:shadow-[0_0_20px_rgba(147,51,234,0.8)]',
      'active:translate-y-0.5',
      'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none',
      'transition-all duration-150 cursor-pointer focus:outline-none',
    ].join(' ');

    const charCount = document.createElement('p');
    charCount.className = 'font-pixel text-[7px] text-purple-800 text-right';
    charCount.textContent = `${input.value.length}/20`;

    input.addEventListener('input', () => {
      charCount.textContent = `${input.value.length}/20`;
      errorEl.textContent = '';
    });

    saveBtn.addEventListener('click', async () => {
      const username = input.value.trim();
      errorEl.textContent = '';

      const err = this.validateUsername(username);
      if (err) { errorEl.textContent = err; return; }

      saveBtn.disabled = true;
      saveBtn.textContent = i18n.t('profile_saving');

      try {
        const updated = await apiUpdateUsername(username);
        state.set('authUser', updated);
        const fresh = await apiGetMe();
        state.set('authUser', fresh);

        if (this.mode === 'setup') {
          this.router.navigate('/menu');
        } else {
          errorEl.className = 'font-pixel text-[8px] text-green-400 min-h-[1.2em]';
          errorEl.textContent = '✓ USERNAME SAVED';
          setTimeout(() => { errorEl.textContent = ''; }, 2000);
        }
      } catch (ex) {
        errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]';
        errorEl.textContent = `> ${ex instanceof Error ? ex.message.toUpperCase() : i18n.t('profile_save_failed')}`;
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = saveBtn.dataset.defaultText ?? i18n.t('profile_save');
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveBtn.click();
    });

    inputWrap.append(input, saveBtn);
    section.append(label, inputWrap, rules, charCount, errorEl);
    return section;
  }

  private validateUsername(username: string): string | null {
    if (!username) return '> USERNAME IS REQUIRED';
    if (username.length < 3)  return '> MIN 3 CHARACTERS';
    if (username.length > 20) return '> MAX 20 CHARACTERS';
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) return '> ONLY LETTERS, NUMBERS, _ AND -';
    return null;
  }

  private buildEmailSection(): HTMLDivElement {
    const user = state.get('authUser')!;

    const section = document.createElement('div');
    section.className = 'flex flex-col gap-4';

    const label = document.createElement('label');
    label.htmlFor = 'profile-email';
    label.textContent = i18n.t('profile_email_label');
    label.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';

    const inputWrap = document.createElement('div');
    inputWrap.className = 'flex gap-2';

    const input = document.createElement('input');
    input.id = 'profile-email';
    input.type = 'email';
    input.value = user.email ?? '';
    input.placeholder = i18n.t('auth_email_placeholder');
    input.className = [
      'flex-1 px-4 py-3',
      'bg-black/70 border-4 border-purple-800',
      'font-mono text-xs text-purple-100',
      'placeholder:text-purple-800',
      'focus:outline-none focus:border-purple-500',
      'focus:shadow-[0_0_12px_rgba(147,51,234,0.4)]',
      'transition-all duration-150 caret-purple-400',
    ].join(' ');

    const errorEl = document.createElement('p');
    errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = i18n.t('profile_save');
    saveBtn.dataset.defaultText = saveBtn.textContent;
    saveBtn.className = [
      'px-4 py-3 min-w-[90px]',
      'bg-purple-700 border-4 border-purple-400',
      'font-pixel text-[9px] text-purple-100 uppercase tracking-widest',
      'hover:bg-purple-600 hover:border-purple-300 hover:text-white',
      'hover:shadow-[0_0_20px_rgba(147,51,234,0.8)]',
      'active:translate-y-0.5',
      'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none',
      'transition-all duration-150 cursor-pointer focus:outline-none',
    ].join(' ');

    saveBtn.addEventListener('click', async () => {
      const email = input.value.trim();
      errorEl.textContent = '';

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errorEl.textContent = '> ' + i18n.t('profile_email_invalid');
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = i18n.t('profile_saving');

      try {
        const updated = await apiUpdateEmail(email);
        state.set('authUser', updated);
        errorEl.className = 'font-pixel text-[8px] text-green-400 min-h-[1.2em]';
        errorEl.textContent = '✓ ' + i18n.t('profile_email_saved');
        setTimeout(() => { errorEl.textContent = ''; errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]'; }, 2000);
      } catch (ex) {
        errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]';
        errorEl.textContent = `> ${ex instanceof Error ? ex.message.toUpperCase() : i18n.t('profile_save_failed')}`;
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = saveBtn.dataset.defaultText ?? i18n.t('profile_save');
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveBtn.click();
    });

    inputWrap.append(input, saveBtn);
    section.append(label, inputWrap, errorEl);
    return section;
  }

  private buildPasswordSection(): HTMLDivElement {
    const section = document.createElement('div');
    section.className = 'flex flex-col gap-4';

    const label = document.createElement('span');
    label.textContent = i18n.t('profile_password_label');
    label.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';

    const currentInput = document.createElement('input');
    currentInput.type = 'password';
    currentInput.placeholder = i18n.t('profile_password_current');
    currentInput.className = [
      'w-full px-4 py-3',
      'bg-black/70 border-4 border-purple-800',
      'font-mono text-xs text-purple-100',
      'placeholder:text-purple-800',
      'focus:outline-none focus:border-purple-500',
      'focus:shadow-[0_0_12px_rgba(147,51,234,0.4)]',
      'transition-all duration-150 caret-purple-400',
    ].join(' ');

    const newInput = document.createElement('input');
    newInput.type = 'password';
    newInput.placeholder = i18n.t('profile_password_new');
    newInput.className = currentInput.className;

    const confirmInput = document.createElement('input');
    confirmInput.type = 'password';
    confirmInput.placeholder = i18n.t('profile_password_confirm');
    confirmInput.className = currentInput.className;

    const rules = document.createElement('p');
    rules.className = 'font-pixel text-[7px] text-purple-800 tracking-wide';
    rules.textContent = i18n.t('profile_password_rules');

    const errorEl = document.createElement('p');
    errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]';

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = i18n.t('profile_password_save');
    saveBtn.dataset.defaultText = saveBtn.textContent;
    saveBtn.className = [
      'w-full py-3',
      'bg-purple-700 border-4 border-purple-400',
      'font-pixel text-[9px] text-purple-100 uppercase tracking-widest',
      'hover:bg-purple-600 hover:border-purple-300 hover:text-white',
      'hover:shadow-[0_0_20px_rgba(147,51,234,0.8)]',
      'active:translate-y-0.5',
      'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none',
      'transition-all duration-150 cursor-pointer focus:outline-none',
    ].join(' ');

    saveBtn.addEventListener('click', async () => {
      const current = currentInput.value;
      const newPw = newInput.value;
      const confirm = confirmInput.value;
      errorEl.textContent = '';
      errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]';

      if (!current) { errorEl.textContent = '> ' + i18n.t('profile_password_current_required'); return; }
      if (newPw.length < 8) { errorEl.textContent = '> ' + i18n.t('profile_password_min_length'); return; }
      if (newPw !== confirm) { errorEl.textContent = '> ' + i18n.t('profile_password_mismatch'); return; }

      saveBtn.disabled = true;
      saveBtn.textContent = i18n.t('profile_saving');

      try {
        await apiChangePassword(current, newPw);
        errorEl.className = 'font-pixel text-[8px] text-green-400 min-h-[1.2em]';
        errorEl.textContent = '✓ ' + i18n.t('profile_password_saved');
        currentInput.value = '';
        newInput.value = '';
        confirmInput.value = '';
        setTimeout(() => { errorEl.textContent = ''; errorEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em]'; }, 2000);
      } catch (ex) {
        errorEl.textContent = `> ${ex instanceof Error ? ex.message.toUpperCase() : i18n.t('profile_save_failed')}`;
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = saveBtn.dataset.defaultText ?? i18n.t('profile_password_save');
      }
    });

    confirmInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveBtn.click();
    });

    section.append(label, currentInput, newInput, confirmInput, rules, errorEl, saveBtn);
    return section;
  }

  private defaultAvatarSvg(): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#1F1135"/><circle cx="48" cy="36" r="18" fill="#4c1d95"/><ellipse cx="48" cy="72" rx="28" ry="16" fill="#4c1d95"/></svg>`;
    return `data:image/svg+xml;base64,${btoa(svg)}`;
  }

  private buildTwoFactorSection(): HTMLDivElement {
    const user = state.get('authUser');
    const isEnabled = !!(user?.two_fa_enabled);

    const section = document.createElement('div');
    section.className = 'border-4 border-purple-800 bg-[#120820] pixel-corners overflow-hidden';

    const header = document.createElement('div');
    header.className = [
      'px-4 py-2 bg-purple-900/40 border-b-2 border-purple-800',
      'font-pixel text-xs text-purple-500 uppercase tracking-widest',
    ].join(' ');
    header.textContent = i18n.t('tfa_section');
    section.appendChild(header);

    const statusRow = document.createElement('div');
    statusRow.className = [
      'flex items-center justify-between px-4 py-3',
      'border-b border-purple-800/50',
    ].join(' ');

    const statusLabel = document.createElement('span');
    statusLabel.className = `font-pixel text-xs tracking-widest ${isEnabled ? 'text-green-400' : 'text-red-400'}`;
    statusLabel.textContent = i18n.t(isEnabled ? 'tfa_enabled' : 'tfa_disabled');
    statusRow.appendChild(statusLabel);

    const actionBtn = new Button({
      text: i18n.t(isEnabled ? 'tfa_disable' : 'tfa_enable'),
      variant: isEnabled ? 'secondary' : 'primary',
      onClick: () => {
        const panel = section.querySelector('.tfa-panel') as HTMLDivElement | null;
        if (panel) {
          panel.remove();
        } else {
          section.appendChild(
            isEnabled
              ? this.buildDisableTFAPanel(section, statusLabel)
              : this.buildEnableTFAPanel(section, statusLabel)
          );
        }
      },
    });
    statusRow.appendChild(actionBtn.render());
    section.appendChild(statusRow);

    return section;
  }

  private buildEnableTFAPanel(
    section: HTMLDivElement,
    statusLabel: HTMLElement
  ): HTMLDivElement {
    const panel = document.createElement('div');
    panel.className = 'tfa-panel flex flex-col gap-4 px-4 py-4 border-t-2 border-purple-800/50';

    const loadingEl = document.createElement('p');
    loadingEl.className = 'font-pixel text-xs text-purple-500 text-center animate-pulse';
    loadingEl.textContent = i18n.t('auth_loading');
    panel.appendChild(loadingEl);

    api2FASetup().then(({ qrCode }) => {
      panel.innerHTML = '';

      const title = document.createElement('p');
      title.className = 'font-pixel text-xs text-purple-300 tracking-widest text-center uppercase';
      title.textContent = i18n.t('tfa_setup_title');
      panel.appendChild(title);

      const desc = document.createElement('p');
      desc.className = 'font-mono text-xs text-purple-500 text-center leading-relaxed';
      desc.textContent = i18n.t('tfa_setup_desc');
      panel.appendChild(desc);

      const qrImg = document.createElement('img');
      qrImg.src = qrCode;
      qrImg.alt = 'QR Code';
      qrImg.className = 'w-44 h-44 mx-auto border-4 border-purple-700 bg-white p-1';
      panel.appendChild(qrImg);

      panel.appendChild(this.buildCodeForm(
        async (code, errEl, btn) => {
          await api2FAVerify(code);
          statusLabel.textContent = i18n.t('tfa_enabled');
          statusLabel.className = 'font-pixel text-xs tracking-widest text-green-400';
          const user = state.get('authUser');
          if (user) state.set('authUser', { ...user, two_fa_enabled: 1 });
          const success = document.createElement('p');
          success.className = 'font-pixel text-xs text-green-400 text-center';
          success.textContent = i18n.t('tfa_success_on');
          panel.innerHTML = '';
          panel.appendChild(success);
          setTimeout(() => panel.remove(), 2000);
          void [errEl, btn];
        },
        i18n.t('tfa_verify')
      ));
    }).catch(() => {
      loadingEl.textContent = 'ERROR \u2014 Could not load QR code.';
      loadingEl.className = 'font-pixel text-xs text-red-400 text-center';
    });

    return panel;
  }

  private buildDisableTFAPanel(
    section: HTMLDivElement,
    statusLabel: HTMLElement
  ): HTMLDivElement {
    const panel = document.createElement('div');
    panel.className = 'tfa-panel flex flex-col gap-4 px-4 py-4 border-t-2 border-purple-800/50';

    const desc = document.createElement('p');
    desc.className = 'font-mono text-xs text-purple-500 text-center';
    desc.textContent = i18n.t('tfa_prompt_desc');
    panel.appendChild(desc);

    panel.appendChild(this.buildCodeForm(
      async (code, errEl, btn) => {
        await api2FADisable(code);
        statusLabel.textContent = i18n.t('tfa_disabled');
        statusLabel.className = 'font-pixel text-xs tracking-widest text-red-400';
        const user = state.get('authUser');
        if (user) state.set('authUser', { ...user, two_fa_enabled: 0 });
        const success = document.createElement('p');
        success.className = 'font-pixel text-xs text-green-400 text-center';
        success.textContent = i18n.t('tfa_success_off');
        panel.innerHTML = '';
        panel.appendChild(success);
        void [errEl, btn, section];
        setTimeout(() => panel.remove(), 2000);
      },
      i18n.t('tfa_confirm_disable')
    ));

    return panel;
  }

  private buildCodeForm(
    onSubmit: (code: string, errEl: HTMLParagraphElement, btn: HTMLButtonElement) => Promise<void>,
    btnText: string
  ): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-3';

    const codeInput = document.createElement('input');
    codeInput.type = 'text';
    codeInput.inputMode = 'numeric';
    codeInput.maxLength = 6;
    codeInput.placeholder = i18n.t('tfa_code_ph');
    codeInput.autocomplete = 'one-time-code';
    codeInput.className = [
      'w-full px-4 py-3 bg-black/70 border-4 border-purple-700',
      'font-pixel text-xl text-purple-100 text-center tracking-[0.5em]',
      'placeholder:text-purple-800 focus:outline-none focus:border-purple-400',
      'transition-all duration-150 caret-purple-400',
    ].join(' ');
    codeInput.addEventListener('input', () => {
      codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
    });
    wrap.appendChild(codeInput);

    const errEl = document.createElement('p');
    errEl.className = 'font-pixel text-[8px] text-red-400 min-h-[1em] text-center';
    wrap.appendChild(errEl);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = btnText;
    btn.className = [
      'w-full py-2 bg-purple-700 border-4 border-purple-400',
      'font-pixel text-xs text-purple-100 uppercase tracking-widest',
      'hover:bg-purple-600 hover:border-purple-300',
      'disabled:opacity-40 disabled:cursor-not-allowed',
      'transition-all duration-150 cursor-pointer focus:outline-none',
    ].join(' ');

    btn.addEventListener('click', async () => {
      const code = codeInput.value.trim();
      if (code.length !== 6) {
        errEl.textContent = '> ENTER 6-DIGIT CODE';
        return;
      }
      errEl.textContent = '';
      btn.disabled = true;
      btn.textContent = i18n.t('tfa_loading');
      try {
        await onSubmit(code, errEl, btn);
      } catch {
        errEl.textContent = `> ${i18n.t('tfa_error').toUpperCase()}`;
        codeInput.value = '';
        codeInput.focus();
        btn.disabled = false;
        btn.textContent = btnText;
      }
    });

    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') btn.click();
    });

    wrap.appendChild(btn);
    setTimeout(() => codeInput.focus(), 50);
    return wrap;
  }
}
