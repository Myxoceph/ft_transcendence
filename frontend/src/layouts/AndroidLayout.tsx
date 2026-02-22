import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Home, Trophy, MessageSquare, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getAvatarUrl } from '../services/userService';
import type { Language } from '../i18n';

const LANG_FLAGS: Record<Language, string> = {
  en: '🇬🇧',
  tr: '🇹🇷',
  de: '🇩🇪',
};

const AndroidLayout: React.FC = () => {
  const location = useLocation();
  const { t, language, setLanguage } = useLanguage();
  const { user } = useAuth();
  const [showLangMenu, setShowLangMenu] = useState(false);

  const navItems = [
    { icon: Home, label: t.nav.home, path: '/' },
    { icon: Trophy, label: t.nav.tournaments, path: '/tournaments' },
    { icon: MessageSquare, label: t.nav.chat, path: '/chat' },
    { icon: User, label: t.nav.profile, path: '/profile' },
  ];

  const languages: Language[] = ['en', 'tr', 'de'];

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const currentTitle =
    navItems.find((item) => isActive(item.path))?.label ?? t.common.appName;

  const LangMenu = () => (
    <div className="relative">
      <button
        onClick={() => setShowLangMenu((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F1F3F4] rounded-full text-sm font-medium text-[#49454F] hover:bg-[#D2E3FC] hover:text-[#1A73E8] transition-colors"
      >
        <span>{LANG_FLAGS[language]}</span>
        <span className="uppercase text-xs font-bold">{language}</span>
      </button>
      {showLangMenu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowLangMenu(false)} />
          <div className="absolute right-0 top-full mt-2 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-20 min-w-[140px]">
            {languages.map((lang) => (
              <button
                key={lang}
                onClick={() => { setLanguage(lang); setShowLangMenu(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
                  language === lang
                    ? 'bg-[#D2E3FC] text-[#1A73E8]'
                    : 'text-[#1C1B1F] hover:bg-[#F1F3F4]'
                }`}
              >
                <span>{LANG_FLAGS[lang]}</span>
                <span>{t.language[lang]}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F2F4F8]">


      <aside className="hidden md:flex flex-col fixed left-0 top-0 h-full bg-white border-r border-gray-100 shadow-sm z-30 w-16 lg:w-60 transition-all duration-200">

        <div className="flex items-center h-16 px-3 lg:px-5 border-b border-gray-100 flex-shrink-0">
          <div className="w-9 h-9 bg-[#1A73E8] rounded-xl flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-lg leading-none">T</span>
          </div>
          <span className="hidden lg:block ml-3 text-[18px] font-bold text-[#1A73E8] truncate">
            {t.common.appName}
          </span>
        </div>

        <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = isActive(item.path);
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                title={item.label}
                className={`flex items-center gap-3 px-3 py-3 rounded-2xl transition-colors group ${
                  active
                    ? 'bg-[#D2E3FC] text-[#1A73E8]'
                    : 'text-[#49454F] hover:bg-[#F1F3F4] hover:text-[#1C1B1F]'
                }`}
              >
                <Icon
                  size={22}
                  strokeWidth={active ? 2.5 : 1.8}
                  className="flex-shrink-0"
                />
                <span className="hidden lg:block text-[14px] font-medium leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="p-2 lg:p-4 border-t border-gray-100 flex-shrink-0">
          <div className="hidden lg:block">
            <LangMenu />
          </div>
          <div className="lg:hidden flex justify-center">
            <button
              onClick={() => setShowLangMenu((v) => !v)}
              className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#F1F3F4] transition-colors text-lg relative"
            >
              {LANG_FLAGS[language]}
              {showLangMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowLangMenu(false)} />
                  <div className="absolute left-full bottom-0 ml-2 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-20 min-w-[140px]">
                    {languages.map((lang) => (
                      <button
                        key={lang}
                        onClick={() => { setLanguage(lang); setShowLangMenu(false); }}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors ${
                          language === lang
                            ? 'bg-[#D2E3FC] text-[#1A73E8]'
                            : 'text-[#1C1B1F] hover:bg-[#F1F3F4]'
                        }`}
                      >
                        <span>{LANG_FLAGS[lang]}</span>
                        <span>{t.language[lang]}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>


      <div className="flex-1 flex flex-col md:ml-16 lg:ml-60 min-h-screen">

        <header className="md:hidden sticky top-0 z-20 bg-white border-b border-gray-100 shadow-sm px-4 py-3 flex items-center justify-between">
          <h1 className="text-[20px] font-bold text-[#1A73E8]">{t.common.appName}</h1>
          <LangMenu />
        </header>

        <header className="hidden md:flex sticky top-0 z-20 bg-white border-b border-gray-100 h-16 px-6 items-center justify-between flex-shrink-0">
          <h2 className="text-[18px] font-bold text-[#1C1B1F]">{currentTitle}</h2>
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <LangMenu />
            </div>
            {user && (
              <Link
                to="/profile"
                className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-2xl hover:bg-[#F1F3F4] transition-colors"
              >
                <img
                  src={getAvatarUrl(user.avatar_url)}
                  alt={user.username || 'User'}
                  className="w-8 h-8 rounded-xl object-cover border border-gray-100"
                />
                <span className="text-sm font-medium text-[#1C1B1F] hidden xl:block max-w-[120px] truncate">
                  {user.username || user.email}
                </span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 pb-24 md:pb-8">
          <div className="max-w-5xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>


      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-2 py-2 shadow-[0_-2px_12px_rgba(0,0,0,0.06)] z-20">
        <div className="flex justify-around items-end max-w-lg mx-auto">
          {navItems.map((item) => {
            const active = isActive(item.path);
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className="flex flex-col items-center gap-0.5 min-w-[56px]"
              >
                <div
                  className={`flex items-center justify-center rounded-full transition-all duration-200 ${
                    active ? 'bg-[#D2E3FC] w-14 h-8' : 'bg-transparent w-10 h-8'
                  }`}
                >
                  <Icon
                    size={22}
                    strokeWidth={active ? 2.5 : 1.8}
                    className={`transition-colors ${active ? 'text-[#1A73E8]' : 'text-[#79747E]'}`}
                  />
                </div>
                <span
                  className={`text-[10px] leading-none font-medium transition-colors ${
                    active ? 'text-[#1A73E8] font-semibold' : 'text-[#79747E]'
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default AndroidLayout;
