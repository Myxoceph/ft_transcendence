import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Trophy, Users, History, Award, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getAvatarUrl } from '../services/userService';

const Home: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const menuItems = [
    { icon: Play,    label: t.home.playNow,     color: '#1A73E8', bg: '#D2E3FC', path: '/game' },
    { icon: Trophy,  label: t.home.tournaments,  color: '#E37400', bg: '#FEF3E2', path: '/tournaments' },
    { icon: Users,   label: t.home.friends,      color: '#7B1EA2', bg: '#F3E5F5', path: '/friends' },
    { icon: History, label: t.home.history,      color: '#D93025', bg: '#FCE8E6', path: '/history' },
    { icon: Award,   label: t.home.ranks,        color: '#1E8E3E', bg: '#CEEAD6', path: '/ranks' },
    { icon: Zap,     label: t.home.quickMatch,   color: '#B06000', bg: '#FEF3E2', path: '/quick-match' },
  ];

  return (
    <div className="space-y-5 animate-page-in">

      <div
        className="rounded-[24px] p-6 md:p-8 text-white relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #1A73E8 0%, #0D47A1 100%)' }}
      >
        <div className="absolute top-[-32px] right-[-32px] w-48 h-48 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, white, transparent)' }} />
        <div className="absolute bottom-[-20px] right-16 w-28 h-28 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, white, transparent)' }} />

        {/* for mobile */}
        <div className="relative z-10 md:hidden">
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={() => navigate('/profile')}
              className="w-11 h-11 rounded-2xl overflow-hidden border-2 border-white/40 flex-shrink-0 hover:scale-105 transition-transform"
            >
              <img src={getAvatarUrl(user?.avatar_url || null)} alt="" className="w-full h-full object-cover" />
            </button>
            <div>
              <p className="text-white/70 text-xs font-medium">{t.home.subtitle}</p>
              <h2 className="text-lg font-bold">{t.home.hello}, {user?.username || 'Player'}!</h2>
            </div>
          </div>
          <button
            onClick={() => navigate('/game')}
            className="bg-white text-[#1A73E8] px-5 py-2 rounded-xl font-bold text-sm shadow-md active:scale-95 transition-transform"
          >
            {t.home.startGame}
          </button>
        </div>

        {/* and desktop */}
        <div className="relative z-10 hidden md:flex items-center justify-between gap-8">
          <div className="flex items-center gap-5">
            <button
              onClick={() => navigate('/profile')}
              className="w-16 h-16 rounded-[20px] overflow-hidden border-2 border-white/40 flex-shrink-0 hover:scale-105 transition-transform shadow-lg"
            >
              <img src={getAvatarUrl(user?.avatar_url || null)} alt="" className="w-full h-full object-cover" />
            </button>
            <div>
              <p className="text-white/70 text-sm font-medium">{t.home.subtitle}</p>
              <h2 className="text-2xl font-bold mt-0.5">{t.home.hello}, {user?.username || 'Player'}!</h2>
            </div>
          </div>
          <button
            onClick={() => navigate('/game')}
            className="bg-white text-[#1A73E8] px-8 py-3 rounded-xl font-bold text-base shadow-md hover:shadow-lg active:scale-95 transition-all flex-shrink-0"
          >
            {t.home.startGame}
          </button>
        </div>
      </div>

      {/* grids */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
        {menuItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              key={index}
              onClick={() => navigate(item.path)}
              className="flex flex-col items-center gap-2 p-4 bg-white rounded-[20px] shadow-sm hover:shadow-md active:scale-95 transition-all border border-gray-50"
            >
              <div
                className="w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center"
                style={{ backgroundColor: item.bg }}
              >
                <Icon size={20} color={item.color} strokeWidth={2} />
              </div>
              <span className="text-[11px] md:text-xs font-semibold text-[#1C1B1F] leading-tight text-center">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* last activities */}
      <div className="bg-white rounded-[24px] overflow-hidden shadow-sm border border-gray-50">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h3 className="text-[17px] font-bold text-[#1C1B1F]">{t.home.recentActivity}</h3>
          <button className="text-xs font-bold text-[#1A73E8] py-1 px-2 rounded-lg hover:bg-[#D2E3FC] transition-colors">
            {t.common.viewAll}
          </button>
        </div>

        <div className="flex flex-col items-center justify-center py-10 md:py-14 px-5 text-center">
          <div className="w-14 h-14 bg-[#F1F3F4] rounded-full flex items-center justify-center mb-3">
            <History size={26} strokeWidth={1.5} className="text-[#79747E]" />
          </div>
          <p className="text-sm font-semibold text-[#49454F]">{t.home.noMatches}</p>
          <p className="text-xs text-[#79747E] mt-1">{t.home.matchHistoryHint}</p>
        </div>
      </div>
    </div>
  );
};

export default Home;
