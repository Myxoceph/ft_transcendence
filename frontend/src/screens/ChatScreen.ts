import { Router } from '../core/Router.js';
import { state } from '../core/StateManager.js';
import { BASE_URL } from '../utils/api.js';

import {
	apiGetConversations,
	apiGetMessages,
	apiMarkRead,
	apiGetUsers,
	apiGetUnreadCount,
} from '../utils/api.js';

import { ChatService, ChatMessage, TypingEvent } from '../utils/ChatService.js';
import type { FriendEvent } from '../utils/ChatService.js';
import type {
	Conversation,
	UserSummary,
	Friend,
	FriendRequest,
	FriendStatus,
	MatchHistoryEntry,
	TournamentHistoryEntry,
} from '../utils/api.js';
import { i18n } from '../core/i18n.js';

import {
	apiGetFriends,
	apiGetFriendRequests,
	apiGetFriendStatus,
	apiSendFriendRequest,
	apiAcceptFriendRequest,
	apiRemoveFriend,
	apiBlockUser,
	apiUnblockUser,
	apiGetUserStats,
	apiGetUserMatchHistory,
	apiGetMyStats,
	apiGetMyMatchHistory,
	apiGetMyTournamentHistory,
	apiGetUserTournamentHistory,
} from '../utils/api.js';

export class ChatScreen {
	private router: Router;
	private el: HTMLDivElement;

	private conversations: Conversation[] = [];
	private activeConv: Conversation | null = null;
	private messages: ChatMessage[] = [];
	private typingTimers = new Map<number, ReturnType<typeof setTimeout>>();
	private typingUserIds = new Set<number>();
	private inputTypingTimer: ReturnType<typeof setTimeout> | null = null;

	private activeTab: 'messages' | 'friends' = 'friends';
	private friends: Friend[] = [];
	private friendRequests: { incoming: FriendRequest[]; sent: FriendRequest[] } = {
		incoming: [],
		sent: [],
	};
	private activeConvStatus: FriendStatus = 'none';

	private convListEl: HTMLDivElement | null = null;
	private msgPaneEl: HTMLDivElement | null = null;
	private msgListEl: HTMLDivElement | null = null;
	private typingIndicatorEl: HTMLDivElement | null = null;
	private msgInput: HTMLInputElement | null = null;
	private headerNameEl: HTMLSpanElement | null = null;
	private headerStatusEl: HTMLSpanElement | null = null;
	private emptyRightEl: HTMLDivElement | null = null;
	private newChatOverlay: HTMLDivElement | null = null;
	private statusDotEl: HTMLSpanElement | null = null;
	private reqBadgeEl: HTMLSpanElement | null = null;
	private msgBadgeEl: HTMLSpanElement | null = null;
	private actionBarEl: HTMLDivElement | null = null;
	private friendsTabEl: HTMLDivElement | null = null;
	private frTabBtn: HTMLButtonElement | null = null;
	private msgTabBtn: HTMLButtonElement | null = null;
	private connBadgeEl: HTMLSpanElement | null = null;
	private leftPanelEl: HTMLDivElement | null = null;
	private sidebarOverlayEl: HTMLDivElement | null = null;
	private sidebarOpen = false;

	private unsubs: Array<() => void> = [];
	private pollTimer: ReturnType<typeof setInterval> | null = null;
	private keyHandler: ((e: KeyboardEvent) => void) | null = null;
	private _unsubI18n: (() => void) | null = null;
	private _container: HTMLElement | null = null;

	constructor(router: Router) {
		this.router = router;
		this.el = document.createElement('div');
	}

	mount(container: HTMLElement): void {
		this._unsubI18n?.();
		this._unsubI18n = null;
		this._container = container;
		this.el.innerHTML = '';
		this.el.className = [
			'relative w-full h-full flex flex-col',
			'bg-[#1F1135] overflow-hidden',
		].join(' ');

		this.el.appendChild(this.buildHeader());

		const body = document.createElement('div');
		body.className = 'flex flex-1 overflow-hidden';
		body.appendChild(this.buildLeftPanel());
		body.appendChild(this.buildRightPanel());
		this.el.appendChild(body);

		container.appendChild(this.el);

		ChatService.connect();
		this.unsubs.push(
			state.on('unreadCount', (count) => {
				if (!this.msgBadgeEl) return;
				if (count > 0) {
					this.msgBadgeEl.textContent = count > 99 ? '99+' : String(count);
					this.msgBadgeEl.classList.remove('hidden');
					this.msgBadgeEl.classList.add('flex');
				} else {
					this.msgBadgeEl.classList.add('hidden');
					this.msgBadgeEl.classList.remove('flex');
				}
			}),
			ChatService.on<ChatMessage>('message', (msg) => this.onIncomingMessage(msg)),
			ChatService.on<TypingEvent>('typing', (ev) => this.onTypingEvent(ev)),
			ChatService.on<FriendEvent>('friend:online', (ev) => this.onFriendPresence(ev.user_id, true)),
			ChatService.on<FriendEvent>('friend:offline', (ev) =>
				this.onFriendPresence(ev.user_id, false)
			),
			ChatService.on<FriendEvent>('friend:request', () => {
				this.loadFriends().catch(() => {});
			}),
			ChatService.on<FriendEvent>('friend:accepted', () => {
				this.loadFriends().catch(() => {});
			}),
			state.on('friendsVersion', () => {
				this.loadFriends().catch(() => {});
			}),
			ChatService.on('connected', () => {
				if (this.connBadgeEl) this.updateConnBadge(this.connBadgeEl);
			}),
			ChatService.on('disconnected', () => {
				if (this.connBadgeEl) this.updateConnBadge(this.connBadgeEl);
			})
		);

		this.loadConversations();
		this.loadFriends().catch(() => {});
		this.showMyProfile().catch(() => {});

		// Sync message badge with current unread count on mount
		apiGetUnreadCount().then(({ count }) => {
			state.set('unreadCount', count);
		}).catch(() => {});

		// Opening ChatScreen on the Friends tab clears the pending request indicator
		if (this.activeTab === 'friends') state.set('pendingRequestCount', 0);

		this.pollTimer = setInterval(() => this.loadConversations(), 10_000);

		this.keyHandler = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && !this.newChatOverlay) {
				this.router.navigate('/menu');
			}
		};
		window.addEventListener('keydown', this.keyHandler);

		this._unsubI18n = i18n.on(() => {
			const headerEl = this.el.querySelector('[data-role="chat-header"]') as HTMLDivElement | null;
			if (headerEl) {
				const newHeader = this.buildHeader();
				headerEl.replaceWith(newHeader);
			}
		});
	}

	unmount(): void {
		this.unsubs.forEach((fn) => fn());
		this.unsubs = [];
		if (this.pollTimer) {
			clearInterval(this.pollTimer);
			this.pollTimer = null;
		}
		if (this.keyHandler) {
			window.removeEventListener('keydown', this.keyHandler);
			this.keyHandler = null;
		}
		this.newChatOverlay?.remove();
		this.newChatOverlay = null;
		this.sidebarOverlayEl?.remove();
		this.sidebarOverlayEl = null;
		this.sidebarOpen = false;
		this.el.remove();
		this.activeConv = null;
		this.messages = [];
		this.typingTimers.forEach((t) => clearTimeout(t));
		this.typingTimers.clear();
		this.typingUserIds.clear();
	}

	private buildHeader(): HTMLDivElement {
		const h = document.createElement('div');
		h.className = [
			'flex items-center justify-between px-4 py-3',
			'border-b border-purple-900/50',
			'flex-shrink-0',
		].join(' ');

		const left = document.createElement('div');
		left.className = 'flex items-center gap-3';

		/* hamburger button – visible only on mobile */
		const hamburger = document.createElement('button');
		hamburger.className =
			'md:hidden font-pixel text-sm text-purple-400 hover:text-purple-200 transition-colors duration-150 focus:outline-none';
		hamburger.textContent = '☰';
		hamburger.addEventListener('click', () => this.toggleSidebar());
		left.appendChild(hamburger);

		const backBtn = document.createElement('button');
		backBtn.className =
			'font-pixel text-[8px] text-purple-500 hover:text-purple-200 transition-colors duration-150 focus:outline-none';
		backBtn.textContent = i18n.t('common_back');
		backBtn.addEventListener('click', () => this.router.navigate('/menu'));
		left.appendChild(backBtn);

		const title = document.createElement('span');
		title.className = 'font-pixel text-sm text-purple-300 tracking-widest';
		title.textContent = i18n.t('friends_title');
		left.appendChild(title);

		const connBadge = document.createElement('span');
		connBadge.id = 'chat-conn-badge';
		connBadge.className =
			'font-mono text-[9px] text-green-400 border border-green-700 rounded px-1 py-0 leading-tight';
		connBadge.textContent = '⬤ CONNECTED';
		this.connBadgeEl = connBadge;
		this.updateConnBadge(connBadge);
		left.appendChild(connBadge);

		h.appendChild(left);

		const hint = document.createElement('span');
		hint.className = 'font-mono text-[9px] text-purple-800 hidden sm:block';
		hint.textContent = i18n.t('chat_hint');
		h.appendChild(hint);

		return h;
	}

	private updateConnBadge(el: HTMLSpanElement): void {
		if (ChatService.isConnected()) {
			el.textContent = i18n.t('common_connected');
			el.className =
				'font-mono text-[9px] text-green-400 border border-green-700 rounded px-1 py-0 leading-tight';
		} else {
			el.textContent = i18n.t('common_offline');
			el.className =
				'font-mono text-[9px] text-red-400 border border-red-800 rounded px-1 py-0 leading-tight';
		}
	}

	private buildLeftPanel(): HTMLDivElement {
		const panel = document.createElement('div');
		panel.className = [
			'flex flex-col',
			'w-64 flex-shrink-0',
			'border-r border-purple-900/50',
			'overflow-hidden',
			/* mobile: fixed off-screen, slide in */
			'fixed inset-y-0 left-0 z-40 bg-[#1F1135]',
			'transform -translate-x-full transition-transform duration-300',
			/* desktop: normal flow */
			'md:relative md:translate-x-0 md:z-auto',
		].join(' ');
		this.leftPanelEl = panel;

		const tabBar = document.createElement('div');
		tabBar.className = 'flex border-b border-purple-900/50 flex-shrink-0';

		const frTab = document.createElement('button');
		frTab.className = this.tabBtnClass('friends');
		frTab.addEventListener('click', () => this.switchTab('friends'));
		const frTabLabel = document.createElement('span');
		frTabLabel.textContent = i18n.t('chat_friends');
		const reqBadge = document.createElement('span');
		reqBadge.className =
			'ml-1 min-w-[16px] h-4 px-0.5 rounded-full bg-red-500 text-[7px] font-pixel text-white items-center justify-center hidden';
		this.reqBadgeEl = reqBadge;
		frTab.append(frTabLabel, reqBadge);
		this.frTabBtn = frTab;

		const msgTab = document.createElement('button');
		msgTab.className = this.tabBtnClass('messages');
		const msgTabLabel = document.createElement('span');
		msgTabLabel.textContent = i18n.t('chat_messages');
		const msgBadge = document.createElement('span');
		msgBadge.className =
			'ml-1 min-w-[16px] h-4 px-0.5 rounded-full bg-red-500 text-[7px] font-pixel text-white items-center justify-center hidden';
		this.msgBadgeEl = msgBadge;
		msgTab.append(msgTabLabel, msgBadge);
		msgTab.addEventListener('click', () => this.switchTab('messages'));
		this.msgTabBtn = msgTab;

		const newChatBtn = document.createElement('button');
		newChatBtn.className = [
			'ml-auto font-pixel text-[8px] px-2 my-1 mr-1',
			'bg-purple-800/40 hover:bg-purple-700/60',
			'text-purple-300 hover:text-purple-100',
			'border border-purple-700 hover:border-purple-400',
			'rounded transition-all duration-150 focus:outline-none',
		].join(' ');
		newChatBtn.textContent = '+';
		newChatBtn.title = 'New chat';
		newChatBtn.addEventListener('click', () => this.openNewChatOverlay());

		tabBar.append(frTab, msgTab, newChatBtn);

		/* ── my profile banner (above tabs) ── */
		const me = state.get('authUser');
		const profileBanner = document.createElement('button');
		profileBanner.className = [
			'flex items-center gap-3 px-3 py-3',
			'border-b border-purple-900/50 flex-shrink-0',
			'hover:bg-purple-900/20 transition-colors duration-150',
			'focus:outline-none w-full text-left',
		].join(' ');

		const bannerAvWrap = document.createElement('div');
		bannerAvWrap.className = 'relative flex-shrink-0';
		const bannerAv = this.buildAvatar(
			me?.avatar_url ?? null,
			me?.username ?? me?.email ?? 'U',
			'w-10 h-10'
		);
		bannerAvWrap.appendChild(bannerAv);
		const bannerDot = document.createElement('span');
		bannerDot.className =
			'absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-[#1F1135]';
		bannerAvWrap.appendChild(bannerDot);
		profileBanner.appendChild(bannerAvWrap);

		const bannerInfo = document.createElement('div');
		bannerInfo.className = 'flex flex-col min-w-0 flex-1';
		const bannerName = document.createElement('span');
		bannerName.className = 'font-pixel text-[10px] text-purple-200 truncate';
		bannerName.textContent = me?.username ?? me?.email?.split('@')[0] ?? 'User';
		const bannerStatus = document.createElement('span');
		bannerStatus.className = 'font-mono text-[8px] text-green-400';
		bannerStatus.textContent = i18n.t('common_online');
		bannerInfo.append(bannerName, bannerStatus);
		profileBanner.appendChild(bannerInfo);

		profileBanner.addEventListener('click', () => {
			this.showMyProfile().catch(() => {});
			this.closeSidebar();
		});

		panel.appendChild(profileBanner);
		panel.appendChild(tabBar);

		const list = document.createElement('div');
		list.className = 'flex-1 overflow-y-auto scrollbar-thin hidden';
		this.convListEl = list;

		const friendsPanel = document.createElement('div');
		friendsPanel.className = 'flex-1 overflow-y-auto scrollbar-thin';
		this.friendsTabEl = friendsPanel;

		panel.appendChild(list);
		panel.appendChild(friendsPanel);

		return panel;
	}

	private buildRightPanel(): HTMLDivElement {
		const panel = document.createElement('div');
		panel.className = 'flex flex-col flex-1 overflow-hidden';
		this.msgPaneEl = panel;

		const empty = document.createElement('div');
		empty.className = 'flex flex-col items-center justify-center flex-1 gap-3 text-center px-6';
		this.emptyRightEl = empty;

		const emptyIcon = document.createElement('div');
		emptyIcon.className = 'text-5xl opacity-20';
		emptyIcon.textContent = '�';
		const emptyText = document.createElement('p');
		emptyText.className =
			'font-pixel text-[9px] text-purple-600 leading-relaxed uppercase tracking-widest';
		emptyText.textContent = i18n.t('friends_select_friend');
		empty.append(emptyIcon, emptyText);
		panel.appendChild(empty);

		return panel;
	}

	private openConversation(conv: Conversation): void {
		if (this.activeConv?.user_id === conv.user_id) return;
		this.activeConv = conv;
		this.messages = [];
		this.typingUserIds.clear();

		if (!this.msgPaneEl) return;
		this.msgPaneEl.innerHTML = '';

		const th = this.buildThreadHeader(conv);
		this.msgPaneEl.appendChild(th);

		const msgScroll = document.createElement('div');
		msgScroll.className = 'flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2 scrollbar-thin';
		this.msgListEl = msgScroll;
		this.msgPaneEl.appendChild(msgScroll);

		const ti = document.createElement('div');
		ti.className = 'h-5 px-4 flex items-center';
		this.typingIndicatorEl = ti;
		this.msgPaneEl.appendChild(ti);

		this.msgPaneEl.appendChild(this.buildInputBar(conv));

		this.loadMessages(conv);

		apiMarkRead(conv.user_id)
			.then(() => {
				apiGetUnreadCount()
					.then(({ count }) => state.set('unreadCount', count))
					.catch(() => {});
			})
			.catch(() => {});
		const c = this.conversations.find((c) => c.user_id === conv.user_id);
		if (c) c.unread_count = 0;
		this.renderConvList();
		this.refreshFriendStatus(conv.user_id).catch(() => {});
	}

	private buildThreadHeader(conv: Conversation): HTMLDivElement {
		const h = document.createElement('div');
		h.className = 'flex items-center gap-3 px-4 py-3 border-b border-purple-900/50 flex-shrink-0';

		const av = this.buildAvatar(conv.avatar_url, conv.username ?? 'U', 'w-9 h-9');
		h.appendChild(av);

		const info = document.createElement('div');
		info.className = 'flex flex-col';

		const nameEl = document.createElement('span');
		nameEl.className = 'font-pixel text-xs text-purple-200';
		nameEl.textContent = conv.username ?? `User #${conv.user_id}`;
		this.headerNameEl = nameEl;

		const statusEl = document.createElement('span');
		statusEl.className = 'font-mono text-[9px] flex items-center gap-1';
		const dot = document.createElement('span');
		dot.className = conv.status === 'online' ? 'text-green-400' : 'text-gray-500';
		dot.textContent = '⬤';
		this.statusDotEl = dot;
		const statText = document.createElement('span');
		statText.className = conv.status === 'online' ? 'text-green-400' : 'text-gray-500';
		statText.textContent = conv.status === 'online' ? i18n.t('common_online') : i18n.t('common_offline');
		this.headerStatusEl = statText;
		statusEl.append(dot, statText);

		info.append(nameEl, statusEl);
		h.appendChild(info);

		const spacer = document.createElement('div');
		spacer.className = 'flex-1';
		h.appendChild(spacer);
		const actionBar = document.createElement('div');
		actionBar.className = 'flex gap-1 flex-wrap justify-end';
		this.actionBarEl = actionBar;
		h.appendChild(actionBar);

		return h;
	}

	private buildInputBar(conv: Conversation): HTMLDivElement {
		const bar = document.createElement('div');
		bar.className = [
			'flex items-center gap-2 px-4 py-3',
			'border-t border-purple-900/50 flex-shrink-0',
		].join(' ');

		const input = document.createElement('input');
		input.type = 'text';
		input.placeholder = `Message ${conv.username ?? 'user'}…`;
		input.className = [
			'flex-1 bg-purple-950/40 border border-purple-800/60',
			'rounded px-3 py-2 font-mono text-xs text-purple-100',
			'placeholder-purple-700 focus:outline-none focus:border-purple-500',
			'transition-colors duration-150',
		].join(' ');
		this.msgInput = input;

		input.addEventListener('input', () => {
			ChatService.sendTyping(conv.user_id, true);
			if (this.inputTypingTimer) clearTimeout(this.inputTypingTimer);
			this.inputTypingTimer = setTimeout(() => {
				ChatService.sendTyping(conv.user_id, false);
			}, 1200);
		});

		input.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') {
				e.preventDefault();
				this.sendMessage();
			}
		});

		const sendBtn = document.createElement('button');
		sendBtn.className = [
			'flex-shrink-0 px-4 py-2 font-pixel text-[8px]',
			'bg-purple-700 hover:bg-purple-600 active:bg-purple-800',
			'border border-purple-500 hover:border-purple-300',
			'text-purple-100 rounded transition-all duration-150 focus:outline-none',
		].join(' ');
		sendBtn.textContent = i18n.t('chat_send');
		sendBtn.addEventListener('click', () => this.sendMessage());

		const inviteBtn = document.createElement('button');
		inviteBtn.className = [
			'flex-shrink-0 px-3 py-2 font-pixel text-[8px]',
			'bg-transparent border border-purple-800',
			'text-purple-500 hover:text-purple-300 hover:border-purple-500',
			'rounded transition-all duration-150 focus:outline-none',
		].join(' ');
		inviteBtn.title = 'Invite to play Pong';
		inviteBtn.textContent = '🎮';
		inviteBtn.addEventListener('click', () => {
			ChatService.sendGameInvite(conv.user_id);
			inviteBtn.disabled = true;
			inviteBtn.textContent = '✓';
			inviteBtn.className = inviteBtn.className
				.replace('border-purple-800', 'border-green-700')
				.replace('text-purple-500', 'text-green-500');
			setTimeout(() => {
				inviteBtn.disabled = false;
				inviteBtn.textContent = '🎮';
				inviteBtn.className = inviteBtn.className
					.replace('border-green-700', 'border-purple-800')
					.replace('text-green-500', 'text-purple-500');
			}, 5000);
		});

		bar.append(input, inviteBtn, sendBtn);
		input.focus();
		return bar;
	}

	private async loadConversations(): Promise<void> {
		try {
			const { conversations } = await apiGetConversations();
			this.conversations = conversations;
			this.renderConvList();
		} catch {}
	}

	private async loadMessages(conv: Conversation): Promise<void> {
		if (!this.msgListEl) return;
		try {
			const { messages } = await apiGetMessages(conv.user_id, 50, 0);
			this.messages = messages.slice().reverse();
			this.renderMessages();
		} catch {
			this.msgListEl.innerHTML = `<p class="font-mono text-xs text-red-400">${i18n.t('chat_failed_msgs')}</p>`;
		}
	}

	private renderConvList(): void {
		if (!this.convListEl) return;
		this.convListEl.innerHTML = '';

		if (this.conversations.length === 0) {
			const empty = document.createElement('div');
			empty.className = 'px-4 py-6 text-center font-mono text-[10px] text-purple-700';
			empty.textContent = i18n.t('chat_no_conv');
			this.convListEl.appendChild(empty);
			return;
		}

		for (const conv of this.conversations) {
			const row = this.buildConvRow(conv);
			this.convListEl.appendChild(row);
		}
	}

	private buildConvRow(conv: Conversation): HTMLButtonElement {
		const isActive = this.activeConv?.user_id === conv.user_id;
		const btn = document.createElement('button');
		btn.className = [
			'w-full flex items-center gap-3 px-3 py-2.5 text-left',
			'transition-colors duration-100 focus:outline-none border-b border-purple-900/30',
			isActive
				? 'bg-purple-800/30 border-l-2 border-l-purple-500'
				: 'hover:bg-purple-900/20 border-l-2 border-l-transparent',
		].join(' ');

		const avWrap = document.createElement('div');
		avWrap.className = 'relative flex-shrink-0';
		const av = this.buildAvatar(conv.avatar_url, conv.username ?? 'U', 'w-8 h-8');
		avWrap.appendChild(av);
		if (conv.status === 'online') {
			const dot = document.createElement('span');
			dot.className =
				'absolute bottom-0 right-0 w-2 h-2 bg-green-400 rounded-full border border-[#1F1135]';
			avWrap.appendChild(dot);
		}
		btn.appendChild(avWrap);

		const textWrap = document.createElement('div');
		textWrap.className = 'flex-1 min-w-0';

		const topRow = document.createElement('div');
		topRow.className = 'flex items-center justify-between';
		const nameSpan = document.createElement('span');
		nameSpan.className = 'font-pixel text-[9px] text-purple-200 truncate';
		nameSpan.textContent = conv.username ?? `User #${conv.user_id}`;
		const timeSpan = document.createElement('span');
		timeSpan.className = 'font-mono text-[8px] text-purple-700 flex-shrink-0';
		timeSpan.textContent = conv.last_message_at ? this.relTime(conv.last_message_at) : '';
		topRow.append(nameSpan, timeSpan);

		const preview = document.createElement('div');
		preview.className = 'flex items-center justify-between mt-0.5';
		const previewText = document.createElement('span');
		previewText.className = 'font-mono text-[9px] text-purple-600 truncate';
		previewText.textContent = conv.last_message ?? '';
		preview.appendChild(previewText);

		if (conv.unread_count > 0) {
			const badge = document.createElement('span');
			badge.className =
				'flex-shrink-0 ml-1 min-w-[16px] h-4 px-1 rounded-full bg-purple-500 text-[8px] font-pixel text-white flex items-center justify-center';
			badge.textContent = String(conv.unread_count > 99 ? '99+' : conv.unread_count);
			preview.appendChild(badge);
		}

		textWrap.append(topRow, preview);
		btn.appendChild(textWrap);

		btn.addEventListener('click', () => {
			this.openConversation(conv);
			this.renderConvList();
			this.closeSidebar();
		});

		return btn;
	}

	private renderMessages(): void {
		const el = this.msgListEl;
		if (!el) return;
		el.innerHTML = '';

		const me = state.get('authUser');
		const myId = me?.id ?? -1;

		for (const msg of this.messages) {
			el.appendChild(this.buildMessageBubble(msg, msg.sender_id === myId));
		}

		el.scrollTop = el.scrollHeight;
	}

	private buildMessageBubble(msg: ChatMessage, isMine: boolean): HTMLDivElement {
		const wrap = document.createElement('div');
		wrap.className = `flex ${isMine ? 'justify-end' : 'justify-start'} gap-2 items-end`;

		if (!isMine) {
			const av = this.buildAvatar(msg.sender_avatar, msg.sender_username, 'w-6 h-6 flex-shrink-0');
			wrap.appendChild(av);
		}

		const bubble = document.createElement('div');
		bubble.className = [
			'max-w-[65%] px-3 py-2 rounded-lg font-mono text-xs leading-relaxed break-words',
			isMine
				? 'bg-cyan-800/40 border border-cyan-700/50 text-cyan-100 rounded-br-none'
				: 'bg-purple-800/30 border border-purple-700/40 text-purple-100 rounded-bl-none',
		].join(' ');
		bubble.textContent = msg.content;

		const time = document.createElement('div');
		time.className = 'font-mono text-[8px] text-purple-700/60 mt-0.5 text-right';
		time.textContent = this.formatTime(msg.created_at);
		bubble.appendChild(time);

		wrap.appendChild(bubble);
		return wrap;
	}

	private appendMessage(msg: ChatMessage): void {
		this.messages.push(msg);
		if (!this.msgListEl) return;
		const me = state.get('authUser');
		const isMine = msg.sender_id === (me?.id ?? -1);
		const bubble = this.buildMessageBubble(msg, isMine);
		this.msgListEl.appendChild(bubble);
		this.msgListEl.scrollTop = this.msgListEl.scrollHeight;
	}

	private onIncomingMessage(msg: ChatMessage): void {
		const me = state.get('authUser');
		const myId = me?.id ?? -1;
		const otherId = msg.sender_id === myId ? msg.recipient_id : msg.sender_id;

		if (this.activeConv?.user_id === otherId || msg.sender_id === myId) {
			this.appendMessage(msg);
			if (msg.sender_id !== myId && this.activeConv?.user_id === otherId) {
				apiMarkRead(otherId)
					.then(() => {
						apiGetUnreadCount()
							.then(({ count }) => state.set('unreadCount', count))
							.catch(() => {});
					})
					.catch(() => {});
			}
		}

		this.loadConversations();
	}

	private onTypingEvent(ev: TypingEvent): void {
		if (!this.activeConv || this.activeConv.user_id !== ev.user_id) return;

		if (ev.is_typing) {
			this.typingUserIds.add(ev.user_id);
			const existing = this.typingTimers.get(ev.user_id);
			if (existing) clearTimeout(existing);
			this.typingTimers.set(
				ev.user_id,
				setTimeout(() => {
					this.typingUserIds.delete(ev.user_id);
					this.typingTimers.delete(ev.user_id);
					this.renderTypingIndicator();
				}, 3000)
			);
		} else {
			this.typingUserIds.delete(ev.user_id);
			const t = this.typingTimers.get(ev.user_id);
			if (t) clearTimeout(t);
			this.typingTimers.delete(ev.user_id);
		}
		this.renderTypingIndicator();
	}

	private renderTypingIndicator(): void {
		if (!this.typingIndicatorEl || !this.activeConv) return;
		this.typingIndicatorEl.innerHTML = '';
		if (this.typingUserIds.size > 0) {
			const name = this.activeConv.username ?? 'User';
			const span = document.createElement('span');
			span.className = 'font-mono text-[9px] text-purple-500 italic';
			span.textContent = `${name} ${i18n.t('chat_is_typing')}`;
			const dots = document.createElement('span');
			dots.className = 'inline-flex gap-0.5 ml-1';
			([0, 120, 240] as const).forEach((delay) => {
				const dot = document.createElement('span');
				dot.className = 'animate-bounce';
				dot.style.animationDelay = `${delay}ms`;
				dot.textContent = '•';
				dots.appendChild(dot);
			});
			span.appendChild(dots);
			this.typingIndicatorEl.appendChild(span);
		}
	}

	private sendMessage(): void {
		if (!this.activeConv || !this.msgInput) return;
		const content = this.msgInput.value.trim();
		if (!content) return;

		if (!ChatService.isConnected()) {
			ChatService.connect();
			return;
		}

		ChatService.sendMessage(this.activeConv.user_id, content);
		this.msgInput.value = '';

		if (this.inputTypingTimer) {
			clearTimeout(this.inputTypingTimer);
			this.inputTypingTimer = null;
		}
		ChatService.sendTyping(this.activeConv.user_id, false);
	}

	private async openNewChatOverlay(): Promise<void> {
		if (this.newChatOverlay) return;

		let users: UserSummary[] = [];
		try {
			const res = await apiGetUsers();
			users = res.users;
		} catch {
			return;
		}

		const me = state.get('authUser');
		const myId = me?.id ?? -1;
		users = users.filter((u) => u.id !== myId);

		const overlay = document.createElement('div');
		overlay.className = [
			'absolute inset-0 z-50',
			'bg-black/70 backdrop-blur-sm',
			'flex items-center justify-center',
		].join(' ');
		this.newChatOverlay = overlay;

		const card = document.createElement('div');
		card.className = [
			'bg-[#1F1135] border border-purple-700',
			'rounded-lg shadow-2xl shadow-purple-900/50',
			'w-80 max-h-[70vh] flex flex-col',
		].join(' ');

		const ch = document.createElement('div');
		ch.className = 'flex items-center justify-between px-4 py-3 border-b border-purple-800/50';
		const chTitle = document.createElement('span');
		chTitle.className = 'font-pixel text-[9px] text-purple-300 tracking-widest uppercase';
		chTitle.textContent = i18n.t('chat_start_conv');
		const closeBtn = document.createElement('button');
		closeBtn.className =
			'font-mono text-xs text-purple-600 hover:text-purple-200 focus:outline-none transition-colors';
		closeBtn.textContent = '✕';
		closeBtn.addEventListener('click', () => this.closeNewChatOverlay());
		ch.append(chTitle, closeBtn);
		card.appendChild(ch);

		const searchWrap = document.createElement('div');
		searchWrap.className = 'px-3 py-2 border-b border-purple-900/40';
		const searchInput = document.createElement('input');
		searchInput.type = 'text';
		searchInput.placeholder = i18n.t('chat_search_players');
		searchInput.className = [
			'w-full bg-purple-950/40 border border-purple-800/60 rounded',
			'px-3 py-1.5 font-mono text-xs text-purple-100 placeholder-purple-700',
			'focus:outline-none focus:border-purple-500 transition-colors duration-150',
		].join(' ');
		searchWrap.appendChild(searchInput);
		card.appendChild(searchWrap);

		const userList = document.createElement('div');
		userList.className = 'flex-1 overflow-y-auto';
		card.appendChild(userList);

		const renderUsers = (filter: string) => {
			userList.innerHTML = '';
			const filtered = users.filter((u) =>
				(u.username ?? u.email).toLowerCase().includes(filter.toLowerCase())
			);
			if (filtered.length === 0) {
				const empty = document.createElement('div');
				empty.className = 'px-4 py-6 text-center font-mono text-[10px] text-purple-700';
				empty.textContent = i18n.t('chat_no_players');
				userList.appendChild(empty);
				return;
			}
			for (const u of filtered) {
				const row = document.createElement('button');
				row.className = [
					'w-full flex items-center gap-3 px-3 py-2.5 text-left',
					'hover:bg-purple-900/30 transition-colors duration-100',
					'focus:outline-none border-b border-purple-900/20',
				].join(' ');

				const avWrap = document.createElement('div');
				avWrap.className = 'relative flex-shrink-0';
				const av = this.buildAvatar(u.avatar_url, u.username ?? u.email, 'w-8 h-8');
				avWrap.appendChild(av);
				if (u.status === 'online') {
					const dot = document.createElement('span');
					dot.className =
						'absolute bottom-0 right-0 w-2 h-2 bg-green-400 rounded-full border border-[#1F1135]';
					avWrap.appendChild(dot);
				}
				row.appendChild(avWrap);

				const info = document.createElement('div');
				info.className = 'flex flex-col min-w-0';
				const uName = document.createElement('span');
				uName.className = 'font-pixel text-[9px] text-purple-200 truncate';
				uName.textContent = u.username ?? u.email.split('@')[0];
				const uStatus = document.createElement('span');
				uStatus.className = `font-mono text-[8px] ${u.status === 'online' ? 'text-green-400' : 'text-purple-700'}`;
				uStatus.textContent = u.status === 'online' ? i18n.t('common_online') : i18n.t('common_offline');
				info.append(uName, uStatus);
				row.appendChild(info);

				row.addEventListener('click', () => {
					this.closeNewChatOverlay();
					const existing = this.conversations.find((c) => c.user_id === u.id);
					if (existing) {
						this.openConversation(existing);
						this.renderConvList();
					} else {
						const synth: Conversation = {
							user_id: u.id,
							username: u.username,
							avatar_url: u.avatar_url,
							status: u.status,
							last_message: null,
							last_message_at: null,
							unread_count: 0,
						};
						this.conversations.unshift(synth);
						this.renderConvList();
						this.openConversation(synth);
					}
				});
				userList.appendChild(row);
			}
		};

		renderUsers('');
		searchInput.addEventListener('input', () => renderUsers(searchInput.value));

		overlay.addEventListener('click', (e) => {
			if (e.target === overlay) this.closeNewChatOverlay();
		});
		overlay.appendChild(card);
		this.el.appendChild(overlay);
		searchInput.focus();
	}

	private closeNewChatOverlay(): void {
		this.newChatOverlay?.remove();
		this.newChatOverlay = null;
	}

	private buildAvatar(avatarUrl: string | null, name: string, sizeClass: string): HTMLDivElement {
		const av = document.createElement('div');
		av.className = `${sizeClass} rounded-full overflow-hidden border border-purple-700 flex-shrink-0 bg-purple-900/40`;

		if (avatarUrl) {
			const img = document.createElement('img');
			img.src = `${BASE_URL}${avatarUrl}`;
			img.alt = name;
			img.className = 'w-full h-full object-cover';
			img.onerror = () => {
				img.remove();
				av.appendChild(this.buildAvatarInitial(name, sizeClass));
			};
			av.appendChild(img);
		} else {
			av.appendChild(this.buildAvatarInitial(name, sizeClass));
		}
		return av;
	}

	private buildAvatarInitial(name: string, _sizeClass: string): HTMLSpanElement {
		const span = document.createElement('span');
		span.className =
			'w-full h-full flex items-center justify-center font-pixel text-purple-400 text-[10px]';
		span.textContent = (name[0] ?? '?').toUpperCase();
		return span;
	}

	private relTime(iso: string): string {
		const diff = Date.now() - new Date(iso).getTime();
		const mins = Math.floor(diff / 60000);
		if (mins < 1) return 'now';
		if (mins < 60) return `${mins}m`;
		const hrs = Math.floor(mins / 60);
		if (hrs < 24) return `${hrs}h`;
		return `${Math.floor(hrs / 24)}d`;
	}

	private formatTime(iso: string): string {
		const d = new Date(iso);
		return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	private tabBtnClass(tab: 'messages' | 'friends'): string {
		const active = this.activeTab === tab;
		return [
			'flex items-center gap-1 flex-1 py-2 font-pixel text-[8px] tracking-wider',
			'focus:outline-none transition-colors duration-150 justify-center',
			active
				? 'text-purple-200 border-b-2 border-purple-400'
				: 'text-purple-600 hover:text-purple-400',
		].join(' ');
	}

	private switchTab(tab: 'messages' | 'friends'): void {
		if (this.activeTab === tab) return;
		this.activeTab = tab;
		if (!this.convListEl || !this.friendsTabEl) return;

		if (tab === 'messages') {
			this.convListEl.classList.remove('hidden');
			this.friendsTabEl.classList.add('hidden');
			this.loadConversations();
		} else {
			this.convListEl.classList.add('hidden');
			this.friendsTabEl.classList.remove('hidden');
			this.renderFriendsTab();
			state.set('pendingRequestCount', 0);
		}

		if (this.frTabBtn) this.frTabBtn.className = this.tabBtnClass('friends');
		if (this.msgTabBtn) this.msgTabBtn.className = this.tabBtnClass('messages');
	}

	private async loadFriends(): Promise<void> {
		try {
			const [fr, reqs] = await Promise.all([apiGetFriends(), apiGetFriendRequests()]);
			this.friends = fr.friends;
			this.friendRequests = reqs;
			this.updateReqBadge();
			if (this.activeTab === 'friends') this.renderFriendsTab();
		} catch {}
	}

	private updateReqBadge(): void {
		if (!this.reqBadgeEl) return;
		const count = this.friendRequests.incoming.length;
		if (count > 0) {
			this.reqBadgeEl.textContent = String(count);
			this.reqBadgeEl.classList.remove('hidden');
			this.reqBadgeEl.classList.add('flex');
		} else {
			this.reqBadgeEl.classList.add('hidden');
			this.reqBadgeEl.classList.remove('flex');
		}
	}

	private renderFriendsTab(): void {
		const el = this.friendsTabEl;
		if (!el) return;
		el.innerHTML = '';

		if (this.friendRequests.incoming.length > 0) {
			const sec = document.createElement('div');
			sec.className = 'border-b border-purple-900/40';
			const secHdr = document.createElement('div');
			secHdr.className =
				'px-3 py-1.5 font-pixel text-[8px] text-yellow-500 tracking-widest uppercase';
			secHdr.textContent = `${i18n.t('chat_requests')} (${this.friendRequests.incoming.length})`;
			sec.appendChild(secHdr);
			for (const req of this.friendRequests.incoming) sec.appendChild(this.buildRequestRow(req));
			el.appendChild(sec);
		}

		if (this.friends.length === 0 && this.friendRequests.incoming.length === 0) {
			const empty = document.createElement('div');
			empty.className =
				'px-4 py-6 text-center font-mono text-[10px] text-purple-700 whitespace-pre-line';
			empty.textContent = i18n.t('chat_no_friends');
			el.appendChild(empty);
			return;
		}

		const online = this.friends.filter((f) => f.is_online);
		const offline = this.friends.filter((f) => !f.is_online);
		for (const f of [...online, ...offline]) el.appendChild(this.buildFriendRow(f));
	}

	private buildRequestRow(req: FriendRequest): HTMLDivElement {
		const row = document.createElement('div');
		row.className = 'flex items-center gap-2 px-3 py-2 border-b border-purple-900/20';

		const av = this.buildAvatar(req.avatar_url, req.username ?? 'U', 'w-7 h-7');
		row.appendChild(av);

		const name = document.createElement('span');
		name.className = 'flex-1 font-pixel text-[9px] text-purple-200 truncate';
		name.textContent = req.username ?? `User #${req.user_id}`;
		row.appendChild(name);

		const acceptBtn = document.createElement('button');
		acceptBtn.className =
			'font-pixel text-[7px] px-1.5 py-0.5 bg-green-700/50 hover:bg-green-600/60 border border-green-600 text-green-300 rounded focus:outline-none';
		acceptBtn.textContent = '✓';
		acceptBtn.title = i18n.t('chat_accept');
		acceptBtn.addEventListener('click', async () => {
			await apiAcceptFriendRequest(req.user_id).catch(() => {});
			this.loadFriends().catch(() => {});
			if (this.activeConv?.user_id === req.user_id)
				this.refreshFriendStatus(req.user_id).catch(() => {});
		});

		const rejectBtn = document.createElement('button');
		rejectBtn.className =
			'font-pixel text-[7px] px-1.5 py-0.5 bg-red-900/40 hover:bg-red-800/50 border border-red-800 text-red-400 rounded focus:outline-none';
		rejectBtn.textContent = '✕';
		rejectBtn.title = i18n.t('chat_reject');
		rejectBtn.addEventListener('click', async () => {
			await apiRemoveFriend(req.user_id).catch(() => {});
			this.loadFriends().catch(() => {});
		});

		row.append(acceptBtn, rejectBtn);
		return row;
	}

	private buildFriendRow(f: Friend): HTMLButtonElement {
		const btn = document.createElement('button');
		btn.className = [
			'w-full flex items-center gap-3 px-3 py-2.5 text-left',
			'hover:bg-purple-900/20 transition-colors duration-100',
			'focus:outline-none border-b border-purple-900/20',
		].join(' ');

		const avWrap = document.createElement('div');
		avWrap.className = 'relative flex-shrink-0';
		avWrap.appendChild(this.buildAvatar(f.avatar_url, f.username ?? 'U', 'w-8 h-8'));
		if (f.is_online) {
			const dot = document.createElement('span');
			dot.className =
				'absolute bottom-0 right-0 w-2 h-2 bg-green-400 rounded-full border border-[#1F1135]';
			avWrap.appendChild(dot);
		}
		btn.appendChild(avWrap);

		const info = document.createElement('div');
		info.className = 'flex flex-col min-w-0';
		const uName = document.createElement('span');
		uName.className = 'font-pixel text-[9px] text-purple-200 truncate';
		uName.textContent = f.username ?? `User #${f.user_id}`;
		const uStat = document.createElement('span');
		uStat.className = `font-mono text-[8px] ${f.is_online ? 'text-green-400' : 'text-purple-700'}`;
		uStat.textContent = f.is_online ? i18n.t('common_online') : i18n.t('common_offline');
		info.append(uName, uStat);
		btn.appendChild(info);

		btn.addEventListener('click', () => {
			this.openFriendProfile(f);
			this.closeSidebar();
		});
		return btn;
	}

	private async showMyProfile(): Promise<void> {
		if (!this.msgPaneEl) return;
		this.msgPaneEl.innerHTML = '';

		const me = state.get('authUser');
		if (!me) return;

		/* ── header ── */
		const header = document.createElement('div');
		header.className =
			'flex items-center gap-3 px-4 py-3 border-b border-purple-900/50 flex-shrink-0';
		const headerName = document.createElement('span');
		headerName.className = 'font-pixel text-xs text-purple-200';
		headerName.textContent = i18n.t('friends_my_profile');
		header.appendChild(headerName);
		this.msgPaneEl.appendChild(header);

		/* ── scrollable content ── */
		const content = document.createElement('div');
		content.className = 'flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center gap-5';

		/* avatar */
		const avatarRing = document.createElement('div');
		avatarRing.className = [
			'relative w-36 h-36 rounded-full',
			'border-4 border-cyan-600',
			'shadow-[0_0_30px_rgba(6,182,212,0.5)]',
		].join(' ');
		const avInner = this.buildAvatar(me.avatar_url, me.username ?? me.email, 'w-full h-full');
		avInner.className = 'w-full h-full rounded-full overflow-hidden';
		avatarRing.appendChild(avInner);
		content.appendChild(avatarRing);

		/* name + email */
		const nameSection = document.createElement('div');
		nameSection.className = 'text-center';
		const displayName = document.createElement('h2');
		displayName.className = 'font-pixel text-lg text-purple-200 tracking-wider';
		displayName.textContent = me.username ?? me.email.split('@')[0];
		const emailEl = document.createElement('div');
		emailEl.className = 'font-mono text-xs text-purple-500 mt-1';
		emailEl.textContent = me.email;
		nameSection.append(displayName, emailEl);
		content.appendChild(nameSection);

		/* stats card */
		const statsCard = document.createElement('div');
		statsCard.className =
			'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4';
		const statsTitle = document.createElement('div');
		statsTitle.className =
			'font-pixel text-[10px] text-purple-500 tracking-widest uppercase mb-3 text-center';
		statsTitle.textContent = i18n.t('friends_stats');
		statsCard.appendChild(statsTitle);
		const statsGrid = document.createElement('div');
		statsGrid.className = 'grid grid-cols-3 gap-4 text-center';
		const loadingEl = document.createElement('div');
		loadingEl.className = 'col-span-3 font-mono text-xs text-purple-700 py-2';
		loadingEl.textContent = '...';
		statsGrid.appendChild(loadingEl);
		statsCard.appendChild(statsGrid);
		content.appendChild(statsCard);

		this.msgPaneEl.appendChild(content);

		/* ── fetch stats + match history ── */
		try {
			const [statsRes, historyRes, tourHistRes] = await Promise.all([
				apiGetMyStats(),
				apiGetMyMatchHistory(),
				apiGetMyTournamentHistory(),
			]);

			const stats = statsRes.stats;
			statsGrid.innerHTML = '';

			const wins = stats?.wins ?? 0;
			const losses = stats?.losses ?? 0;
			const total = stats?.total_games ?? wins + losses;
			const winrate = total > 0 ? Math.round((wins / total) * 100) : 0;

			const makeStatBox = (label: string, value: string, color: string) => {
				const box = document.createElement('div');
				box.className = 'flex flex-col items-center gap-1';
				const val = document.createElement('span');
				val.className = `font-pixel text-lg ${color}`;
				val.textContent = value;
				const lab = document.createElement('span');
				lab.className = 'font-pixel text-[9px] text-purple-600 tracking-wider';
				lab.textContent = label;
				box.append(val, lab);
				return box;
			};

			statsGrid.appendChild(makeStatBox(i18n.t('friends_wins'), String(wins), 'text-green-400'));
			statsGrid.appendChild(makeStatBox(i18n.t('friends_losses'), String(losses), 'text-red-400'));
			statsGrid.appendChild(makeStatBox(i18n.t('friends_winrate'), `${winrate}%`, 'text-cyan-400'));

			const totalRow = document.createElement('div');
			totalRow.className = 'col-span-3 mt-2 pt-2 border-t border-purple-900/30 text-center';
			const totalLabel = document.createElement('span');
			totalLabel.className = 'font-mono text-xs text-purple-600';
			totalLabel.textContent = `${i18n.t('friends_total_games')}: `;
			const totalValue = document.createElement('span');
			totalValue.className = 'font-mono text-xs text-purple-300';
			totalValue.textContent = String(total);
			totalRow.append(totalLabel, totalValue);
			statsGrid.appendChild(totalRow);

			/* ── online vs tournament breakdown ── */
			if ((stats.online_total ?? 0) > 0 || (stats.tournament_total ?? 0) > 0) {
				const breakdownCard = document.createElement('div');
				breakdownCard.className =
					'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4';

				const makeBreakdownRow = (label: string, w: number, l: number, t: number) => {
					const row = document.createElement('div');
					row.className = 'flex justify-between items-center py-1';
					const lbl = document.createElement('span');
					lbl.className = 'font-pixel text-[9px] text-purple-500 tracking-wider';
					lbl.textContent = label;
					const vals = document.createElement('span');
					vals.className = 'font-mono text-[10px] text-purple-300';
					const wr = t > 0 ? Math.round((w / t) * 100) : 0;
					vals.textContent = `${w}W ${l}L (${wr}%)`;
					row.append(lbl, vals);
					return row;
				};

				if ((stats.online_total ?? 0) > 0) {
					breakdownCard.appendChild(
						makeBreakdownRow(
							i18n.t('friends_online'),
							stats.online_wins ?? 0,
							stats.online_losses ?? 0,
							stats.online_total ?? 0
						)
					);
				}
				if ((stats.tournament_total ?? 0) > 0) {
					breakdownCard.appendChild(
						makeBreakdownRow(
							i18n.t('friends_tournament'),
							stats.tournament_wins ?? 0,
							stats.tournament_losses ?? 0,
							stats.tournament_total ?? 0
						)
					);
				}
				content.appendChild(breakdownCard);
			}

			/* ── match history ── */
			const matches = historyRes.match_history ?? [];
			if (matches.length > 0) {
				const historyCard = document.createElement('div');
				historyCard.className =
					'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4';
				const histTitle = document.createElement('div');
				histTitle.className =
					'font-pixel text-[10px] text-purple-500 tracking-widest uppercase mb-2 text-center';
				histTitle.textContent = i18n.t('friends_match_history');
				historyCard.appendChild(histTitle);

				const histList = document.createElement('div');
				histList.className = 'flex flex-col gap-1 max-h-48 overflow-y-auto scrollbar-thin';
				for (const m of matches.slice(0, 10)) {
					histList.appendChild(this.buildMatchRow(m));
				}
				historyCard.appendChild(histList);
				content.appendChild(historyCard);
			}

			/* ── tournament history ── */
			const tournaments = tourHistRes.tournament_history ?? [];
			if (tournaments.length > 0) {
				content.appendChild(this.buildTournamentHistoryCard(tournaments));
			}
		} catch {
			statsGrid.innerHTML = '';
			const errEl = document.createElement('div');
			errEl.className = 'col-span-3 font-mono text-[9px] text-purple-700 py-2 text-center';
			errEl.textContent = i18n.t('chat_stats_unavailable');
			statsGrid.appendChild(errEl);
		}
	}

	private async openFriendProfile(f: Friend): Promise<void> {
		this.activeConv = null;
		if (!this.msgPaneEl) return;
		this.msgPaneEl.innerHTML = '';

		/* ── header ── */
		const header = document.createElement('div');
		header.className =
			'flex items-center gap-3 px-4 py-3 border-b border-purple-900/50 flex-shrink-0';

		const headerName = document.createElement('span');
		headerName.className = 'font-pixel text-xs text-purple-200';
		headerName.textContent = f.username ?? `User #${f.user_id}`;
		header.appendChild(headerName);

		this.msgPaneEl.appendChild(header);

		/* ── scrollable content ── */
		const content = document.createElement('div');
		content.className = 'flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center gap-5';

		/* avatar */
		const avatarRing = document.createElement('div');
		avatarRing.className = [
			'relative w-36 h-36 rounded-full',
			'border-4 border-purple-600',
			'shadow-[0_0_30px_rgba(147,51,234,0.5)]',
		].join(' ');
		const avInner = this.buildAvatar(f.avatar_url, f.username ?? 'U', 'w-full h-full');
		avInner.className = 'w-full h-full rounded-full overflow-hidden';
		avatarRing.appendChild(avInner);
		if (f.is_online) {
			const dot = document.createElement('span');
			dot.className =
				'absolute bottom-1 right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-[#1F1135]';
			avatarRing.appendChild(dot);
		}
		content.appendChild(avatarRing);

		/* name + status */
		const nameSection = document.createElement('div');
		nameSection.className = 'text-center';
		const displayName = document.createElement('h2');
		displayName.className = 'font-pixel text-lg text-purple-200 tracking-wider';
		displayName.textContent = f.username ?? `User #${f.user_id}`;
		const statusBadge = document.createElement('div');
		statusBadge.className = 'flex items-center justify-center gap-1 mt-1';
		const sDot = document.createElement('span');
		sDot.className = f.is_online ? 'text-green-400 text-sm' : 'text-gray-500 text-sm';
		sDot.textContent = '⬤';
		const sText = document.createElement('span');
		sText.className = `font-mono text-xs ${f.is_online ? 'text-green-400' : 'text-gray-500'}`;
		sText.textContent = f.is_online ? i18n.t('common_online') : i18n.t('common_offline');
		statusBadge.append(sDot, sText);
		nameSection.append(displayName, statusBadge);
		content.appendChild(nameSection);

		/* info card (member since + email placeholder) */
		const infoCard = document.createElement('div');
		infoCard.className =
			'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4 flex flex-col gap-2';

		const memberRow = document.createElement('div');
		memberRow.className = 'flex justify-between items-center';
		const memberLabel = document.createElement('span');
		memberLabel.className = 'font-pixel text-[10px] text-purple-600 tracking-wider';
		memberLabel.textContent = i18n.t('friends_member_since');
		const memberValue = document.createElement('span');
		memberValue.className = 'font-mono text-xs text-purple-300';
		memberValue.textContent = f.friends_since
			? new Date(f.friends_since).toLocaleDateString()
			: '—';
		memberRow.append(memberLabel, memberValue);
		infoCard.appendChild(memberRow);
		content.appendChild(infoCard);

		/* stats card */
		const statsCard = document.createElement('div');
		statsCard.className =
			'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4';
		const statsTitle = document.createElement('div');
		statsTitle.className =
			'font-pixel text-[10px] text-purple-500 tracking-widest uppercase mb-3 text-center';
		statsTitle.textContent = i18n.t('friends_stats');
		statsCard.appendChild(statsTitle);
		const statsGrid = document.createElement('div');
		statsGrid.className = 'grid grid-cols-3 gap-4 text-center';
		const loadingEl = document.createElement('div');
		loadingEl.className = 'col-span-3 font-mono text-xs text-purple-700 py-2';
		loadingEl.textContent = '...';
		statsGrid.appendChild(loadingEl);
		statsCard.appendChild(statsGrid);
		content.appendChild(statsCard);

		/* action buttons */
		const actions = document.createElement('div');
		actions.className = 'flex gap-2 mt-2';

		const msgBtn = document.createElement('button');
		msgBtn.className = [
			'flex items-center gap-1.5 px-4 py-2 font-pixel text-[8px]',
			'bg-purple-700 hover:bg-purple-600 active:bg-purple-800',
			'border border-purple-500 hover:border-purple-300',
			'text-purple-100 rounded transition-all duration-150 focus:outline-none',
		].join(' ');
		msgBtn.textContent = `💬 ${i18n.t('friends_message_btn')}`;
		msgBtn.addEventListener('click', () => {
			const existing = this.conversations.find((c) => c.user_id === f.user_id);
			const conv: Conversation = existing ?? {
				user_id: f.user_id,
				username: f.username,
				avatar_url: f.avatar_url,
				status: f.is_online ? 'online' : 'offline',
				last_message: null,
				last_message_at: null,
				unread_count: 0,
			};
			if (!existing) this.conversations.unshift(conv);
			this.switchTab('messages');
			this.renderConvList();
			this.openConversation(conv);
		});

		const removeBtn = document.createElement('button');
		removeBtn.className = [
			'px-3 py-2 font-pixel text-[8px]',
			'bg-red-900/20 hover:bg-red-800/30',
			'border border-red-900 text-red-500',
			'rounded transition-all duration-150 focus:outline-none',
		].join(' ');
		removeBtn.textContent = i18n.t('chat_remove');
		removeBtn.addEventListener('click', async () => {
			if (!confirm('Remove friend?')) return;
			await apiRemoveFriend(f.user_id).catch(() => {});
			this.loadFriends().catch(() => {});
			this.resetRightPanel();
		});

		const blockBtn = document.createElement('button');
		blockBtn.className = [
			'px-3 py-2 font-pixel text-[8px]',
			'bg-red-950/40 hover:bg-red-900/40',
			'border border-red-900 text-red-600 hover:text-red-400',
			'rounded transition-all duration-150 focus:outline-none',
		].join(' ');
		blockBtn.textContent = i18n.t('chat_block');
		blockBtn.addEventListener('click', async () => {
			if (!confirm('Block this user?')) return;
			await apiBlockUser(f.user_id).catch(() => {});
			this.loadFriends().catch(() => {});
			this.resetRightPanel();
		});

		actions.append(msgBtn, removeBtn, blockBtn);
		content.appendChild(actions);

		this.msgPaneEl.appendChild(content);

		/* ── fetch profile + stats ── */
		try {
			const [statsRes, historyRes, tourHistRes] = await Promise.all([
				apiGetUserStats(f.user_id),
				apiGetUserMatchHistory(f.user_id),
				apiGetUserTournamentHistory(f.user_id),
			]);

			const stats = statsRes.stats;
			statsGrid.innerHTML = '';

			const wins = stats?.wins ?? 0;
			const losses = stats?.losses ?? 0;
			const total = stats?.total_games ?? wins + losses;
			const winrate = total > 0 ? Math.round((wins / total) * 100) : 0;

			const makeStatBox = (label: string, value: string, color: string) => {
				const box = document.createElement('div');
				box.className = 'flex flex-col items-center gap-1';
				const val = document.createElement('span');
				val.className = `font-pixel text-lg ${color}`;
				val.textContent = value;
				const lab = document.createElement('span');
				lab.className = 'font-pixel text-[9px] text-purple-600 tracking-wider';
				lab.textContent = label;
				box.append(val, lab);
				return box;
			};

			statsGrid.appendChild(makeStatBox(i18n.t('friends_wins'), String(wins), 'text-green-400'));
			statsGrid.appendChild(makeStatBox(i18n.t('friends_losses'), String(losses), 'text-red-400'));
			statsGrid.appendChild(makeStatBox(i18n.t('friends_winrate'), `${winrate}%`, 'text-cyan-400'));

			const totalRow = document.createElement('div');
			totalRow.className = 'col-span-3 mt-2 pt-2 border-t border-purple-900/30 text-center';
			const totalLabel = document.createElement('span');
			totalLabel.className = 'font-mono text-xs text-purple-600';
			totalLabel.textContent = `${i18n.t('friends_total_games')}: `;
			const totalValue = document.createElement('span');
			totalValue.className = 'font-mono text-xs text-purple-300';
			totalValue.textContent = String(total);
			totalRow.append(totalLabel, totalValue);
			statsGrid.appendChild(totalRow);

			/* ── online vs tournament breakdown ── */
			if ((stats.online_total ?? 0) > 0 || (stats.tournament_total ?? 0) > 0) {
				const breakdownCard = document.createElement('div');
				breakdownCard.className =
					'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4 mt-0';

				const makeBreakdownRow = (label: string, w: number, l: number, t: number) => {
					const row = document.createElement('div');
					row.className = 'flex justify-between items-center py-1';
					const lbl = document.createElement('span');
					lbl.className = 'font-pixel text-[9px] text-purple-500 tracking-wider';
					lbl.textContent = label;
					const vals = document.createElement('span');
					vals.className = 'font-mono text-[10px] text-purple-300';
					const wr = t > 0 ? Math.round((w / t) * 100) : 0;
					vals.textContent = `${w}W ${l}L (${wr}%)`;
					row.append(lbl, vals);
					return row;
				};

				if ((stats.online_total ?? 0) > 0) {
					breakdownCard.appendChild(
						makeBreakdownRow(
							i18n.t('friends_online'),
							stats.online_wins ?? 0,
							stats.online_losses ?? 0,
							stats.online_total ?? 0
						)
					);
				}
				if ((stats.tournament_total ?? 0) > 0) {
					breakdownCard.appendChild(
						makeBreakdownRow(
							i18n.t('friends_tournament'),
							stats.tournament_wins ?? 0,
							stats.tournament_losses ?? 0,
							stats.tournament_total ?? 0
						)
					);
				}
				content.insertBefore(breakdownCard, actions);
			}

			/* ── match history ── */
			const matches = historyRes.match_history ?? [];
			if (matches.length > 0) {
				const historyCard = document.createElement('div');
				historyCard.className =
					'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4 mt-0';
				const histTitle = document.createElement('div');
				histTitle.className =
					'font-pixel text-[10px] text-purple-500 tracking-widest uppercase mb-2 text-center';
				histTitle.textContent = i18n.t('friends_match_history');
				historyCard.appendChild(histTitle);

				const histList = document.createElement('div');
				histList.className = 'flex flex-col gap-1 max-h-40 overflow-y-auto scrollbar-thin';

				for (const m of matches.slice(0, 10)) {
					histList.appendChild(this.buildMatchRow(m));
				}

				historyCard.appendChild(histList);
				content.insertBefore(historyCard, actions);
			}

			/* ── tournament history ── */
			const tournaments = tourHistRes.tournament_history ?? [];
			if (tournaments.length > 0) {
				const tourCard = this.buildTournamentHistoryCard(tournaments);
				tourCard.classList.add('mt-0');
				content.insertBefore(tourCard, actions);
			}
		} catch {
			statsGrid.innerHTML = '';
			const errEl = document.createElement('div');
			errEl.className = 'col-span-3 font-mono text-[9px] text-purple-700 py-2 text-center';
			errEl.textContent = i18n.t('chat_stats_unavailable');
			statsGrid.appendChild(errEl);
		}
	}

	private buildMatchRow(m: MatchHistoryEntry): HTMLDivElement {
		const row = document.createElement('div');
		const resultColor =
			m.result === 'win'
				? 'border-l-green-500'
				: m.result === 'loss'
					? 'border-l-red-500'
					: 'border-l-yellow-500';
		row.className = `flex items-center justify-between px-3 py-2 border-l-2 ${resultColor} bg-purple-950/30 rounded-r`;

		const left = document.createElement('div');
		left.className = 'flex items-center gap-2 min-w-0';

		const modeTag = document.createElement('span');
		modeTag.className = `font-pixel text-[8px] px-1.5 py-0.5 rounded ${m.mode === 'tournament' ? 'bg-yellow-900/40 text-yellow-500' : 'bg-cyan-900/40 text-cyan-400'}`;
		modeTag.textContent = m.mode === 'tournament' ? 'T' : 'O';

		const oppName = document.createElement('span');
		oppName.className = 'font-mono text-[10px] text-purple-300 truncate';
		oppName.textContent = m.opponent_username ?? `#${m.opponent_id}`;

		const dateEl = document.createElement('span');
		dateEl.className = 'font-mono text-[9px] text-purple-600';
		dateEl.textContent = m.played_at
			? new Date(m.played_at).toLocaleDateString(undefined, {
					year: 'numeric',
					month: 'short',
					day: 'numeric',
				})
			: '';

		left.append(modeTag, oppName, dateEl);

		const right = document.createElement('div');
		right.className = 'flex items-center gap-2 flex-shrink-0';

		const score = document.createElement('span');
		score.className = 'font-mono text-xs text-purple-200';
		score.textContent = `${m.user_score}-${m.opponent_score}`;

		const resultBadge = document.createElement('span');
		const rColor =
			m.result === 'win'
				? 'text-green-400'
				: m.result === 'loss'
					? 'text-red-400'
					: 'text-yellow-400';
		resultBadge.className = `font-pixel text-[9px] ${rColor} w-6 text-right`;
		resultBadge.textContent = m.result === 'win' ? 'W' : m.result === 'loss' ? 'L' : 'D';

		right.append(score, resultBadge);
		row.append(left, right);
		return row;
	}

	private buildTournamentHistoryCard(tournaments: TournamentHistoryEntry[]): HTMLDivElement {
		const card = document.createElement('div');
		card.className = 'w-full max-w-sm bg-black/40 border border-purple-800/50 rounded-lg px-5 py-4';

		const title = document.createElement('div');
		title.className =
			'font-pixel text-[10px] text-purple-500 tracking-widest uppercase mb-3 text-center';
		title.textContent = i18n.t('friends_tournament_history');
		card.appendChild(title);

		const list = document.createElement('div');
		list.className = 'flex flex-col gap-2 max-h-52 overflow-y-auto scrollbar-thin';

		for (const t of tournaments) {
			const row = document.createElement('div');
			const placement = t.placement;

			// Placement color/label
			let placeColor = 'border-l-purple-900';
			let placeLabel = 'ELIMINATED';
			if (placement === 1) {
				placeColor = 'border-l-yellow-500';
				placeLabel = '🥇 1ST';
			} else if (placement === 2) {
				placeColor = 'border-l-gray-400';
				placeLabel = '🥈 2ND';
			}

			row.className = `flex flex-col gap-0.5 px-3 py-2 border-l-2 ${placeColor} bg-purple-950/30 rounded-r`;

			// Top row: name + placement badge
			const topRow = document.createElement('div');
			topRow.className = 'flex items-center justify-between gap-2';

			const nameEl = document.createElement('span');
			nameEl.className = 'font-mono text-[10px] text-purple-200 truncate flex-1';
			nameEl.textContent = t.tournament_name;

			const placeBadge = document.createElement('span');
			const badgeColor =
				placement === 1 ? 'text-yellow-400' : placement === 2 ? 'text-gray-400' : 'text-purple-700';
			placeBadge.className = `font-pixel text-[8px] ${badgeColor} flex-shrink-0`;
			placeBadge.textContent = placeLabel;

			topRow.append(nameEl, placeBadge);

			// Bottom row: date + player count
			const botRow = document.createElement('div');
			botRow.className = 'flex items-center justify-between gap-2';

			const dateEl = document.createElement('span');
			dateEl.className = 'font-mono text-[9px] text-purple-600';
			const dateStr = t.finished_at
				? new Date(t.finished_at).toLocaleDateString(undefined, {
						year: 'numeric',
						month: 'short',
						day: 'numeric',
					})
				: t.created_at
					? new Date(t.created_at).toLocaleDateString(undefined, {
							year: 'numeric',
							month: 'short',
							day: 'numeric',
						})
					: '—';
			dateEl.textContent = dateStr;

			const sizeEl = document.createElement('span');
			sizeEl.className = 'font-pixel text-[8px] text-purple-700';
			sizeEl.textContent = `${t.max_players}P`;

			botRow.append(dateEl, sizeEl);

			row.append(topRow, botRow);
			list.appendChild(row);
		}

		card.appendChild(list);
		return card;
	}

	private resetRightPanel(): void {
		if (!this.msgPaneEl) return;
		this.msgPaneEl.innerHTML = '';
		const empty = document.createElement('div');
		empty.className = 'flex flex-col items-center justify-center flex-1 gap-3 text-center px-6';
		this.emptyRightEl = empty;
		const emptyIcon = document.createElement('div');
		emptyIcon.className = 'text-5xl opacity-20';
		emptyIcon.textContent = '👥';
		const emptyText = document.createElement('p');
		emptyText.className =
			'font-pixel text-[9px] text-purple-600 leading-relaxed uppercase tracking-widest';
		emptyText.textContent = i18n.t('friends_select_friend');
		empty.append(emptyIcon, emptyText);
		this.msgPaneEl.appendChild(empty);
	}

	/* ── Sidebar toggle (mobile) ── */

	private toggleSidebar(): void {
		if (this.sidebarOpen) this.closeSidebar();
		else this.openSidebar();
	}

	private openSidebar(): void {
		if (this.sidebarOpen || !this.leftPanelEl) return;
		this.sidebarOpen = true;
		this.leftPanelEl.classList.remove('-translate-x-full');
		this.leftPanelEl.classList.add('translate-x-0');

		/* dark overlay behind sidebar */
		const overlay = document.createElement('div');
		overlay.className = 'fixed inset-0 z-30 bg-black/60 md:hidden transition-opacity duration-300';
		overlay.addEventListener('click', () => this.closeSidebar());
		this.sidebarOverlayEl = overlay;
		this.el.appendChild(overlay);
	}

	private closeSidebar(): void {
		if (!this.sidebarOpen || !this.leftPanelEl) return;
		this.sidebarOpen = false;
		this.leftPanelEl.classList.remove('translate-x-0');
		this.leftPanelEl.classList.add('-translate-x-full');

		if (this.sidebarOverlayEl) {
			this.sidebarOverlayEl.remove();
			this.sidebarOverlayEl = null;
		}
	}

	private onFriendPresence(userId: number, online: boolean): void {
		const f = this.friends.find((f) => f.user_id === userId);
		if (f) {
			f.is_online = online;
			if (this.activeTab === 'friends') this.renderFriendsTab();
		}
		const conv = this.conversations.find((c) => c.user_id === userId);
		if (conv) {
			conv.status = online ? 'online' : 'offline';
			this.renderConvList();
		}
		if (this.activeConv?.user_id === userId && this.statusDotEl && this.headerStatusEl) {
			const cls = online ? 'text-green-400' : 'text-gray-500';
			this.statusDotEl.className = cls;
			this.headerStatusEl.className = cls;
			this.headerStatusEl.textContent = online ? i18n.t('common_online') : i18n.t('common_offline');
		}
	}

	private async refreshFriendStatus(userId: number): Promise<void> {
		if (!this.actionBarEl) return;
		try {
			const { status } = await apiGetFriendStatus(userId);
			this.activeConvStatus = status;
			this.renderActionBar(userId, status);
		} catch {
			/* ignore */
		}
	}

	private renderActionBar(userId: number, status: FriendStatus): void {
		const bar = this.actionBarEl;
		if (!bar) return;
		bar.innerHTML = '';

		const mkBtn = (label: string, cls: string, onClick: () => void) => {
			const b = document.createElement('button');
			b.className = `font-pixel text-[7px] px-2 py-1 rounded border focus:outline-none transition-all duration-150 ${cls}`;
			b.textContent = label;
			b.addEventListener('click', onClick);
			return b;
		};

		if (status === 'none') {
			bar.appendChild(
				mkBtn(
					'+ ' + i18n.t('chat_add_friend'),
					'bg-purple-800/40 hover:bg-purple-700/60 border-purple-700 text-purple-300',
					async () => {
						await apiSendFriendRequest(userId).catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
		} else if (status === 'friends') {
			bar.appendChild(
				mkBtn(
					i18n.t('chat_friends_badge'),
					'bg-green-900/30 border-green-800 text-green-500 cursor-default',
					() => {}
				)
			);
			bar.appendChild(
				mkBtn(
					i18n.t('chat_unfriend'),
					'bg-red-900/20 hover:bg-red-800/30 border-red-900 text-red-500',
					async () => {
						if (!confirm('Remove friend?')) return;
						await apiRemoveFriend(userId).catch(() => {});
						this.loadFriends().catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
		} else if (status === 'request_sent') {
			bar.appendChild(
				mkBtn('● ' + i18n.t('chat_pending'), 'border-yellow-800 text-yellow-500 cursor-default', () => {})
			);
			bar.appendChild(
				mkBtn(
					i18n.t('chat_cancel'),
					'bg-red-900/20 hover:bg-red-800/30 border-red-900 text-red-400',
					async () => {
						await apiRemoveFriend(userId).catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
		} else if (status === 'request_received') {
			bar.appendChild(
				mkBtn(
					i18n.t('chat_accept'),
					'bg-green-800/40 hover:bg-green-700/50 border-green-700 text-green-300',
					async () => {
						await apiAcceptFriendRequest(userId).catch(() => {});
						this.loadFriends().catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
			bar.appendChild(
				mkBtn(
					i18n.t('chat_reject'),
					'bg-red-900/20 hover:bg-red-800/30 border-red-900 text-red-400',
					async () => {
						await apiRemoveFriend(userId).catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
		} else if (status === 'blocked_by_me') {
			bar.appendChild(mkBtn(i18n.t('chat_blocked'), 'border-gray-800 text-gray-500 cursor-default', () => {}));
			bar.appendChild(
				mkBtn(
					i18n.t('chat_unblock'),
					'bg-purple-800/40 hover:bg-purple-700/60 border-purple-700 text-purple-400',
					async () => {
						await apiUnblockUser(userId).catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
			return;
		}

		if (status !== 'blocked_by_them') {
			bar.appendChild(
				mkBtn(
					i18n.t('chat_block'),
					'bg-red-950/40 hover:bg-red-900/40 border-red-900 text-red-600 hover:text-red-400',
					async () => {
						if (!confirm('Block this user?')) return;
						await apiBlockUser(userId).catch(() => {});
						this.loadFriends().catch(() => {});
						this.refreshFriendStatus(userId).catch(() => {});
					}
				)
			);
		}
	}
}