import { Router } from './core/Router.js';
import { state } from './core/StateManager.js';
import { MenuScreen } from './screens/MenuScreen.js';
import { GameScreen } from './screens/GameScreen.js';
import { TournamentScreen, TournamentBracketScreen } from './screens/TournamentScreen.js';
import { SettingsScreen } from './screens/SettingsScreen.js';
import { AuthScreen } from './screens/AuthScreen.js';
import { ProfileScreen } from './screens/ProfileScreen.js';
import { ChatScreen } from './screens/ChatScreen.js';
import { isLoggedIn, apiGetMe, clearToken, apiGetUnreadCount } from './utils/api.js';
import { ChatService } from './utils/ChatService.js';
import { i18n } from './core/i18n.js';
import type { Locale } from './core/i18n.js';

async function boot(): Promise<void> {
  state.loadSettings();

  const rootEl = document.getElementById('app-root');
  if (!rootEl) {
    console.error('[ft_transcendence] #app-root element not found!');
    return;
  }
  const root = rootEl;

  applySettings(root);
  state.on('settings', () => applySettings(root));

  const { consumeGoogleToken } = await import('./utils/api.js');
  consumeGoogleToken();

  if (isLoggedIn()) {
    try {
      const user = await apiGetMe();
      state.set('authUser', user);
      // Kullanıcının kayıtlı dilini uygula
      if (user.language && user.language !== i18n.locale) {
        i18n.setLocale(user.language as Locale);
      }
    } catch {
      clearToken();
    }
  }

  const router = new Router();

  const authScreen        = new AuthScreen(router);
  const profileScreen     = new ProfileScreen(router);
  const menuScreen        = new MenuScreen(router);
  const gameScreen        = new GameScreen(router);
  const tournamentScreen  = new TournamentScreen(router);
  const bracketScreen     = new TournamentBracketScreen(router);
  const settingsScreen    = new SettingsScreen(router);
  const chatScreen        = new ChatScreen(router);

  let activeUnmount: (() => void) | null = null;

  function show(
    screen: {
      mount: (c: HTMLElement) => void;
      unmount: () => void;
    }
  ): void {
    activeUnmount?.();
    root.innerHTML = '';
    screen.mount(root);
    activeUnmount = () => screen.unmount();
  }

  function requireAuth(then: () => void, allowWithoutUsername = false): void {
    const user = state.get('authUser');
    if (!user) {
      router.navigate('/auth');
      return;
    }
    if (!allowWithoutUsername && !user.username) {
      router.navigate('/profile');
      return;
    }
    then();
  }

  router
    .register('/auth', () => {
      const user = state.get('authUser');
      if (user) {
        router.navigate(user.username ? '/menu' : '/profile');
        return;
      }
      show(authScreen);
    })
    .register('/profile', () => {
      requireAuth(() => {
        const user = state.get('authUser')!;
        profileScreen.setMode(user.username ? 'edit' : 'setup');
        show(profileScreen);
      }, true);
    })
    .register('/menu', () => requireAuth(() => show(menuScreen)))
    .register('/game', () => requireAuth(() => {
      if (!state.get('gameMode')) {
        router.navigate('/menu');
        return;
      }
      show(gameScreen);
    }))
    .register('/tournament', () => requireAuth(() => show(tournamentScreen)))
    .register('/tournament/bracket', () => requireAuth(() => {
      if (!state.get('tournament').started) {
        router.navigate('/tournament');
        return;
      }
      show(bracketScreen);
    }))
    .register('/settings', () => requireAuth(() => show(settingsScreen)))
    .register('/chat',     () => requireAuth(() => show(chatScreen)))
    .onNotFound(() => {
      const user = state.get('authUser');
      if (!user) { router.navigate('/auth'); return; }
      router.navigate(user.username ? '/menu' : '/profile');
    });

  router.start();

  // Global ChatService bağlantısı — menüdeyken de mesaj bildirimi çalışsın
  if (isLoggedIn()) {
    ChatService.connect();
    ChatService.on('message', () => {
      apiGetUnreadCount().then(({ count }) => {
        state.set('unreadCount', count);
      }).catch(() => {});
    });
  }
  state.on('authUser', (user) => {
    if (user) {
      ChatService.connect();
    } else {
      ChatService.disconnect();
      state.set('unreadCount', 0);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key?.toLowerCase() === 'f') {
      if (!['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName ?? '')) {
        toggleFullscreen();
      }
    }
  });
}

function applySettings(root: HTMLElement): void {
  const s = state.get('settings');
  root.classList.toggle('scanlines', s.scanlines);
  root.classList.toggle('crt-screen', s.crtEffect);
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  } else {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot().catch(console.error));
} else {
  boot().catch(console.error);
}
