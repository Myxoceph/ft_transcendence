export type Locale = 'en' | 'tr' | 'fr';

export interface Translations {
	menu_local: string;
	menu_tournament: string;
	menu_settings: string;
	menu_online: string;
	menu_chat: string;
	menu_play: string;
	menu_back: string;
	menu_edit_profile: string;
	menu_insert_coin: string;
	menu_logout: string;

	auth_login: string;
	auth_register: string;
	auth_email: string;
	auth_password: string;
	auth_username: string;
	auth_email_placeholder: string;
	auth_pass_placeholder: string;
	auth_google: string;
	auth_or: string;
	auth_login_fail: string;
	auth_reg_fail: string;
	auth_loading: string;

	profile_setup_title: string;
	profile_edit_title: string;
	profile_setup_subtitle: string;
	profile_edit_subtitle: string;
	profile_back: string;
	profile_uploading: string;
	profile_avatar_updated: string;
	profile_avatar_hint: string;
	profile_username_label: string;
	profile_username_ph: string;
	profile_username_rules: string;
	profile_save_continue: string;
	profile_save: string;
	profile_saving: string;
	profile_save_failed: string;
	profile_email_label: string;
	profile_email_invalid: string;
	profile_email_saved: string;
	profile_password_label: string;
	profile_password_current: string;
	profile_password_new: string;
	profile_password_confirm: string;
	profile_password_rules: string;
	profile_password_save: string;
	profile_password_current_required: string;
	profile_password_min_length: string;
	profile_password_mismatch: string;
	profile_password_saved: string;

	settings_title: string;
	settings_display: string;
	settings_audio: string;
	settings_controls: string;
	settings_language: string;
	settings_scanlines: string;
	settings_crt: string;
	settings_fullscreen: string;
	settings_sfx: string;
	settings_music: string;
	settings_p1_up: string;
	settings_p1_down: string;
	settings_p2_up: string;
	settings_p2_down: string;
	settings_discard: string;
	settings_save: string;
	settings_toggle_fs: string;
	settings_press: string;

	common_on: string;
	common_off: string;
	common_back: string;
	common_connected: string;
	common_offline: string;
	common_online: string;
	common_or: string;

	chat_title: string;
	chat_new: string;
	chat_type: string;
	chat_no_conv: string;
	chat_send: string;
	chat_esc_back: string;
	chat_enter_send: string;
	chat_friends: string;
	chat_messages: string;
	chat_blocked: string;
	chat_block: string;
	chat_unblock: string;
	chat_add_friend: string;
	chat_remove: string;
	chat_accept: string;
	chat_search_users: string;
	chat_no_friends: string;
	chat_pending: string;
	chat_sent: string;
	chat_failed_msgs: string;
	chat_start_conv: string;
	chat_search_players: string;
	chat_no_players: string;
	chat_is_typing: string;
	chat_unfriend: string;
	chat_friends_badge: string;
	chat_reject: string;
	chat_cancel: string;
	chat_requests: string;
	chat_stats_unavailable: string;
	chat_confirm_remove: string;
	chat_confirm_block: string;
	chat_hint: string;

	friends_title: string;
	friends_my_profile: string;
	friends_stats: string;
	friends_wins: string;
	friends_losses: string;
	friends_winrate: string;
	friends_total_games: string;
	friends_message_btn: string;
	friends_member_since: string;
	friends_email: string;
	friends_select_friend: string;
	friends_match_history: string;
	friends_tournament_history: string;
	friends_online: string;
	friends_tournament: string;

	tournament_title: string;
	tournament_create_title: string;
	tournament_create_subtitle: string;
	tournament_name_label: string;
	tournament_name_placeholder: string;
	tournament_player_slots: string;
	tournament_name_too_short: string;
	tournament_cancel: string;
	tournament_create_btn: string;
	tournament_creating: string;
	tournament_waiting_players: string;
	tournament_id: string;
	tournament_players_count: string;
	tournament_slot: string;
	tournament_invite_friends: string;
	tournament_loading_friends: string;
	tournament_no_friends: string;
	tournament_invite: string;
	tournament_sent: string;
	tournament_invite_sent_to: string;
	tournament_start: string;
	tournament_need_more: string;
	tournament_leave: string;
	tournament_waiting_host: string;
	tournament_bracket: string;
	tournament_champion_label: string;
	tournament_champion_name: string;
	tournament_complete: string;
	tournament_players_in_comp: string;
	tournament_match_ready: string;
	tournament_vs: string;
	tournament_play_now: string;
	tournament_waiting_matches: string;
	tournament_main_menu: string;
	tournament_back_menu: string;
	tournament_new: string;
	tournament_tbd: string;
	tournament_played: string;
	tournament_final: string;
	tournament_semi_final: string;
	tournament_quarter_final: string;
	tournament_round: string;
	tournament_error: string;
	tournament_failed_friends: string;
	tournament_invited: string;
	tournament_history_title: string;
	tournament_history_empty: string;
	tournament_history_error: string;
	tournament_history_winner: string;
	tournament_history_finished: string;
	tournament_history_active: string;

	tfa_section: string;
	tfa_enabled: string;
	tfa_disabled: string;
	tfa_enable: string;
	tfa_disable: string;
	tfa_setup_title: string;
	tfa_setup_desc: string;
	tfa_verify: string;
	tfa_confirm_disable: string;
	tfa_code_ph: string;
	tfa_success_on: string;
	tfa_success_off: string;
	tfa_prompt_title: string;
	tfa_prompt_desc: string;
	tfa_authenticate: string;
	tfa_back: string;
	tfa_loading: string;
	tfa_error: string;

	game_ready: string;
	game_tap_start: string;
	game_press_space: string;
	game_paused: string;
	game_resume: string;
	game_main_menu: string;
	game_over: string;
	game_wins: string;
	game_rematch: string;
	game_back_tournament: string;
	game_waiting_opponent: string;
	game_opponent_wants_rematch: string;
	game_opponent_disconnected: string;
	game_finding_opponent: string;
	game_joining_match: string;
	game_connecting_server: string;
	game_connecting_room: string;
	game_cancel: string;
	game_online_move: string;
	game_online_disconnect: string;
	game_online_status: string;
	game_p1_move: string;
	game_p2_move: string;
	game_local_controls: string;
	game_canvas_label: string;
	game_back_tournament_btn: string;

	invite_pong_title: string;
	invite_wants_play: string;
	invite_accept: string;
	invite_decline: string;
	invite_declined: string;
	invite_friend_request: string;
	invite_tournament_title: string;
	invite_tournament_msg: string;
	invite_champion_results: string;
}

const en: Translations = {
	menu_local: 'LOCAL MULTIPLAYER',
	menu_tournament: 'TOURNAMENT',
	menu_settings: 'SETTINGS',
	menu_online: 'ONLINE MULTIPLAYER',
	menu_chat: 'SOCIAL',
	menu_play: 'PLAY',
	menu_back: '← BACK',
	menu_edit_profile: 'EDIT PROFILE',
	menu_insert_coin: '— INSERT COIN —',
	menu_logout: '[LOGOUT]',

	auth_login: 'LOGIN',
	auth_register: 'REGISTER',
	auth_email: 'EMAIL',
	auth_password: 'PASSWORD',
	auth_username: 'USERNAME',
	auth_email_placeholder: 'your@email.com',
	auth_pass_placeholder: '••••••••',
	auth_google: 'CONTINUE WITH GOOGLE',
	auth_or: 'OR',
	auth_login_fail: 'Login failed',
	auth_reg_fail: 'Registration failed',
	auth_loading: 'LOADING...',

	profile_setup_title: 'SETUP PROFILE',
	profile_edit_title: 'EDIT PROFILE',
	profile_setup_subtitle: 'Choose a username to get started.',
	profile_edit_subtitle: 'Update your display name or avatar.',
	profile_back: '← BACK TO MENU',
	profile_uploading: 'UPLOADING...',
	profile_avatar_updated: '✓ AVATAR UPDATED',
	profile_avatar_hint: 'JPEG · PNG · GIF · WEBP · MAX 5MB',
	profile_username_label: 'USERNAME',
	profile_username_ph: 'your_alias',
	profile_username_rules: '3–20 chars · a-z A-Z 0-9 _ -',
	profile_save_continue: 'CONTINUE →',
	profile_save: 'SAVE',
	profile_saving: 'SAVING...',
	profile_save_failed: 'SAVE FAILED',
	profile_email_label: 'EMAIL',
	profile_email_invalid: 'INVALID EMAIL ADDRESS',
	profile_email_saved: 'EMAIL SAVED',
	profile_password_label: 'CHANGE PASSWORD',
	profile_password_current: 'Current password',
	profile_password_new: 'New password',
	profile_password_confirm: 'Confirm new password',
	profile_password_rules: 'Minimum 8 characters',
	profile_password_save: 'CHANGE PASSWORD',
	profile_password_current_required: 'ENTER CURRENT PASSWORD',
	profile_password_min_length: 'MIN 8 CHARACTERS',
	profile_password_mismatch: 'PASSWORDS DO NOT MATCH',
	profile_password_saved: 'PASSWORD CHANGED',

	settings_title: 'SETTINGS',
	settings_display: 'DISPLAY',
	settings_audio: 'AUDIO',
	settings_controls: 'CONTROLS',
	settings_language: 'LANGUAGE',
	settings_scanlines: 'Scanlines',
	settings_crt: 'CRT Effect',
	settings_fullscreen: 'Fullscreen',
	settings_sfx: 'SFX Volume',
	settings_music: 'Music Volume',
	settings_p1_up: 'Player 1 Up',
	settings_p1_down: 'Player 1 Down',
	settings_p2_up: 'Player 2 Up',
	settings_p2_down: 'Player 2 Down',
	settings_discard: 'DISCARD',
	settings_save: 'SAVE & RETURN',
	settings_toggle_fs: 'TOGGLE [F]',
	settings_press: '[ PRESS ]',

	common_on: 'ON',
	common_off: 'OFF',
	common_back: '◀ BACK',
	common_connected: '⬤ CONNECTED',
	common_offline: '● OFFLINE',
	common_online: 'Online',
	common_or: 'OR',

	chat_title: 'LIVE CHAT',
	chat_new: '+ NEW',
	chat_type: 'Type a message...',
	chat_no_conv: 'No conversations yet.\nClick + NEW to start one.',
	chat_send: 'SEND',
	chat_esc_back: '[ESC] to go back',
	chat_enter_send: '[ENTER] to send',
	chat_friends: 'FRIENDS',
	chat_messages: 'MESSAGES',
	chat_blocked: 'BLOCKED',
	chat_block: 'BLOCK',
	chat_unblock: 'UNBLOCK',
	chat_add_friend: 'ADD FRIEND',
	chat_remove: 'REMOVE',
	chat_accept: 'ACCEPT',
	chat_search_users: 'Search users...',
	chat_no_friends: 'No friends yet.\nOpen a chat and add people!',
	chat_pending: 'PENDING',
	chat_sent: 'SENT',
	chat_failed_msgs: 'Failed to load messages',
	chat_start_conv: 'Start a Conversation',
	chat_search_players: 'Search players…',
	chat_no_players: 'No players found',
	chat_is_typing: 'is typing',
	chat_unfriend: 'UNFRIEND',
	chat_friends_badge: '✓ FRIENDS',
	chat_reject: 'REJECT',
	chat_cancel: 'CANCEL',
	chat_requests: 'Requests',
	chat_stats_unavailable: 'Stats unavailable',
	chat_confirm_remove: 'Remove friend?',
	chat_confirm_block: 'Block this user?',
	chat_hint: '[ESC] to go back  •  [ENTER] to send',

	friends_title: 'SOCIAL',
	friends_my_profile: 'MY PROFILE',
	friends_stats: 'STATS',
	friends_wins: 'WINS',
	friends_losses: 'LOSSES',
	friends_winrate: 'WIN RATE',
	friends_total_games: 'TOTAL GAMES',
	friends_message_btn: 'MESSAGE',
	friends_member_since: 'FRIENDS SINCE',
	friends_email: 'EMAIL',
	friends_select_friend: 'Select a friend\nto view their profile',
	friends_match_history: 'MATCH HISTORY',
	friends_tournament_history: 'TOURNAMENT HISTORY',
	friends_online: 'ONLINE',
	friends_tournament: 'TOURNAMENT',

	tournament_title: 'TOURNAMENT',
	tournament_create_title: 'CREATE ONLINE TOURNAMENT',
	tournament_create_subtitle: 'Invite friends and compete in real-time',
	tournament_name_label: 'TOURNAMENT NAME',
	tournament_name_placeholder: 'e.g. Friday Night Pong',
	tournament_player_slots: 'PLAYER SLOTS',
	tournament_name_too_short: '> NAME TOO SHORT (min 2 chars)',
	tournament_cancel: 'CANCEL',
	tournament_create_btn: 'CREATE TOURNAMENT',
	tournament_creating: 'CREATING...',
	tournament_waiting_players: 'Waiting for players',
	tournament_id: 'TOURNAMENT ID',
	tournament_players_count: 'PLAYERS',
	tournament_slot: 'SLOT',
	tournament_invite_friends: 'INVITE FRIENDS',
	tournament_loading_friends: 'Loading friends...',
	tournament_no_friends: 'No friends available to invite',
	tournament_invite: 'INVITE',
	tournament_sent: 'SENT',
	tournament_invite_sent_to: 'Invite sent to',
	tournament_start: 'START TOURNAMENT',
	tournament_need_more: 'NEED MORE PLAYERS',
	tournament_leave: 'LEAVE',
	tournament_waiting_host: 'WAITING FOR HOST TO START...',
	tournament_bracket: 'BRACKET',
	tournament_champion_label: 'Tournament Champion',
	tournament_champion_name: 'Champion',
	tournament_complete: 'Complete',
	tournament_players_in_comp: 'players in competition',
	tournament_match_ready: '▶ YOUR MATCH IS READY!',
	tournament_vs: 'VS',
	tournament_play_now: 'PLAY NOW →',
	tournament_waiting_matches: '⏳ WAITING FOR OTHER MATCHES TO COMPLETE…',
	tournament_main_menu: 'MAIN MENU',
	tournament_back_menu: 'BACK TO MENU',
	tournament_new: 'NEW TOURNAMENT',
	tournament_tbd: 'TBD',
	tournament_played: 'PLAYED',
	tournament_final: 'FINAL',
	tournament_semi_final: 'SEMI-FINAL',
	tournament_quarter_final: 'QUARTER-FINAL',
	tournament_round: 'ROUND',
	tournament_error: 'ERROR',
	tournament_failed_friends: 'Failed to load friends',
	tournament_invited: 'INVITED...',
	tournament_history_title: 'PAST TOURNAMENTS',
	tournament_history_empty: 'No tournament history yet',
	tournament_history_error: 'Failed to load tournament history',
	tournament_history_winner: 'WINNER',
	tournament_history_finished: 'FINISHED',
	tournament_history_active: 'ACTIVE',

	tfa_section: 'TWO-FACTOR AUTH (2FA)',
	tfa_enabled: '✓ 2FA ENABLED',
	tfa_disabled: '✗ 2FA DISABLED',
	tfa_enable: 'ENABLE 2FA',
	tfa_disable: 'DISABLE 2FA',
	tfa_setup_title: 'SCAN QR CODE',
	tfa_setup_desc:
		'Scan with Google Authenticator or Authy, then enter the 6-digit code to confirm.',
	tfa_verify: 'VERIFY & ENABLE',
	tfa_confirm_disable: 'DISABLE',
	tfa_code_ph: '000000',
	tfa_success_on: '✓ 2FA ACTIVATED',
	tfa_success_off: '✓ 2FA DEACTIVATED',
	tfa_prompt_title: 'AUTHENTICATION REQUIRED',
	tfa_prompt_desc: 'Enter the 6-digit code from your authenticator app.',
	tfa_authenticate: 'VERIFY CODE',
	tfa_back: '← BACK TO LOGIN',
	tfa_loading: 'VERIFYING...',
	tfa_error: 'Invalid code. Try again.',

	game_ready: 'READY?',
	game_tap_start: 'TAP TO START',
	game_press_space: 'PRESS SPACE TO START',
	game_paused: 'PAUSED',
	game_resume: 'RESUME',
	game_main_menu: 'MAIN MENU',
	game_over: 'GAME OVER',
	game_wins: 'WINS!',
	game_rematch: 'REMATCH',
	game_back_tournament: 'BACK TO TOURNAMENT →',
	game_waiting_opponent: 'WAITING FOR OPPONENT...',
	game_opponent_wants_rematch: 'OPPONENT WANTS REMATCH!',
	game_opponent_disconnected: 'OPPONENT DISCONNECTED',
	game_finding_opponent: 'FINDING OPPONENT...',
	game_joining_match: 'JOINING MATCH...',
	game_connecting_server: 'connecting to server',
	game_connecting_room: 'connecting to room',
	game_cancel: 'CANCEL',
	game_online_move: 'A/D or ←/→ — MOVE',
	game_online_disconnect: '[ESC] DISCONNECT',
	game_online_status: '● ONLINE',
	game_p1_move: 'P1 MOVE',
	game_p2_move: 'P2 MOVE',
	game_local_controls: '[ESC]/[P] PAUSE · [F] FULLSCREEN',
	game_canvas_label: 'Pong game canvas',
	game_back_tournament_btn: 'BACK TO TOURNAMENT',

	invite_pong_title: '🎮 PONG INVITE',
	invite_wants_play: 'WANTS TO PLAY!',
	invite_accept: 'ACCEPT',
	invite_decline: 'DECLINE',
	invite_declined: 'DECLINED YOUR INVITE',
	invite_friend_request: '👤 NEW FRIEND REQUEST',
	invite_tournament_title: '🏆 TOURNAMENT INVITE',
	invite_tournament_msg: 'INVITES YOU TO',
	invite_champion_results: 'Return to tournament to see results',
};

const tr: Translations = {
	menu_local: 'YEREL ÇOKLU OYUNCU',
	menu_tournament: 'TURNUVA',
	menu_settings: 'AYARLAR',
	menu_online: 'ÇEVRIMIÇI ÇOKLU OYUNCU',
	menu_chat: 'SOSYAL',
	menu_play: 'OYNA',
	menu_back: '← GERİ',
	menu_edit_profile: 'PROFİL DÜZENLE',
	menu_insert_coin: '— PARA YATIRIN —',
	menu_logout: '[ÇIKIŞ]',

	auth_login: 'GİRİŞ',
	auth_register: 'KAYIT OL',
	auth_email: 'E-POSTA',
	auth_password: 'ŞİFRE',
	auth_username: 'KULLANICI ADI',
	auth_email_placeholder: 'eposta@adresin.com',
	auth_pass_placeholder: '••••••••',
	auth_google: 'GOOGLE İLE DEVAM ET',
	auth_or: 'VEYA',
	auth_login_fail: 'Giriş başarısız',
	auth_reg_fail: 'Kayıt başarısız',
	auth_loading: 'YÜKLENİYOR...',

	profile_setup_title: 'PROFİL OLUŞTUR',
	profile_edit_title: 'PROFİL DÜZENLE',
	profile_setup_subtitle: 'Başlamak için bir kullanıcı adı seçin.',
	profile_edit_subtitle: 'Görünen adınızı ya da avatarınızı güncelleyin.',
	profile_back: '← MENÜYE DÖN',
	profile_uploading: 'YÜKLENİYOR...',
	profile_avatar_updated: '✓ AVATAR GÜNCELLENDİ',
	profile_avatar_hint: 'JPEG · PNG · GIF · WEBP · MAKS 5MB',
	profile_username_label: 'KULLANICI ADI',
	profile_username_ph: 'takma_adın',
	profile_username_rules: '3–20 karakter · a-z A-Z 0-9 _ -',
	profile_save_continue: 'DEVAM ET →',
	profile_save: 'KAYDET',
	profile_saving: 'KAYDEDİLİYOR...',
	profile_save_failed: 'KAYIT BAŞARISIZ',
	profile_email_label: 'E-POSTA',
	profile_email_invalid: 'GEÇERSİZ E-POSTA ADRESİ',
	profile_email_saved: 'E-POSTA KAYDEDİLDİ',
	profile_password_label: 'ŞİFRE DEĞİŞTİR',
	profile_password_current: 'Mevcut şifre',
	profile_password_new: 'Yeni şifre',
	profile_password_confirm: 'Yeni şifre tekrar',
	profile_password_rules: 'Minimum 8 karakter',
	profile_password_save: 'ŞİFRE DEĞİŞTİR',
	profile_password_current_required: 'MEVCUT ŞİFREYİ GİRİN',
	profile_password_min_length: 'MİNİMUM 8 KARAKTER',
	profile_password_mismatch: 'ŞİFRELER UYUŞMUYOR',
	profile_password_saved: 'ŞİFRE DEĞİŞTİRİLDİ',

	settings_title: 'AYARLAR',
	settings_display: 'EKRAN',
	settings_audio: 'SES',
	settings_controls: 'KONTROLLER',
	settings_language: 'DİL',
	settings_scanlines: 'Tarama Çizgileri',
	settings_crt: 'CRT Efekti',
	settings_fullscreen: 'Tam Ekran',
	settings_sfx: 'Efekt Sesi',
	settings_music: 'Müzik Sesi',
	settings_p1_up: 'Oyuncu 1 Yukarı',
	settings_p1_down: 'Oyuncu 1 Aşağı',
	settings_p2_up: 'Oyuncu 2 Yukarı',
	settings_p2_down: 'Oyuncu 2 Aşağı',
	settings_discard: 'İPTAL',
	settings_save: 'KAYDET & ÇIKIŞ',
	settings_toggle_fs: 'GEÇIŞ YAP [F]',
	settings_press: '[ BASIN ]',

	common_on: 'AÇ',
	common_off: 'KAPAT',
	common_back: '◀ GERİ',
	common_connected: '⬤ BAĞLI',
	common_offline: '● ÇEVRIMDIŞI',
	common_online: 'Çevrimiçi',
	common_or: 'VEYA',

	chat_title: 'CANLI SOHBET',
	chat_new: '+ YENİ',
	chat_type: 'Mesaj yazın...',
	chat_no_conv: 'Henüz sohbet yok.\n+ YENİ ile başla.',
	chat_send: 'GÖNDER',
	chat_esc_back: '[ESC] geri dön',
	chat_enter_send: '[ENTER] gönder',
	chat_friends: 'ARKADAŞLAR',
	chat_messages: 'MESAJLAR',
	chat_blocked: 'ENGELLENDİ',
	chat_block: 'ENGELLE',
	chat_unblock: 'ENGELİ KALDIR',
	chat_add_friend: 'ARKADAŞ EKLE',
	chat_remove: 'KALDIR',
	chat_accept: 'KABUL ET',
	chat_search_users: 'Kullanıcı ara...',
	chat_no_friends: 'Henüz arkadaşın yok.\nSohbet aç ve arkadaş ekle!',
	chat_pending: 'BEKLİYOR',
	chat_sent: 'GÖNDERİLDİ',
	chat_failed_msgs: 'Mesajlar yüklenemedi',
	chat_start_conv: 'Sohbet Başlat',
	chat_search_players: 'Oyuncu ara…',
	chat_no_players: 'Oyuncu bulunamadı',
	chat_is_typing: 'yazıyor',
	chat_unfriend: 'ARKADAŞLIKTAN ÇIKAR',
	chat_friends_badge: '✓ ARKADAŞ',
	chat_reject: 'REDDET',
	chat_cancel: 'İPTAL',
	chat_requests: 'İstekler',
	chat_stats_unavailable: 'İstatistikler mevcut değil',
	chat_confirm_remove: 'Arkadaşlıktan çıkarmak istediğinize emin misiniz?',
	chat_confirm_block: 'Bu kullanıcıyı engellemek istediğinize emin misiniz?',
	chat_hint: '[ESC] geri dön  •  [ENTER] gönder',

	friends_title: 'SOSYAL',
	friends_my_profile: 'PROFİLİM',
	friends_stats: 'İSTATİSTİKLER',
	friends_wins: 'GALİBİYET',
	friends_losses: 'MAĞLUBİYET',
	friends_winrate: 'KAZANMA ORANI',
	friends_total_games: 'TOPLAM OYUN',
	friends_message_btn: 'MESAJ',
	friends_member_since: 'ARKADAŞLIK TARİHİ',
	friends_email: 'E-POSTA',
	friends_select_friend: 'Profilini görüntülemek için\nbir arkadaş seçin',
	friends_match_history: 'MAÇ GEÇMİŞİ',
	friends_tournament_history: 'TURNUVA GEÇMİŞİ',
	friends_online: 'ÇEVRİMİÇİ',
	friends_tournament: 'TURNUVA',

	tournament_title: 'TURNUVA',
	tournament_create_title: 'ÇEVRİMİÇİ TURNUVA OLUŞTUR',
	tournament_create_subtitle: 'Arkadaşlarını davet et ve gerçek zamanlı yarış',
	tournament_name_label: 'TURNUVA ADI',
	tournament_name_placeholder: 'Örn. Cuma Gecesi Pong',
	tournament_player_slots: 'OYUNCU SLOTLARI',
	tournament_name_too_short: '> İSİM ÇOK KISA (min 2 karakter)',
	tournament_cancel: 'İPTAL',
	tournament_create_btn: 'TURNUVA OLUŞTUR',
	tournament_creating: 'OLUŞTURULUYOR...',
	tournament_waiting_players: 'Oyuncular bekleniyor',
	tournament_id: 'TURNUVA ID',
	tournament_players_count: 'OYUNCULAR',
	tournament_slot: 'SLOT',
	tournament_invite_friends: 'ARKADAŞ DAVET ET',
	tournament_loading_friends: 'Arkadaşlar yükleniyor...',
	tournament_no_friends: 'Davet edilecek arkadaş yok',
	tournament_invite: 'DAVET ET',
	tournament_sent: 'GÖNDERİLDİ',
	tournament_invite_sent_to: 'Davet gönderildi:',
	tournament_start: 'TURNUVAYI BAŞLAT',
	tournament_need_more: 'DAHA FAZLA OYUNCU GEREKLİ',
	tournament_leave: 'AYRIL',
	tournament_waiting_host: 'SUNUCUNUN BAŞLATMASI BEKLENİYOR...',
	tournament_bracket: 'EŞLEŞMELER',
	tournament_champion_label: 'Turnuva Şampiyonu',
	tournament_champion_name: 'Şampiyon',
	tournament_complete: 'Tamamlandı',
	tournament_players_in_comp: 'oyuncu yarışıyor',
	tournament_match_ready: '▶ MAÇINIZ HAZIR!',
	tournament_vs: 'VS',
	tournament_play_now: 'ŞİMDİ OYNA →',
	tournament_waiting_matches: '⏳ DİĞER MAÇLARIN BİTMESİ BEKLENİYOR…',
	tournament_main_menu: 'ANA MENÜ',
	tournament_back_menu: 'MENÜYE DÖN',
	tournament_new: 'YENİ TURNUVA',
	tournament_tbd: 'BELİRSİZ',
	tournament_played: 'OYNANDI',
	tournament_final: 'FİNAL',
	tournament_semi_final: 'YARI FİNAL',
	tournament_quarter_final: 'ÇEYREK FİNAL',
	tournament_round: 'TUR',
	tournament_error: 'HATA',
	tournament_failed_friends: 'Arkadaşlar yüklenemedi',
	tournament_invited: 'DAVETLİ...',
	tournament_history_title: 'GEÇMİŞ TURNUVALAR',
	tournament_history_empty: 'Henüz turnuva geçmişi yok',
	tournament_history_error: 'Turnuva geçmişi yüklenemedi',
	tournament_history_winner: 'KAZANAN',
	tournament_history_finished: 'BİTTİ',
	tournament_history_active: 'AKTİF',

	tfa_section: 'İKİ FAKTÖRLÜ DOĞRULAMA (2FA)',
	tfa_enabled: '✓ 2FA AKTİF',
	tfa_disabled: '✗ 2FA DEVRE DIŞI',
	tfa_enable: '2FAʼYı ETKINLEŞTİR',
	tfa_disable: '2FAʼYı DEVRE DIŞI BIRAK',
	tfa_setup_title: 'QR KODU TARAT',
	tfa_setup_desc: 'Google Authenticator veya Authy ile tarayın, ardından 6 haneli kodu girin.',
	tfa_verify: 'DOĞRULA & ETKINLEŞTİR',
	tfa_confirm_disable: 'DEVRE DIŞI BIRAK',
	tfa_code_ph: '000000',
	tfa_success_on: '✓ 2FA ETKINLEŞTİRİLDİ',
	tfa_success_off: '✓ 2FA DEVRE DIŞI BIRAKILDI',
	tfa_prompt_title: 'KİMLİK DOĞRULAMASI',
	tfa_prompt_desc: 'Kimlik doğrulama uygulamanızdaki 6 haneli kodu girin.',
	tfa_authenticate: 'KODU DOĞRULA',
	tfa_back: '← GİRİŞE DÖN',
	tfa_loading: 'DOĞRULANIYOR...',
	tfa_error: 'Hatalı kod. Tekrar deneyin.',

	game_ready: 'HAZIR MISIN?',
	game_tap_start: 'BAŞLAMAK İÇİN DOKUN',
	game_press_space: 'BAŞLAMAK İÇİN BOŞLUK TUŞUNA BAS',
	game_paused: 'DURAKLATILDI',
	game_resume: 'DEVAM ET',
	game_main_menu: 'ANA MENÜ',
	game_over: 'OYUN BİTTİ',
	game_wins: 'KAZANDI!',
	game_rematch: 'TEKRAR OYNA',
	game_back_tournament: 'TURNUVAYA DÖN →',
	game_waiting_opponent: 'RAKİP BEKLENİYOR...',
	game_opponent_wants_rematch: 'RAKİP TEKRAR OYNAMAK İSTİYOR!',
	game_opponent_disconnected: 'RAKİP BAĞLANTIYI KESTİ',
	game_finding_opponent: 'RAKİP ARANIYOR...',
	game_joining_match: 'MAÇA KATILINIYOR...',
	game_connecting_server: 'sunucuya bağlanılıyor',
	game_connecting_room: 'odaya bağlanılıyor',
	game_cancel: 'İPTAL',
	game_online_move: 'A/D veya ←/→ — HAREKET',
	game_online_disconnect: '[ESC] BAĞLANTIYI KES',
	game_online_status: '● ÇEVRİMİÇİ',
	game_p1_move: 'O1 HAREKET',
	game_p2_move: 'O2 HAREKET',
	game_local_controls: '[ESC]/[P] DURAKLAT · [F] TAM EKRAN',
	game_canvas_label: 'Pong oyun alanı',
	game_back_tournament_btn: 'TURNUVAYA DÖN',

	invite_pong_title: '🎮 PONG DAVETİ',
	invite_wants_play: 'OYNAMAK İSTİYOR!',
	invite_accept: 'KABUL ET',
	invite_decline: 'REDDET',
	invite_declined: 'DAVETİNİZİ REDDETTİ',
	invite_friend_request: '👤 YENİ ARKADAŞLIK İSTEĞİ',
	invite_tournament_title: '🏆 TURNUVA DAVETİ',
	invite_tournament_msg: 'SİZİ DAVET EDİYOR:',
	invite_champion_results: 'Sonuçları görmek için turnuvaya dönün',
};

const fr: Translations = {
	menu_local: 'MULTIJOUEUR LOCAL',
	menu_tournament: 'TOURNOI',
	menu_settings: 'PARAMÈTRES',
	menu_online: 'MULTIJOUEUR EN LIGNE',
	menu_chat: 'SOCIAL',
	menu_play: 'JOUER',
	menu_back: '← RETOUR',
	menu_edit_profile: 'MODIFIER LE PROFIL',
	menu_insert_coin: '— INSÉREZ UNE PIÈCE —',
	menu_logout: '[DÉCONNEXION]',

	auth_login: 'CONNEXION',
	auth_register: "S'INSCRIRE",
	auth_email: 'E-MAIL',
	auth_password: 'MOT DE PASSE',
	auth_username: "NOM D'UTILISATEUR",
	auth_email_placeholder: 'votre@email.com',
	auth_pass_placeholder: '••••••••',
	auth_google: 'CONTINUER AVEC GOOGLE',
	auth_or: 'OU',
	auth_login_fail: 'Échec de la connexion',
	auth_reg_fail: "Échec de l'inscription",
	auth_loading: 'CHARGEMENT...',

	profile_setup_title: 'CONFIGURER LE PROFIL',
	profile_edit_title: 'MODIFIER LE PROFIL',
	profile_setup_subtitle: 'Choisissez un nom pour commencer.',
	profile_edit_subtitle: 'Mettez à jour votre nom ou avatar.',
	profile_back: '← RETOUR AU MENU',
	profile_uploading: 'TÉLÉCHARGEMENT...',
	profile_avatar_updated: '✓ AVATAR MIS À JOUR',
	profile_avatar_hint: 'JPEG · PNG · GIF · WEBP · MAX 5MB',
	profile_username_label: "NOM D'UTILISATEUR",
	profile_username_ph: 'votre_pseudo',
	profile_username_rules: '3–20 caract. · a-z A-Z 0-9 _ -',
	profile_save_continue: 'CONTINUER →',
	profile_save: 'SAUVEGARDER',
	profile_saving: 'SAUVEGARDE...',
	profile_save_failed: 'ÉCHEC DE LA SAUVEGARDE',
	profile_email_label: 'E-MAIL',
	profile_email_invalid: 'ADRESSE E-MAIL INVALIDE',
	profile_email_saved: 'E-MAIL SAUVEGARDÉ',
	profile_password_label: 'CHANGER LE MOT DE PASSE',
	profile_password_current: 'Mot de passe actuel',
	profile_password_new: 'Nouveau mot de passe',
	profile_password_confirm: 'Confirmer le nouveau mot de passe',
	profile_password_rules: 'Minimum 8 caractères',
	profile_password_save: 'CHANGER LE MOT DE PASSE',
	profile_password_current_required: 'ENTREZ LE MOT DE PASSE ACTUEL',
	profile_password_min_length: 'MINIMUM 8 CARACTÈRES',
	profile_password_mismatch: 'LES MOTS DE PASSE NE CORRESPONDENT PAS',
	profile_password_saved: 'MOT DE PASSE CHANGÉ',

	settings_title: 'PARAMÈTRES',
	settings_display: 'AFFICHAGE',
	settings_audio: 'AUDIO',
	settings_controls: 'COMMANDES',
	settings_language: 'LANGUE',
	settings_scanlines: 'Lignes de balayage',
	settings_crt: 'Effet CRT',
	settings_fullscreen: 'Plein écran',
	settings_sfx: 'Volume effets',
	settings_music: 'Volume musique',
	settings_p1_up: 'Joueur 1 Haut',
	settings_p1_down: 'Joueur 1 Bas',
	settings_p2_up: 'Joueur 2 Haut',
	settings_p2_down: 'Joueur 2 Bas',
	settings_discard: 'ANNULER',
	settings_save: 'SAUVEGARDER',
	settings_toggle_fs: 'BASCULER [F]',
	settings_press: '[ APPUYER ]',

	common_on: 'OUI',
	common_off: 'NON',
	common_back: '◀ RETOUR',
	common_connected: '⬤ CONNECTÉ',
	common_offline: '● HORS LIGNE',
	common_online: 'En ligne',
	common_or: 'OU',

	chat_title: 'CHAT EN DIRECT',
	chat_new: '+ NOUVEAU',
	chat_type: 'Tapez un message...',
	chat_no_conv: 'Aucune conversation.\nCliquez sur + NOUVEAU.',
	chat_send: 'ENVOYER',
	chat_esc_back: '[ESC] retour',
	chat_enter_send: '[ENTRÉE] envoyer',
	chat_friends: 'AMIS',
	chat_messages: 'MESSAGES',
	chat_blocked: 'BLOQUÉ',
	chat_block: 'BLOQUER',
	chat_unblock: 'DÉBLOQUER',
	chat_add_friend: 'AJOUTER AMI',
	chat_remove: 'SUPPRIMER',
	chat_accept: 'ACCEPTER',
	chat_search_users: 'Rechercher...',
	chat_no_friends: "Pas encore d'amis.\nOuvrez un chat et ajoutez des personnes!",
	chat_pending: 'EN ATTENTE',
	chat_sent: 'ENVOYÉ',
	chat_failed_msgs: 'Impossible de charger les messages',
	chat_start_conv: 'Démarrer une conversation',
	chat_search_players: 'Rechercher des joueurs…',
	chat_no_players: 'Aucun joueur trouvé',
	chat_is_typing: 'écrit',
	chat_unfriend: 'RETIRER AMI',
	chat_friends_badge: '✓ AMIS',
	chat_reject: 'REFUSER',
	chat_cancel: 'ANNULER',
	chat_requests: 'Demandes',
	chat_stats_unavailable: 'Statistiques indisponibles',
	chat_confirm_remove: 'Supprimer cet ami ?',
	chat_confirm_block: 'Bloquer cet utilisateur ?',
	chat_hint: '[ESC] retour  •  [ENTRÉE] envoyer',

	friends_title: 'SOCIAL',
	friends_my_profile: 'MON PROFIL',
	friends_stats: 'STATISTIQUES',
	friends_wins: 'VICTOIRES',
	friends_losses: 'DÉFAITES',
	friends_winrate: 'TAUX DE VICTOIRE',
	friends_total_games: 'TOTAL DE PARTIES',
	friends_message_btn: 'MESSAGE',
	friends_member_since: 'AMIS DEPUIS',
	friends_email: 'E-MAIL',
	friends_select_friend: 'Sélectionnez un ami\npour voir son profil',
	friends_match_history: 'HISTORIQUE DES MATCHS',
	friends_tournament_history: 'HISTORIQUE DES TOURNOIS',
	friends_online: 'EN LIGNE',
	friends_tournament: 'TOURNOI',

	tournament_title: 'TOURNOI',
	tournament_create_title: 'CRÉER UN TOURNOI EN LIGNE',
	tournament_create_subtitle: 'Invitez des amis et affrontez-vous en temps réel',
	tournament_name_label: 'NOM DU TOURNOI',
	tournament_name_placeholder: 'Ex. Soirée Pong du vendredi',
	tournament_player_slots: 'PLACES JOUEURS',
	tournament_name_too_short: '> NOM TROP COURT (min 2 caractères)',
	tournament_cancel: 'ANNULER',
	tournament_create_btn: 'CRÉER LE TOURNOI',
	tournament_creating: 'CRÉATION...',
	tournament_waiting_players: 'En attente de joueurs',
	tournament_id: 'ID DU TOURNOI',
	tournament_players_count: 'JOUEURS',
	tournament_slot: 'PLACE',
	tournament_invite_friends: 'INVITER DES AMIS',
	tournament_loading_friends: 'Chargement des amis...',
	tournament_no_friends: 'Aucun ami disponible à inviter',
	tournament_invite: 'INVITER',
	tournament_sent: 'ENVOYÉ',
	tournament_invite_sent_to: 'Invitation envoyée à',
	tournament_start: 'LANCER LE TOURNOI',
	tournament_need_more: 'PLUS DE JOUEURS REQUIS',
	tournament_leave: 'QUITTER',
	tournament_waiting_host: "EN ATTENTE DU LANCEMENT PAR L'HÔTE...",
	tournament_bracket: 'TABLEAU',
	tournament_champion_label: 'Champion du Tournoi',
	tournament_champion_name: 'Champion',
	tournament_complete: 'Terminé',
	tournament_players_in_comp: 'joueurs en compétition',
	tournament_match_ready: '▶ VOTRE MATCH EST PRÊT !',
	tournament_vs: 'VS',
	tournament_play_now: 'JOUER →',
	tournament_waiting_matches: '⏳ EN ATTENTE DES AUTRES MATCHS…',
	tournament_main_menu: 'MENU PRINCIPAL',
	tournament_back_menu: 'RETOUR AU MENU',
	tournament_new: 'NOUVEAU TOURNOI',
	tournament_tbd: 'À DÉF.',
	tournament_played: 'JOUÉ',
	tournament_final: 'FINALE',
	tournament_semi_final: 'DEMI-FINALE',
	tournament_quarter_final: 'QUART DE FINALE',
	tournament_round: 'TOUR',
	tournament_error: 'ERREUR',
	tournament_failed_friends: 'Impossible de charger les amis',
	tournament_invited: 'INVITÉ...',
	tournament_history_title: 'TOURNOIS PASSÉS',
	tournament_history_empty: 'Aucun historique de tournoi',
	tournament_history_error: 'Impossible de charger l\'historique des tournois',
	tournament_history_winner: 'GAGNANT',
	tournament_history_finished: 'TERMINÉ',
	tournament_history_active: 'ACTIF',

	tfa_section: 'DOUBLE AUTHENTIFICATION (2FA)',
	tfa_enabled: '✓ 2FA ACTIVÉE',
	tfa_disabled: '✗ 2FA DÉSACTIVÉE',
	tfa_enable: 'ACTIVER 2FA',
	tfa_disable: 'DÉSACTIVER 2FA',
	tfa_setup_title: 'SCANNER LE QR CODE',
	tfa_setup_desc: 'Scannez avec Google Authenticator ou Authy, puis entrez le code à 6 chiffres.',
	tfa_verify: 'VÉRIFIER & ACTIVER',
	tfa_confirm_disable: 'DÉSACTIVER',
	tfa_code_ph: '000000',
	tfa_success_on: '✓ 2FA ACTIVÉE',
	tfa_success_off: '✓ 2FA DÉSACTIVÉE',
	tfa_prompt_title: 'AUTHENTIFICATION REQUISE',
	tfa_prompt_desc: 'Entrez le code à 6 chiffres de votre application.',
	tfa_authenticate: 'VÉRIFIER LE CODE',
	tfa_back: '← RETOUR CONNEXION',
	tfa_loading: 'VÉRIFICATION...',
	tfa_error: 'Code invalide. Réessayez.',

	game_ready: 'PRÊT ?',
	game_tap_start: 'APPUYEZ POUR COMMENCER',
	game_press_space: 'APPUYEZ SUR ESPACE',
	game_paused: 'PAUSE',
	game_resume: 'REPRENDRE',
	game_main_menu: 'MENU PRINCIPAL',
	game_over: 'FIN DE PARTIE',
	game_wins: 'GAGNE !',
	game_rematch: 'REVANCHE',
	game_back_tournament: 'RETOUR AU TOURNOI →',
	game_waiting_opponent: "EN ATTENTE DE L'ADVERSAIRE...",
	game_opponent_wants_rematch: "L'ADVERSAIRE VEUT UNE REVANCHE !",
	game_opponent_disconnected: "L'ADVERSAIRE S'EST DÉCONNECTÉ",
	game_finding_opponent: 'RECHERCHE D\'ADVERSAIRE...',
	game_joining_match: 'CONNEXION AU MATCH...',
	game_connecting_server: 'connexion au serveur',
	game_connecting_room: 'connexion à la salle',
	game_cancel: 'ANNULER',
	game_online_move: 'A/D ou ←/→ — BOUGER',
	game_online_disconnect: '[ESC] DÉCONNECTER',
	game_online_status: '● EN LIGNE',
	game_p1_move: 'J1 BOUGER',
	game_p2_move: 'J2 BOUGER',
	game_local_controls: '[ESC]/[P] PAUSE · [F] PLEIN ÉCRAN',
	game_canvas_label: 'Zone de jeu Pong',
	game_back_tournament_btn: 'RETOUR AU TOURNOI',

	invite_pong_title: '🎮 INVITATION PONG',
	invite_wants_play: 'VEUT JOUER !',
	invite_accept: 'ACCEPTER',
	invite_decline: 'REFUSER',
	invite_declined: 'A REFUSÉ VOTRE INVITATION',
	invite_friend_request: '👤 NOUVELLE DEMANDE D\'AMI',
	invite_tournament_title: '🏆 INVITATION AU TOURNOI',
	invite_tournament_msg: 'VOUS INVITE À',
	invite_champion_results: 'Retournez au tournoi pour voir les résultats',
};

const LOCALES: Record<Locale, Translations> = { en, tr, fr };
const STORAGE_KEY = 'pong_locale';
const LOCALE_NAMES: Record<Locale, string> = { en: 'English', tr: 'Türkçe', fr: 'Français' };

type ChangeListener = () => void;

class I18n {
	private _locale: Locale;
	private _listeners: Set<ChangeListener> = new Set();

	constructor() {
		const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
		this._locale = saved && saved in LOCALES ? saved : 'en';
	}

	get locale(): Locale {
		return this._locale;
	}

	t(key: keyof Translations): string {
		return LOCALES[this._locale][key] ?? LOCALES['en'][key] ?? key;
	}

	setLocale(locale: Locale): void {
		if (locale === this._locale) return;
		this._locale = locale;
		localStorage.setItem(STORAGE_KEY, locale);
		[...this._listeners].forEach((fn) => fn());
	}

	on(listener: ChangeListener): () => void {
		this._listeners.add(listener);
		return () => this._listeners.delete(listener);
	}

	get locales(): Array<{ value: Locale; label: string }> {
		return (Object.keys(LOCALES) as Locale[]).map((v) => ({ value: v, label: LOCALE_NAMES[v] }));
	}
}

export const i18n = new I18n();
