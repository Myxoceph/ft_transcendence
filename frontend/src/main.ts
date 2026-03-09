import { Router } from './core/Router.js';
import { state } from './core/StateManager.js';
import { MenuScreen } from './screens/MenuScreen.js';
import { GameScreen } from './screens/GameScreen.js';
import { TournamentOnlineScreen } from './screens/TournamentOnlineScreen.js';
import { SettingsScreen } from './screens/SettingsScreen.js';
import { AuthScreen } from './screens/AuthScreen.js';
import { ProfileScreen } from './screens/ProfileScreen.js';
import { ChatScreen } from './screens/ChatScreen.js';
import { isLoggedIn, apiGetMe, clearToken, apiGetUnreadCount, apiGetFriendRequests } from './utils/api.js';
import { ChatService } from './utils/ChatService.js';
import type { GameInviteEvent, GameInviteStartEvent, GameInviteDeclinedEvent, TournamentInviteEvent, TournamentMatchReadyEvent } from './utils/ChatService.js';
import { i18n } from './core/i18n.js';
import type { Locale } from './core/i18n.js';
import { escapeHtml } from './utils/dom.js';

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
      if (user.language && user.language !== i18n.locale) {
        i18n.setLocale(user.language as Locale);
      }
    } catch {
      clearToken();
    }
  }

  const router = new Router();

  const authScreen              = new AuthScreen(router);
  const profileScreen           = new ProfileScreen(router);
  const menuScreen              = new MenuScreen(router);
  const gameScreen              = new GameScreen(router);
  const tournamentOnlineScreen  = new TournamentOnlineScreen(router);
  const settingsScreen          = new SettingsScreen(router);
  const chatScreen              = new ChatScreen(router);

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
      router.navigate('/edit-profile');
      return;
    }
    then();
  }

  router
    .register('/auth', () => {
      const user = state.get('authUser');
      if (user) {
        router.navigate(user.username ? '/menu' : '/edit-profile');
        return;
      }
      show(authScreen);
    })
    .register('/edit-profile', () => {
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
    .register('/tournament', () => requireAuth(() => router.navigate('/tournament/online')))
    .register('/tournament/online', () => requireAuth(() => show(tournamentOnlineScreen)))
    .register('/settings', () => requireAuth(() => show(settingsScreen)))
    .register('/profile',  () => requireAuth(() => show(chatScreen)))
    .onNotFound(() => {
      const user = state.get('authUser');
      if (!user) { router.navigate('/auth'); return; }
      router.navigate(user.username ? '/menu' : '/edit-profile');
    });

  router.start();

  let inviteListenersRegistered = false;

  function setupInviteListeners(): void {
    if (inviteListenersRegistered) return;
    inviteListenersRegistered = true;

    ChatService.on('message', () => {
      apiGetUnreadCount().then(({ count }) => {
        state.set('unreadCount', count);
      }).catch(() => {});
    });

    ChatService.on<import('./utils/ChatService.js').FriendEvent>('friend:request', () => {
      apiGetFriendRequests().then(({ incoming }) => {
        state.set('pendingRequestCount', incoming.length);
      }).catch(() => {});
      showFriendRequestToast();
    });

    ChatService.on<import('./utils/ChatService.js').FriendEvent>('friend:accepted', () => {
      state.set('friendsVersion', (state.get('friendsVersion') ?? 0) + 1);
    });

    ChatService.on<GameInviteEvent>('game_invite', (data) => {
      showInviteToast(data.from_id, data.from_username);
    });

    ChatService.on<GameInviteStartEvent>('game_invite_start', (data) => {
      dismissInviteToast();
      state.set('inviteRoomId', data.roomId);
      state.set('gameMode', 'online');
      if (router.getCurrentPath() === '/game') {
        window.dispatchEvent(new CustomEvent('pong:online:inviteRestart', { detail: { roomId: data.roomId } }));
      } else {
        router.navigate('/game');
      }
    });

    ChatService.on<GameInviteDeclinedEvent>('game_invite_declined', (data) => {
      showDeclineToast(data.from_username);
    });

    ChatService.on('pong_leave', () => {
      window.dispatchEvent(new CustomEvent('pong:online:opponentLeft'));
    });

    ChatService.on('pong_rematch_request', () => {
      window.dispatchEvent(new CustomEvent('pong:online:rematchRequested'));
    });


    ChatService.on<TournamentInviteEvent>('tournament_invite', (data) => {
      state.set('pendingTournamentInvite', {
        tournamentId:   data.tournamentId,
        fromId:         data.fromId,
        fromUsername:   data.fromUsername,
        tournamentName: data.tournamentName,
        size:           data.size,
      });
      showTournamentInviteToast(data);
    });

    ChatService.on<TournamentMatchReadyEvent>('tournament_match_ready', (data) => {
      state.set('tournamentMatch', {
        tournamentId: data.tournamentId,
        matchId:      data.matchId,
        roomId:       data.roomId,
        opponentId:   data.opponentId,
        opponentName: data.opponentName,
      });

      if (router.getCurrentPath() !== '/tournament/online') {
        router.navigate('/tournament/online');
      }
    });

    ChatService.on('tournament_bracket_update', (data: any) => {
      const incoming = (data as any).tournament;
      const current = state.get('onlineTournament');
      if (!current || incoming?.id === current.id) {
        state.set('onlineTournament', incoming);
        const path = router.getCurrentPath();
        if (path !== '/tournament/online' && path !== '/game') {
          router.navigate('/tournament/online');
        }
      }
    });

    ChatService.on('tournament_finished', (data: any) => {
      const t = state.get('onlineTournament');
      if (t && (data as any).tournamentId === t.id) state.set('onlineTournament', { ...t, finished: true, champion: (data as any).champion, championUsername: (data as any).championUsername, status: 'finished' });
    });

    window.addEventListener('pong:ws:tournament_bracket_update', (e: Event) => {
      const data = (e as CustomEvent).detail;
      state.set('onlineTournament', data.tournament);
    });

    window.addEventListener('pong:ws:tournament_finished', (e: Event) => {
      const data = (e as CustomEvent).detail;
      const t = state.get('onlineTournament');
      if (t && (data.tournamentId == null || data.tournamentId === t.id)) {
        state.set('onlineTournament', { ...t, finished: true, champion: data.champion, championUsername: data.championUsername, status: 'finished' });
        showTournamentChampionToast(data.championUsername);
      }
    });

    window.addEventListener('pong:ws:tournament_match_ready', (e: Event) => {
      const data = (e as CustomEvent).detail;
      state.set('tournamentMatch', {
        tournamentId: data.tournamentId,
        matchId:      data.matchId,
        roomId:       data.roomId,
        opponentId:   data.opponentId,
        opponentName: data.opponentName,
      });
    });

    window.addEventListener('pong:ws:tournament_cancelled', () => {
      state.set('onlineTournament', null);
    });

    window.addEventListener('pong:game:cleanup', () => {
      ChatService.connect();
    });

    ChatService.on('tournament_started', () => {
      if (router.getCurrentPath() !== '/tournament/online') {
        router.navigate('/tournament/online');
      }
    });

    ChatService.on('tournament_invite_accepted_self', (data: any) => {
      state.set('onlineTournament', (data as any).tournament);
      if (router.getCurrentPath() !== '/tournament/online') {
        router.navigate('/tournament/online');
      }
    });
  }

  if (isLoggedIn()) {
    ChatService.connect();
    setupInviteListeners();
    apiGetFriendRequests().then(({ incoming }) => state.set('pendingRequestCount', incoming.length)).catch(() => {});
  }
  state.on('authUser', (user) => {
    if (user) {
      ChatService.connect();
      setupInviteListeners();
      apiGetFriendRequests().then(({ incoming }) => state.set('pendingRequestCount', incoming.length)).catch(() => {});
    } else {
      ChatService.disconnect();
      state.set('unreadCount', 0);
      state.set('pendingRequestCount', 0);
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

let _inviteToast: HTMLDivElement | null = null;
let _inviteTimer: ReturnType<typeof setTimeout> | null = null;

function dismissInviteToast(): void {
  if (_inviteTimer) { clearTimeout(_inviteTimer); _inviteTimer = null; }
  _inviteToast?.remove();
  _inviteToast = null;
}

function showInviteToast(fromId: number, fromUsername: string): void {
  dismissInviteToast();

  const toast = document.createElement('div');
  toast.className = [
    'fixed bottom-6 right-6 z-[9999]',
    'flex flex-col gap-3',
    'bg-[#1a0d2e] border-4 border-purple-500',
    'shadow-[0_0_30px_rgba(147,51,234,0.6)]',
    'p-4 w-72',
  ].join(' ');

  const header = document.createElement('div');
  header.className = 'font-pixel text-[8px] text-purple-500 tracking-widest uppercase mb-1';
  header.textContent = i18n.t('invite_pong_title');
  toast.appendChild(header);

  const msg = document.createElement('div');
  msg.className = 'font-pixel text-[10px] text-purple-200 tracking-wide';
  msg.textContent = `${fromUsername.toUpperCase()} ${i18n.t('invite_wants_play')}`;
  toast.appendChild(msg);

  const btnRow = document.createElement('div');
  btnRow.className = 'flex gap-2 mt-1';

  const acceptBtn = document.createElement('button');
  acceptBtn.className = [
    'flex-1 py-2 font-pixel text-[8px]',
    'bg-purple-700 border-2 border-purple-400',
    'text-purple-100 hover:bg-purple-600',
    'transition-colors focus:outline-none cursor-pointer',
  ].join(' ');
  acceptBtn.textContent = i18n.t('invite_accept');
  acceptBtn.addEventListener('click', () => {
    ChatService.sendGameInviteAccept(fromId);
    dismissInviteToast();
  });

  const declineBtn = document.createElement('button');
  declineBtn.className = [
    'flex-1 py-2 font-pixel text-[8px]',
    'bg-transparent border-2 border-purple-800',
    'text-purple-600 hover:border-purple-600 hover:text-purple-400',
    'transition-colors focus:outline-none cursor-pointer',
  ].join(' ');
  declineBtn.textContent = i18n.t('invite_decline');
  declineBtn.addEventListener('click', () => {
    ChatService.sendGameInviteDecline(fromId);
    dismissInviteToast();
  });

  btnRow.append(acceptBtn, declineBtn);
  toast.appendChild(btnRow);

  const progress = document.createElement('div');
  progress.className = 'h-0.5 bg-purple-800 mt-1 overflow-hidden';
  const bar = document.createElement('div');
  bar.className = 'h-full bg-purple-500';
  bar.style.width = '100%';
  bar.style.transition = 'width 30s linear';
  progress.appendChild(bar);
  toast.appendChild(progress);

  document.body.appendChild(toast);
  _inviteToast = toast;

  requestAnimationFrame(() => { bar.style.width = '0%'; });

  _inviteTimer = setTimeout(() => {
    ChatService.sendGameInviteDecline(fromId);
    dismissInviteToast();
  }, 30000);
}

function showDeclineToast(fromUsername: string): void {
  const toast = document.createElement('div');
  toast.className = [
    'fixed bottom-6 right-6 z-[9999]',
    'bg-[#1a0d2e] border-2 border-purple-800',
    'p-3 w-64',
    'font-pixel text-[8px] text-purple-500 tracking-wide',
  ].join(' ');
  toast.textContent = `${fromUsername.toUpperCase()} ${i18n.t('invite_declined')}`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function showFriendRequestToast(): void {
  if (window.location.hash === '#/profile') return;

  const existing = document.getElementById('friend-request-toast');
  existing?.remove();

  const toast = document.createElement('div');
  toast.id = 'friend-request-toast';
  toast.className = [
    'fixed bottom-6 right-6 z-[9999]',
    'bg-[#1a0d2e] border-2 border-purple-500',
    'shadow-[0_0_20px_rgba(147,51,234,0.4)]',
    'p-3 w-64 cursor-pointer',
    'font-pixel text-[8px] text-purple-300 tracking-wide',
  ].join(' ');
  toast.textContent = i18n.t('invite_friend_request');
  toast.addEventListener('click', () => {
    toast.remove();
    window.location.hash = '#/profile';
  });
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 6000);
}

function showTournamentChampionToast(championUsername: string): void {
  const existing = document.getElementById('tournament-champion-toast');
  existing?.remove();

  const toast = document.createElement('div');
  toast.id = 'tournament-champion-toast';
  toast.className = [
    'fixed top-6 left-1/2 -translate-x-1/2 z-[9999]',
    'bg-[#1a0d2e] border-4 border-yellow-500',
    'shadow-[0_0_40px_rgba(234,179,8,0.6)]',
    'p-4 flex flex-col items-center gap-2',
  ].join(' ');
  toast.innerHTML = `
    <div class="text-2xl">🏆</div>
    <div class="font-pixel text-[8px] text-yellow-400 tracking-widest uppercase">Tournament Champion</div>
    <div class="font-pixel text-sm text-yellow-200 tracking-widest uppercase">${escapeHtml(championUsername)}</div>
    <div class="font-pixel text-[7px] text-yellow-700 tracking-widest">Return to tournament to see results</div>
  `;
  const trophy = document.createElement('div');
  trophy.className = 'text-2xl';
  trophy.textContent = '🏆';
  toast.appendChild(trophy);

  const champLabel = document.createElement('div');
  champLabel.className = 'font-pixel text-[8px] text-yellow-400 tracking-widest uppercase';
  champLabel.textContent = i18n.t('tournament_champion_label');
  toast.appendChild(champLabel);

  const champName = document.createElement('div');
  champName.className = 'font-pixel text-sm text-yellow-200 tracking-widest uppercase';
  champName.textContent = championUsername;
  toast.appendChild(champName);

  const champHint = document.createElement('div');
  champHint.className = 'font-pixel text-[7px] text-yellow-700 tracking-widest';
  champHint.textContent = i18n.t('invite_champion_results');
  toast.appendChild(champHint);
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 8000);
}

let _tournamentInviteToast: HTMLDivElement | null = null;
let _tournamentInviteTimer: ReturnType<typeof setTimeout> | null = null;

function dismissTournamentInviteToast(): void {
  if (_tournamentInviteTimer) { clearTimeout(_tournamentInviteTimer); _tournamentInviteTimer = null; }
  _tournamentInviteToast?.remove();
  _tournamentInviteToast = null;
}

function showTournamentInviteToast(data: import('./utils/ChatService.js').TournamentInviteEvent): void {
  dismissTournamentInviteToast();

  const toast = document.createElement('div');
  toast.className = [
    'fixed bottom-24 right-6 z-[9999]',
    'flex flex-col gap-3',
    'bg-[#1a0d2e] border-4 border-purple-500',
    'shadow-[0_0_30px_rgba(147,51,234,0.6)]',
    'p-4 w-72',
  ].join(' ');

  const header = document.createElement('div');
  header.className = 'font-pixel text-[8px] text-purple-500 tracking-widest uppercase mb-1';
  header.textContent = i18n.t('invite_tournament_title');
  toast.appendChild(header);

  const msg = document.createElement('div');
  msg.className = 'font-pixel text-[10px] text-purple-200 tracking-wide';
  msg.textContent = `${data.fromUsername.toUpperCase()} ${i18n.t('invite_tournament_msg')} "${data.tournamentName.toUpperCase()}" (${data.size}P)`;
  toast.appendChild(msg);

  const btnRow = document.createElement('div');
  btnRow.className = 'flex gap-2 mt-1';

  const acceptBtn = document.createElement('button');
  acceptBtn.className = [
    'flex-1 py-2 font-pixel text-[8px]',
    'bg-purple-700 border-2 border-purple-400',
    'text-purple-100 hover:bg-purple-600',
    'transition-colors focus:outline-none cursor-pointer',
  ].join(' ');
  acceptBtn.textContent = i18n.t('invite_accept');
  acceptBtn.addEventListener('click', () => {
    ChatService.sendTournamentInviteAccept(data.tournamentId, data.fromId);
    state.set('pendingTournamentInvite', null);
    dismissTournamentInviteToast();
  });

  const declineBtn = document.createElement('button');
  declineBtn.className = [
    'flex-1 py-2 font-pixel text-[8px]',
    'bg-transparent border-2 border-purple-800',
    'text-purple-600 hover:border-purple-600 hover:text-purple-400',
    'transition-colors focus:outline-none cursor-pointer',
  ].join(' ');
  declineBtn.textContent = i18n.t('invite_decline');
  declineBtn.addEventListener('click', () => {
    ChatService.sendTournamentInviteDecline(data.tournamentId, data.fromId);
    state.set('pendingTournamentInvite', null);
    dismissTournamentInviteToast();
  });

  btnRow.append(acceptBtn, declineBtn);
  toast.appendChild(btnRow);

  const progress = document.createElement('div');
  progress.className = 'h-0.5 bg-purple-800 mt-1 overflow-hidden';
  const bar = document.createElement('div');
  bar.className = 'h-full bg-purple-500';
  bar.style.width = '100%';
  bar.style.transition = 'width 30s linear';
  progress.appendChild(bar);
  toast.appendChild(progress);

  document.body.appendChild(toast);
  _tournamentInviteToast = toast;

  requestAnimationFrame(() => { bar.style.width = '0%'; });

  _tournamentInviteTimer = setTimeout(() => {
    ChatService.sendTournamentInviteDecline(data.tournamentId, data.fromId);
    state.set('pendingTournamentInvite', null);
    dismissTournamentInviteToast();
  }, 30000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot().catch(console.error));
} else {
  boot().catch(console.error);
}
