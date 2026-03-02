
export type Locale = 'en' | 'tr' | 'fr';

export interface Translations {
  menu_local:       string;
  menu_tournament:  string;
  menu_settings:    string;
  menu_online:      string;
  menu_chat:        string;
  menu_play:        string;
  menu_back:        string;
  menu_edit_profile: string;
  menu_insert_coin: string;
  menu_logout:      string;

  auth_login:             string;
  auth_register:          string;
  auth_email:             string;
  auth_password:          string;
  auth_username:          string;
  auth_email_placeholder: string;
  auth_pass_placeholder:  string;
  auth_google:            string;
  auth_or:                string;
  auth_login_fail:        string;
  auth_reg_fail:          string;
  auth_loading:           string;

  profile_setup_title:    string;
  profile_edit_title:     string;
  profile_setup_subtitle: string;
  profile_edit_subtitle:  string;
  profile_back:           string;
  profile_uploading:      string;
  profile_avatar_updated: string;
  profile_avatar_hint:    string;
  profile_username_label: string;
  profile_username_ph:    string;
  profile_username_rules: string;
  profile_save_continue:  string;
  profile_save:           string;
  profile_saving:         string;
  profile_save_failed:    string;
  profile_email_label:     string;
  profile_email_invalid:   string;
  profile_email_saved:     string;
  profile_password_label:  string;
  profile_password_current: string;
  profile_password_new:    string;
  profile_password_confirm: string;
  profile_password_rules:  string;
  profile_password_save:   string;
  profile_password_current_required: string;
  profile_password_min_length: string;
  profile_password_mismatch: string;
  profile_password_saved:  string;

  settings_title:    string;
  settings_display:  string;
  settings_audio:    string;
  settings_controls: string;
  settings_language: string;
  settings_scanlines: string;
  settings_crt:      string;
  settings_fullscreen: string;
  settings_sfx:      string;
  settings_music:    string;
  settings_p1_up:    string;
  settings_p1_down:  string;
  settings_p2_up:    string;
  settings_p2_down:  string;
  settings_discard:  string;
  settings_save:     string;
  settings_toggle_fs: string;
  settings_press:    string;

  common_on:         string;
  common_off:        string;
  common_back:       string;
  common_connected:  string;
  common_offline:    string;
  common_or:         string;

  chat_title:        string;
  chat_new:          string;
  chat_type:         string;
  chat_no_conv:      string;
  chat_send:         string;
  chat_esc_back:     string;
  chat_enter_send:   string;
  chat_friends:      string;
  chat_messages:     string;
  chat_blocked:      string;
  chat_block:        string;
  chat_unblock:      string;
  chat_add_friend:   string;
  chat_remove:       string;
  chat_accept:       string;
  chat_search_users: string;
  chat_no_friends:   string;
  chat_pending:      string;
  chat_sent:         string;
  chat_failed_msgs:  string;

  friends_title:        string;
  friends_my_profile:   string;
  friends_stats:        string;
  friends_wins:         string;
  friends_losses:       string;
  friends_winrate:      string;
  friends_total_games:  string;
  friends_message_btn:  string;
  friends_member_since: string;
  friends_email:        string;
  friends_select_friend: string;
  friends_match_history: string;
  friends_tournament_history: string;
  friends_online:        string;
  friends_tournament:    string;

  tournament_title:  string;

  tfa_section:         string;
  tfa_enabled:         string;
  tfa_disabled:        string;
  tfa_enable:          string;
  tfa_disable:         string;
  tfa_setup_title:     string;
  tfa_setup_desc:      string;
  tfa_verify:          string;
  tfa_confirm_disable: string;
  tfa_code_ph:         string;
  tfa_success_on:      string;
  tfa_success_off:     string;
  tfa_prompt_title:    string;
  tfa_prompt_desc:     string;
  tfa_authenticate:    string;
  tfa_back:            string;
  tfa_loading:         string;
  tfa_error:           string;
}

const en: Translations = {
  menu_local:       'LOCAL MULTIPLAYER',
  menu_tournament:  'TOURNAMENT',
  menu_settings:    'SETTINGS',
  menu_online:      'ONLINE MULTIPLAYER',
  menu_chat:        'SOCIAL',
  menu_play:        'PLAY',
  menu_back:        '← BACK',
  menu_edit_profile: 'EDIT PROFILE',
  menu_insert_coin: '— INSERT COIN —',
  menu_logout:      '[LOGOUT]',

  auth_login:             'LOGIN',
  auth_register:          'REGISTER',
  auth_email:             'EMAIL',
  auth_password:          'PASSWORD',
  auth_username:          'USERNAME',
  auth_email_placeholder: 'your@email.com',
  auth_pass_placeholder:  '••••••••',
  auth_google:            'CONTINUE WITH GOOGLE',
  auth_or:                'OR',
  auth_login_fail:        'Login failed',
  auth_reg_fail:          'Registration failed',
  auth_loading:           'LOADING...',

  profile_setup_title:    'SETUP PROFILE',
  profile_edit_title:     'EDIT PROFILE',
  profile_setup_subtitle: 'Choose a username to get started.',
  profile_edit_subtitle:  'Update your display name or avatar.',
  profile_back:           '← BACK TO MENU',
  profile_uploading:      'UPLOADING...',
  profile_avatar_updated: '✓ AVATAR UPDATED',
  profile_avatar_hint:    'JPEG · PNG · GIF · WEBP · MAX 5MB',
  profile_username_label: 'USERNAME',
  profile_username_ph:    'your_alias',
  profile_username_rules: '3–20 chars · a-z A-Z 0-9 _ -',
  profile_save_continue:  'CONTINUE →',
  profile_save:           'SAVE',
  profile_saving:         'SAVING...',
  profile_save_failed:    'SAVE FAILED',
  profile_email_label:     'EMAIL',
  profile_email_invalid:   'INVALID EMAIL ADDRESS',
  profile_email_saved:     'EMAIL SAVED',
  profile_password_label:  'CHANGE PASSWORD',
  profile_password_current: 'Current password',
  profile_password_new:    'New password',
  profile_password_confirm: 'Confirm new password',
  profile_password_rules:  'Minimum 8 characters',
  profile_password_save:   'CHANGE PASSWORD',
  profile_password_current_required: 'ENTER CURRENT PASSWORD',
  profile_password_min_length: 'MIN 8 CHARACTERS',
  profile_password_mismatch: 'PASSWORDS DO NOT MATCH',
  profile_password_saved:  'PASSWORD CHANGED',

  settings_title:    'SETTINGS',
  settings_display:  'DISPLAY',
  settings_audio:    'AUDIO',
  settings_controls: 'CONTROLS',
  settings_language: 'LANGUAGE',
  settings_scanlines: 'Scanlines',
  settings_crt:      'CRT Effect',
  settings_fullscreen: 'Fullscreen',
  settings_sfx:      'SFX Volume',
  settings_music:    'Music Volume',
  settings_p1_up:    'Player 1 Up',
  settings_p1_down:  'Player 1 Down',
  settings_p2_up:    'Player 2 Up',
  settings_p2_down:  'Player 2 Down',
  settings_discard:  'DISCARD',
  settings_save:     'SAVE & RETURN',
  settings_toggle_fs: 'TOGGLE [F]',
  settings_press:    '[ PRESS ]',

  common_on:         'ON',
  common_off:        'OFF',
  common_back:       '◀ BACK',
  common_connected:  '⬤ CONNECTED',
  common_offline:    '● OFFLINE',
  common_or:         'OR',

  chat_title:        'LIVE CHAT',
  chat_new:          '+ NEW',
  chat_type:         'Type a message...',
  chat_no_conv:      'No conversations yet.\nClick + NEW to start one.',
  chat_send:         'SEND',
  chat_esc_back:     '[ESC] to go back',
  chat_enter_send:   '[ENTER] to send',
  chat_friends:      'FRIENDS',
  chat_messages:     'MESSAGES',
  chat_blocked:      'BLOCKED',
  chat_block:        'BLOCK',
  chat_unblock:      'UNBLOCK',
  chat_add_friend:   'ADD FRIEND',
  chat_remove:       'REMOVE',
  chat_accept:       'ACCEPT',
  chat_search_users: 'Search users...',
  chat_no_friends:   'No friends yet.\nOpen a chat and add people!',
  chat_pending:      'PENDING',
  chat_sent:         'SENT',
  chat_failed_msgs:  'Failed to load messages',

  friends_title:        'SOCIAL',
  friends_my_profile:   'MY PROFILE',
  friends_stats:        'STATS',
  friends_wins:         'WINS',
  friends_losses:       'LOSSES',
  friends_winrate:      'WIN RATE',
  friends_total_games:  'TOTAL GAMES',
  friends_message_btn:  'MESSAGE',
  friends_member_since: 'FRIENDS SINCE',
  friends_email:        'EMAIL',
  friends_select_friend: 'Select a friend\nto view their profile',
  friends_match_history: 'MATCH HISTORY',
  friends_tournament_history: 'TOURNAMENT HISTORY',
  friends_online:        'ONLINE',
  friends_tournament:    'TOURNAMENT',

  tournament_title:  'TOURNAMENT',

  tfa_section:         'TWO-FACTOR AUTH (2FA)',
  tfa_enabled:         '✓ 2FA ENABLED',
  tfa_disabled:        '✗ 2FA DISABLED',
  tfa_enable:          'ENABLE 2FA',
  tfa_disable:         'DISABLE 2FA',
  tfa_setup_title:     'SCAN QR CODE',
  tfa_setup_desc:      'Scan with Google Authenticator or Authy, then enter the 6-digit code to confirm.',
  tfa_verify:          'VERIFY & ENABLE',
  tfa_confirm_disable: 'DISABLE',
  tfa_code_ph:         '000000',
  tfa_success_on:      '✓ 2FA ACTIVATED',
  tfa_success_off:     '✓ 2FA DEACTIVATED',
  tfa_prompt_title:    'AUTHENTICATION REQUIRED',
  tfa_prompt_desc:     'Enter the 6-digit code from your authenticator app.',
  tfa_authenticate:    'VERIFY CODE',
  tfa_back:            '← BACK TO LOGIN',
  tfa_loading:         'VERIFYING...',
  tfa_error:           'Invalid code. Try again.',
};

const tr: Translations = {
  menu_local:       'YEREL ÇOKLU OYUNCU',
  menu_tournament:  'TURNUVA',
  menu_settings:    'AYARLAR',
  menu_online:      'ÇEVRIMIÇI ÇOKLU OYUNCU',
  menu_chat:        'SOSYAL',
  menu_play:        'OYNA',
  menu_back:        '← GERİ',
  menu_edit_profile: 'PROFİL DÜZENLE',
  menu_insert_coin: '— PARA YATIRIN —',
  menu_logout:      '[ÇIKIŞ]',

  auth_login:             'GİRİŞ',
  auth_register:          'KAYIT OL',
  auth_email:             'E-POSTA',
  auth_password:          'ŞİFRE',
  auth_username:          'KULLANICI ADI',
  auth_email_placeholder: 'eposta@adresin.com',
  auth_pass_placeholder:  '••••••••',
  auth_google:            'GOOGLE İLE DEVAM ET',
  auth_or:                'VEYA',
  auth_login_fail:        'Giriş başarısız',
  auth_reg_fail:          'Kayıt başarısız',
  auth_loading:           'YÜKLENİYOR...',

  profile_setup_title:    'PROFİL OLUŞTUR',
  profile_edit_title:     'PROFİL DÜZENLE',
  profile_setup_subtitle: 'Başlamak için bir kullanıcı adı seçin.',
  profile_edit_subtitle:  'Görünen adınızı ya da avatarınızı güncelleyin.',
  profile_back:           '← MENÜYE DÖN',
  profile_uploading:      'YÜKLENİYOR...',
  profile_avatar_updated: '✓ AVATAR GÜNCELLENDİ',
  profile_avatar_hint:    'JPEG · PNG · GIF · WEBP · MAKS 5MB',
  profile_username_label: 'KULLANICI ADI',
  profile_username_ph:    'takma_adın',
  profile_username_rules: '3–20 karakter · a-z A-Z 0-9 _ -',
  profile_save_continue:  'DEVAM ET →',
  profile_save:           'KAYDET',
  profile_saving:         'KAYDEDİLİYOR...',
  profile_save_failed:    'KAYIT BAŞARISIZ',
  profile_email_label:     'E-POSTA',
  profile_email_invalid:   'GEÇERSİZ E-POSTA ADRESİ',
  profile_email_saved:     'E-POSTA KAYDEDİLDİ',
  profile_password_label:  'ŞİFRE DEĞİŞTİR',
  profile_password_current: 'Mevcut şifre',
  profile_password_new:    'Yeni şifre',
  profile_password_confirm: 'Yeni şifre tekrar',
  profile_password_rules:  'Minimum 8 karakter',
  profile_password_save:   'ŞİFRE DEĞİŞTİR',
  profile_password_current_required: 'MEVCUT ŞİFREYİ GİRİN',
  profile_password_min_length: 'MİNİMUM 8 KARAKTER',
  profile_password_mismatch: 'ŞİFRELER UYUŞMUYOR',
  profile_password_saved:  'ŞİFRE DEĞİŞTİRİLDİ',

  settings_title:    'AYARLAR',
  settings_display:  'EKRAN',
  settings_audio:    'SES',
  settings_controls: 'KONTROLLER',
  settings_language: 'DİL',
  settings_scanlines: 'Tarama Çizgileri',
  settings_crt:      'CRT Efekti',
  settings_fullscreen: 'Tam Ekran',
  settings_sfx:      'Efekt Sesi',
  settings_music:    'Müzik Sesi',
  settings_p1_up:    'Oyuncu 1 Yukarı',
  settings_p1_down:  'Oyuncu 1 Aşağı',
  settings_p2_up:    'Oyuncu 2 Yukarı',
  settings_p2_down:  'Oyuncu 2 Aşağı',
  settings_discard:  'İPTAL',
  settings_save:     'KAYDET & ÇIKIŞ',
  settings_toggle_fs: 'GEÇIŞ YAP [F]',
  settings_press:    '[ BASIN ]',

  common_on:         'AÇ',
  common_off:        'KAPAT',
  common_back:       '◀ GERİ',
  common_connected:  '⬤ BAĞLI',
  common_offline:    '● ÇEVRIMDIŞI',
  common_or:         'VEYA',

  chat_title:        'CANLI SOHBET',
  chat_new:          '+ YENİ',
  chat_type:         'Mesaj yazın...',
  chat_no_conv:      'Henüz sohbet yok.\n+ YENİ ile başla.',
  chat_send:         'GÖNDER',
  chat_esc_back:     '[ESC] geri dön',
  chat_enter_send:   '[ENTER] gönder',
  chat_friends:      'ARKADAŞLAR',
  chat_messages:     'MESAJLAR',
  chat_blocked:      'ENGELLENDİ',
  chat_block:        'ENGELLE',
  chat_unblock:      'ENGELİ KALDIR',
  chat_add_friend:   'ARKADAŞ EKLE',
  chat_remove:       'KALDIR',
  chat_accept:       'KABUL ET',
  chat_search_users: 'Kullanıcı ara...',
  chat_no_friends:   'Henüz arkadaşın yok.\nSohbet aç ve arkadaş ekle!',
  chat_pending:      'BEKLİYOR',
  chat_sent:         'GÖNDERİLDİ',
  chat_failed_msgs:  'Mesajlar yüklenemedi',

  friends_title:        'SOSYAL',
  friends_my_profile:   'PROFİLİM',
  friends_stats:        'İSTATİSTİKLER',
  friends_wins:         'GALİBİYET',
  friends_losses:       'MAĞLUBİYET',
  friends_winrate:      'KAZANMA ORANI',
  friends_total_games:  'TOPLAM OYUN',
  friends_message_btn:  'MESAJ',
  friends_member_since: 'ARKADAŞLIK TARİHİ',
  friends_email:        'E-POSTA',
  friends_select_friend: 'Profilini görüntülemek için\nbir arkadaş seçin',
  friends_match_history: 'MAÇ GEÇMİŞİ',
  friends_tournament_history: 'TURNUVA GEÇMİŞİ',
  friends_online:        'ÇEVRİMİÇİ',
  friends_tournament:    'TURNUVA',

  tournament_title:  'TURNUVA',

  tfa_section:         'İKİ FAKTÖRLÜ DOĞRULAMA (2FA)',
  tfa_enabled:         '✓ 2FA AKTİF',
  tfa_disabled:        '✗ 2FA DEVRE DIŞI',
  tfa_enable:          '2FAʼYı ETKINLEŞTİR',
  tfa_disable:         '2FAʼYı DEVRE DIŞI BIRAK',
  tfa_setup_title:     'QR KODU TARAT',
  tfa_setup_desc:      'Google Authenticator veya Authy ile tarayın, ardından 6 haneli kodu girin.',
  tfa_verify:          'DOĞRULA & ETKINLEŞTİR',
  tfa_confirm_disable: 'DEVRE DIŞI BIRAK',
  tfa_code_ph:         '000000',
  tfa_success_on:      '✓ 2FA ETKINLEŞTİRİLDİ',
  tfa_success_off:     '✓ 2FA DEVRE DIŞI BIRAKILDI',
  tfa_prompt_title:    'KİMLİK DOĞRULAMASI',
  tfa_prompt_desc:     'Kimlik doğrulama uygulamanızdaki 6 haneli kodu girin.',
  tfa_authenticate:    'KODU DOĞRULA',
  tfa_back:            '← GİRİŞE DÖN',
  tfa_loading:         'DOĞRULANIYOR...',
  tfa_error:           'Hatalı kod. Tekrar deneyin.',
};

const fr: Translations = {
  menu_local:       'MULTIJOUEUR LOCAL',
  menu_tournament:  'TOURNOI',
  menu_settings:    'PARAMÈTRES',
  menu_online:      'MULTIJOUEUR EN LIGNE',
  menu_chat:        'SOCIAL',
  menu_play:        'JOUER',
  menu_back:        '← RETOUR',
  menu_edit_profile: 'MODIFIER LE PROFIL',
  menu_insert_coin: '— INSÉREZ UNE PIÈCE —',
  menu_logout:      '[DÉCONNEXION]',

  auth_login:             'CONNEXION',
  auth_register:          "S'INSCRIRE",
  auth_email:             'E-MAIL',
  auth_password:          'MOT DE PASSE',
  auth_username:          "NOM D'UTILISATEUR",
  auth_email_placeholder: 'votre@email.com',
  auth_pass_placeholder:  '••••••••',
  auth_google:            'CONTINUER AVEC GOOGLE',
  auth_or:                'OU',
  auth_login_fail:        'Échec de la connexion',
  auth_reg_fail:          "Échec de l'inscription",
  auth_loading:           'CHARGEMENT...',

  profile_setup_title:    'CONFIGURER LE PROFIL',
  profile_edit_title:     'MODIFIER LE PROFIL',
  profile_setup_subtitle: 'Choisissez un nom pour commencer.',
  profile_edit_subtitle:  'Mettez à jour votre nom ou avatar.',
  profile_back:           '← RETOUR AU MENU',
  profile_uploading:      'TÉLÉCHARGEMENT...',
  profile_avatar_updated: '✓ AVATAR MIS À JOUR',
  profile_avatar_hint:    'JPEG · PNG · GIF · WEBP · MAX 5MB',
  profile_username_label: "NOM D'UTILISATEUR",
  profile_username_ph:    'votre_pseudo',
  profile_username_rules: '3–20 caract. · a-z A-Z 0-9 _ -',
  profile_save_continue:  'CONTINUER →',
  profile_save:           'SAUVEGARDER',
  profile_saving:         'SAUVEGARDE...',
  profile_save_failed:    'ÉCHEC DE LA SAUVEGARDE',
  profile_email_label:     'E-MAIL',
  profile_email_invalid:   'ADRESSE E-MAIL INVALIDE',
  profile_email_saved:     'E-MAIL SAUVEGARDÉ',
  profile_password_label:  'CHANGER LE MOT DE PASSE',
  profile_password_current: 'Mot de passe actuel',
  profile_password_new:    'Nouveau mot de passe',
  profile_password_confirm: 'Confirmer le nouveau mot de passe',
  profile_password_rules:  'Minimum 8 caractères',
  profile_password_save:   'CHANGER LE MOT DE PASSE',
  profile_password_current_required: 'ENTREZ LE MOT DE PASSE ACTUEL',
  profile_password_min_length: 'MINIMUM 8 CARACTÈRES',
  profile_password_mismatch: 'LES MOTS DE PASSE NE CORRESPONDENT PAS',
  profile_password_saved:  'MOT DE PASSE CHANGÉ',

  settings_title:    'PARAMÈTRES',
  settings_display:  'AFFICHAGE',
  settings_audio:    'AUDIO',
  settings_controls: 'COMMANDES',
  settings_language: 'LANGUE',
  settings_scanlines: 'Lignes de balayage',
  settings_crt:      'Effet CRT',
  settings_fullscreen: 'Plein écran',
  settings_sfx:      'Volume effets',
  settings_music:    'Volume musique',
  settings_p1_up:    'Joueur 1 Haut',
  settings_p1_down:  'Joueur 1 Bas',
  settings_p2_up:    'Joueur 2 Haut',
  settings_p2_down:  'Joueur 2 Bas',
  settings_discard:  'ANNULER',
  settings_save:     'SAUVEGARDER',
  settings_toggle_fs: 'BASCULER [F]',
  settings_press:    '[ APPUYER ]',

  common_on:         'OUI',
  common_off:        'NON',
  common_back:       '◀ RETOUR',
  common_connected:  '⬤ CONNECTÉ',
  common_offline:    '● HORS LIGNE',
  common_or:         'OU',

  chat_title:        'CHAT EN DIRECT',
  chat_new:          '+ NOUVEAU',
  chat_type:         'Tapez un message...',
  chat_no_conv:      'Aucune conversation.\nCliquez sur + NOUVEAU.',
  chat_send:         'ENVOYER',
  chat_esc_back:     '[ESC] retour',
  chat_enter_send:   '[ENTRÉE] envoyer',
  chat_friends:      'AMIS',
  chat_messages:     'MESSAGES',
  chat_blocked:      'BLOQUÉ',
  chat_block:        'BLOQUER',
  chat_unblock:      'DÉBLOQUER',
  chat_add_friend:   'AJOUTER AMI',
  chat_remove:       'SUPPRIMER',
  chat_accept:       'ACCEPTER',
  chat_search_users: 'Rechercher...',
  chat_no_friends:   'Pas encore d\'amis.\nOuvrez un chat et ajoutez des personnes!',
  chat_pending:      'EN ATTENTE',
  chat_sent:         'ENVOYÉ',
  chat_failed_msgs:  'Impossible de charger les messages',

  friends_title:        'SOCIAL',
  friends_my_profile:   'MON PROFIL',
  friends_stats:        'STATISTIQUES',
  friends_wins:         'VICTOIRES',
  friends_losses:       'DÉFAITES',
  friends_winrate:      'TAUX DE VICTOIRE',
  friends_total_games:  'TOTAL DE PARTIES',
  friends_message_btn:  'MESSAGE',
  friends_member_since: 'AMIS DEPUIS',
  friends_email:        'E-MAIL',
  friends_select_friend: 'Sélectionnez un ami\npour voir son profil',
  friends_match_history: 'HISTORIQUE DES MATCHS',
  friends_tournament_history: 'HISTORIQUE DES TOURNOIS',
  friends_online:        'EN LIGNE',
  friends_tournament:    'TOURNOI',

  tournament_title:  'TOURNOI',

  tfa_section:         'DOUBLE AUTHENTIFICATION (2FA)',
  tfa_enabled:         '✓ 2FA ACTIVÉE',
  tfa_disabled:        '✗ 2FA DÉSACTIVÉE',
  tfa_enable:          'ACTIVER 2FA',
  tfa_disable:         'DÉSACTIVER 2FA',
  tfa_setup_title:     'SCANNER LE QR CODE',
  tfa_setup_desc:      'Scannez avec Google Authenticator ou Authy, puis entrez le code à 6 chiffres.',
  tfa_verify:          'VÉRIFIER & ACTIVER',
  tfa_confirm_disable: 'DÉSACTIVER',
  tfa_code_ph:         '000000',
  tfa_success_on:      '✓ 2FA ACTIVÉE',
  tfa_success_off:     '✓ 2FA DÉSACTIVÉE',
  tfa_prompt_title:    'AUTHENTIFICATION REQUISE',
  tfa_prompt_desc:     'Entrez le code à 6 chiffres de votre application.',
  tfa_authenticate:    'VÉRIFIER LE CODE',
  tfa_back:            '← RETOUR CONNEXION',
  tfa_loading:         'VÉRIFICATION...',
  tfa_error:           'Code invalide. Réessayez.',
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

  get locale(): Locale { return this._locale; }

  t(key: keyof Translations): string {
    return LOCALES[this._locale][key] ?? LOCALES['en'][key] ?? key;
  }

  setLocale(locale: Locale): void {
    if (locale === this._locale) return;
    this._locale = locale;
    localStorage.setItem(STORAGE_KEY, locale);
    [...this._listeners].forEach(fn => fn());
  }

  on(listener: ChangeListener): () => void {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  get locales(): Array<{ value: Locale; label: string }> {
    return (Object.keys(LOCALES) as Locale[]).map(v => ({ value: v, label: LOCALE_NAMES[v] }));
  }
}

export const i18n = new I18n();
