import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { apiLogin, apiRegister, apiGetMe, redirectToGoogle, api2FAAuthenticate, setToken } from '../utils/api.js';
import { i18n, type Locale } from '../core/i18n.js';

type Tab = 'login' | 'register' | 'twofa';

export class AuthScreen {
  private router: Router;
  private element: HTMLDivElement;
  private currentTab: Tab = 'login';
  private isLoading = false;
  private twoFATempToken: string | null = null;
  private _unsubI18n: (() => void) | null = null;
  private _container: HTMLElement | null = null;

  constructor(router: Router) {
    this.router = router;
    this.element = document.createElement('div');
  }

  mount(container: HTMLElement): void {
    this._unsubI18n?.();
    this._unsubI18n = null;
    this._container = container;
    this.currentTab = 'login';
    this.twoFATempToken = null;
    this.element.innerHTML = '';
    this.element.className = [
      'relative', 'w-full', 'h-full',
      'flex', 'flex-col', 'items-center', 'justify-center',
      'overflow-hidden', 'bg-[#1F1135]',
    ].join(' ');

    const overlay = document.createElement('div');
    overlay.className = 'absolute inset-0 pointer-events-none scanlines opacity-40';
    this.element.appendChild(overlay);

    const card = document.createElement('div');
    card.className = [
      'relative z-10',
      'w-full max-w-md',
      'px-6 py-8',
      'border-4 border-purple-600',
      'bg-black/60',
      'shadow-[0_0_40px_rgba(147,51,234,0.4)]',
    ].join(' ');

    const logo = document.createElement('div');
    logo.className = 'text-center mb-6';
    logo.innerHTML = `
      <h1 class="font-pixel text-purple-400 text-lg leading-tight tracking-widest glitch"
          data-text="PONG">PONG</h1>
      <p class="font-pixel text-purple-600 text-[8px] mt-1 tracking-[0.4em]">FT_TRANSCENDENCE</p>
    `;
    card.appendChild(logo);

    const tabBar = document.createElement('div');
    tabBar.className = 'flex mb-6 border-b-4 border-purple-800';
    tabBar.id = 'auth-tabs';

    const tabs: { id: Tab; label: string }[] = [
      { id: 'login',    label: i18n.t('auth_login') },
      { id: 'register', label: i18n.t('auth_register') },
    ];
    tabs.forEach(({ id, label }) => {
      const btn = document.createElement('button');
      btn.dataset.tab = id;
      btn.textContent = label;
      btn.className = this.tabClass(id);
      btn.addEventListener('click', () => this.switchTab(id));
      tabBar.appendChild(btn);
    });
    card.appendChild(tabBar);

    const formContainer = document.createElement('div');
    formContainer.id = 'auth-form-container';
    card.appendChild(formContainer);

    const divider = document.createElement('div');
    divider.className = 'flex items-center my-5 gap-3';
    divider.innerHTML = `
      <div class="flex-1 h-px bg-purple-800"></div>
      <span class="font-pixel text-purple-600 text-[8px]">OR</span>
      <div class="flex-1 h-px bg-purple-800"></div>
    `;
    card.appendChild(divider);

    const googleBtn = document.createElement('button');
    googleBtn.className = [
      'w-full py-3 px-4',
      'border-4 border-purple-700 bg-transparent',
      'font-pixel text-[9px] text-purple-300 uppercase tracking-widest',
      'flex items-center justify-center gap-3',
      'hover:bg-purple-900/40 hover:border-purple-500 hover:text-purple-100',
      'hover:shadow-[0_0_12px_rgba(147,51,234,0.5)]',
      'transition-all duration-150',
      'cursor-pointer focus:outline-none',
    ].join(' ');
    googleBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
      ${i18n.t('auth_google')}
    `;
    googleBtn.addEventListener('click', () => redirectToGoogle());
    card.appendChild(googleBtn);

    this.element.appendChild(card);
    container.appendChild(this.element);

    this.renderForm(formContainer);

    this.handleGoogleCallback();

    this._unsubI18n = i18n.on(() => {
      if (this._container) this.mount(this._container);
    });
  }

  unmount(): void {
    this._unsubI18n?.();
    this._unsubI18n = null;
    this.element.innerHTML = '';
  }

  private switchTab(tab: Tab): void {
    this.currentTab = tab;
    const tabBar = this.element.querySelector('#auth-tabs');
    tabBar?.querySelectorAll('button').forEach((btn) => {
      const btnEl = btn as HTMLButtonElement;
      btnEl.className = this.tabClass(btnEl.dataset.tab as Tab);
    });
    const formContainer = this.element.querySelector('#auth-form-container') as HTMLDivElement | null;
    if (formContainer) this.renderForm(formContainer);
  }

  private tabClass(tab: Tab): string {
    const active = this.currentTab === tab;
    return [
      'flex-1 py-2 px-4',
      'font-pixel text-[9px] uppercase tracking-widest',
      'transition-all duration-150 cursor-pointer focus:outline-none',
      active
        ? 'text-purple-200 border-b-4 border-purple-400 bg-purple-900/30 -mb-1'
        : 'text-purple-600 border-b-4 border-transparent hover:text-purple-400',
    ].join(' ');
  }

  private renderForm(container: HTMLDivElement): void {
    container.innerHTML = '';
    if (this.currentTab === 'login') {
      container.appendChild(this.buildLoginForm());
    } else if (this.currentTab === 'twofa') {
      container.appendChild(this.buildTwoFAForm());
    } else {
      container.appendChild(this.buildRegisterForm());
    }
  }

  private buildLoginForm(): HTMLFormElement {
    const form = document.createElement('form');
    form.className = 'flex flex-col gap-4';
    form.noValidate = true;

    const email    = this.buildInput('email', i18n.t('auth_email'), 'email', i18n.t('auth_email_placeholder'));
    const password = this.buildInput('password', i18n.t('auth_password'), 'password', i18n.t('auth_pass_placeholder'));
    const errorEl  = this.buildError();
    const submitBtn = this.buildSubmitBtn(i18n.t('auth_login'));

    form.append(email.wrapper, password.wrapper, errorEl, submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.isLoading) return;

      const emailVal = email.input.value.trim();
      const passVal  = password.input.value;

      errorEl.textContent = '';
      const err = this.validateLogin(emailVal, passVal);
      if (err) { errorEl.textContent = err; return; }

      this.setLoading(submitBtn, true);
      try {
        const res = await apiLogin(emailVal, passVal);
        if (res.requires2FA && res.tempToken) {
          this.twoFATempToken = res.tempToken;
          const formContainer = this.element.querySelector('#auth-form-container') as HTMLDivElement | null;
          if (formContainer) {
            this.currentTab = 'twofa';
            this.renderForm(formContainer);
          }
        } else {
          await this.onAuthSuccess();
        }
      } catch (ex: unknown) {
        errorEl.textContent = (ex instanceof Error ? ex.message : i18n.t('auth_login_fail'));
      } finally {
        this.setLoading(submitBtn, false);
      }
    });

    return form;
  }

  private buildTwoFAForm(): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    const titleEl = document.createElement('div');
    titleEl.className = 'text-center';
    const icon = document.createElement('div');
    icon.className = 'font-pixel text-3xl text-purple-300 mb-2';
    icon.textContent = '🔒';
    const title = document.createElement('p');
    title.className = 'font-pixel text-xs text-purple-200 tracking-widest uppercase';
    title.textContent = i18n.t('tfa_prompt_title');
    const desc = document.createElement('p');
    desc.className = 'font-mono text-xs text-purple-500 mt-2 leading-relaxed';
    desc.textContent = i18n.t('tfa_prompt_desc');
    titleEl.append(icon, title, desc);
    wrap.appendChild(titleEl);

    const codeWrap = document.createElement('div');
    codeWrap.className = 'flex flex-col gap-1';
    const codeLbl = document.createElement('label');
    codeLbl.className = 'font-pixel text-[8px] text-purple-500 tracking-widest text-center';
    codeLbl.textContent = '6-DIGIT CODE';
    const codeInput = document.createElement('input');
    codeInput.type = 'text';
    codeInput.inputMode = 'numeric';
    codeInput.maxLength = 6;
    codeInput.placeholder = i18n.t('tfa_code_ph');
    codeInput.autocomplete = 'one-time-code';
    codeInput.className = [
      'w-full px-4 py-4',
      'bg-black/70 border-4 border-purple-700',
      'font-pixel text-2xl text-purple-100 text-center tracking-[0.5em]',
      'placeholder:text-purple-800',
      'focus:outline-none focus:border-purple-400',
      'focus:shadow-[0_0_12px_rgba(147,51,234,0.4)]',
      'transition-all duration-150',
      'caret-purple-400',
    ].join(' ');
    codeInput.addEventListener('input', () => {
      codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
    });
    codeWrap.append(codeLbl, codeInput);
    wrap.appendChild(codeWrap);

    const errorEl = this.buildError();
    wrap.appendChild(errorEl);

    const verifyBtn = this.buildSubmitBtn(i18n.t('tfa_authenticate'));
    verifyBtn.type = 'button';
    verifyBtn.addEventListener('click', async () => {
      if (this.isLoading) return;
      const code = codeInput.value.trim();
      if (code.length !== 6) {
        errorEl.textContent = '> ENTER 6-DIGIT CODE';
        return;
      }
      errorEl.textContent = '';
      this.setLoading(verifyBtn, true, i18n.t('tfa_loading'));
      try {
        await api2FAAuthenticate(this.twoFATempToken!, code);
        this.twoFATempToken = null;
        await this.onAuthSuccess();
      } catch {
        errorEl.textContent = `> ${i18n.t('tfa_error').toUpperCase()}`;
        codeInput.value = '';
        codeInput.focus();
      } finally {
        this.setLoading(verifyBtn, false);
      }
    });
    codeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') verifyBtn.click();
    });
    wrap.appendChild(verifyBtn);

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.textContent = i18n.t('tfa_back');
    backBtn.className = [
      'font-pixel text-[8px] text-purple-600',
      'hover:text-purple-400 transition-colors',
      'cursor-pointer focus:outline-none mt-1 text-center',
    ].join(' ');
    backBtn.addEventListener('click', () => {
      this.twoFATempToken = null;
      this.currentTab = 'login';
      const formContainer = this.element.querySelector('#auth-form-container') as HTMLDivElement | null;
      if (formContainer) this.renderForm(formContainer);
    });
    wrap.appendChild(backBtn);

    setTimeout(() => codeInput.focus(), 50);
    return wrap;
  }

  private buildRegisterForm(): HTMLFormElement {
    const form = document.createElement('form');
    form.className = 'flex flex-col gap-4';
    form.noValidate = true;

    const email    = this.buildInput('email', i18n.t('auth_email'), 'email', i18n.t('auth_email_placeholder'));
    const password = this.buildInput('password', i18n.t('auth_password'), 'password', 'min 8 chars');
    const confirm  = this.buildInput('confirm', `${i18n.t('auth_password')} ×2`, 'password', i18n.t('auth_pass_placeholder'));
    const errorEl  = this.buildError();
    const submitBtn = this.buildSubmitBtn(i18n.t('auth_register'));

    form.append(email.wrapper, password.wrapper, confirm.wrapper, errorEl, submitBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.isLoading) return;

      const emailVal   = email.input.value.trim();
      const passVal    = password.input.value;
      const confirmVal = confirm.input.value;

      errorEl.textContent = '';
      const err = this.validateRegister(emailVal, passVal, confirmVal);
      if (err) { errorEl.textContent = err; return; }

      this.setLoading(submitBtn, true);
      try {
        await apiRegister(emailVal, passVal);
        await this.onAuthSuccess();
      } catch (ex: unknown) {
        errorEl.textContent = (ex instanceof Error ? ex.message : i18n.t('auth_reg_fail'));
      } finally {
        this.setLoading(submitBtn, false);
      }
    });

    return form;
  }

  private async onAuthSuccess(): Promise<void> {
    const user = await apiGetMe();
    state.set('authUser', user);
    if (user.language && user.language !== i18n.locale) {
      i18n.setLocale(user.language as Locale);
    }
    this.router.navigate(user.username ? '/menu' : '/profile');
  }

  private handleGoogleCallback(): void {
    const params      = new URLSearchParams(window.location.search);
    const token       = params.get('token');
    const requires2FA = params.get('requires2FA');
    const tempToken   = params.get('tempToken');

    if (token) {
      setToken(token);
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      this.onAuthSuccess().catch(() => {});
      return;
    }

    if (requires2FA === 'true' && tempToken) {
      this.twoFATempToken = tempToken;
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      this.currentTab = 'twofa';
      const formContainer = this.element.querySelector('#auth-form-container') as HTMLDivElement | null;
      if (formContainer) this.renderForm(formContainer);
    }
  }

  private validateLogin(email: string, pass: string): string | null {
    if (!email) return '> EMAIL IS REQUIRED';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '> INVALID EMAIL FORMAT';
    if (!pass) return '> PASSWORD IS REQUIRED';
    if (pass.length < 8) return '> PASSWORD MIN 8 CHARS';
    return null;
  }

  private validateRegister(email: string, pass: string, confirm: string): string | null {
    const base = this.validateLogin(email, pass);
    if (base) return base;
    if (confirm !== pass) return '> PASSWORDS DO NOT MATCH';
    return null;
  }

  private buildInput(
    name: string,
    label: string,
    type: string,
    placeholder: string
  ): { wrapper: HTMLDivElement; input: HTMLInputElement } {
    const wrapper = document.createElement('div');
    wrapper.className = 'flex flex-col gap-1';

    const lbl = document.createElement('label');
    lbl.htmlFor = `auth-${name}`;
    lbl.textContent = label;
    lbl.className = 'font-pixel text-[8px] text-purple-500 tracking-widest';

    const input = document.createElement('input');
    input.id = `auth-${name}`;
    input.name = name;
    input.type = type;
    input.placeholder = placeholder;
    input.autocomplete = type === 'password' ? 'current-password' : 'email';
    input.className = [
      'w-full px-4 py-3',
      'bg-black/70 border-4 border-purple-800',
      'font-mono text-xs text-purple-100',
      'placeholder:text-purple-800',
      'focus:outline-none focus:border-purple-500',
      'focus:shadow-[0_0_12px_rgba(147,51,234,0.4)]',
      'transition-all duration-150',
      'caret-purple-400',
    ].join(' ');

    wrapper.append(lbl, input);
    return { wrapper, input };
  }

  private buildError(): HTMLParagraphElement {
    const p = document.createElement('p');
    p.className = 'font-pixel text-[8px] text-red-400 min-h-[1.2em] tracking-wide';
    return p;
  }

  private buildSubmitBtn(text: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.textContent = text;
    btn.dataset.defaultText = text;
    btn.className = [
      'w-full py-3 mt-1',
      'bg-purple-700 border-4 border-purple-400',
      'font-pixel text-xs text-purple-100 uppercase tracking-widest',
      'hover:bg-purple-600 hover:border-purple-300 hover:text-white',
      'hover:shadow-[0_0_20px_rgba(147,51,234,0.8)]',
      'active:translate-y-0.5',
      'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none',
      'transition-all duration-150 cursor-pointer focus:outline-none',
    ].join(' ');
    return btn;
  }

  private setLoading(btn: HTMLButtonElement, loading: boolean, loadingText?: string): void {
    this.isLoading = loading;
    btn.disabled = loading;
    btn.textContent = loading ? (loadingText ?? i18n.t('auth_loading')) : (btn.dataset.defaultText ?? '');
  }
}
