import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import type { Language } from '../i18n';

const LANG_FLAGS: Record<Language, string> = { en: '🇬🇧', tr: '🇹🇷', de: '🇩🇪' };

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useLanguage();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await api.post<{ token: string }>('/login', { email, password });
      login(response.token);
      navigate('/');
    } catch (err: any) {
      setError(err.data?.error || err.message || t.auth.loginFailed);
    } finally {
      setLoading(false);
    }
  };

  const languages: Language[] = ['en', 'tr', 'de'];

  return (
    <div className="min-h-screen flex bg-[#F2F4F8]">

      <div
        className="hidden lg:flex flex-col items-start justify-between w-[420px] xl:w-[480px] flex-shrink-0 p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(145deg, #1A73E8 0%, #0D47A1 100%)' }}
      >
        <div className="absolute top-[-60px] right-[-60px] w-64 h-64 rounded-full bg-white/10" />
        <div className="absolute bottom-[-40px] left-[-40px] w-48 h-48 rounded-full bg-white/10" />
        <div className="absolute bottom-24 right-8 w-24 h-24 rounded-full bg-white/5" />

        <div className="relative z-10">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mb-6 backdrop-blur-sm">
            <span className="text-white text-2xl font-bold">T</span>
          </div>
          <h1 className="text-white text-4xl font-bold leading-tight mb-3">
            {t.common.appName}
          </h1>
          <p className="text-blue-100 text-lg leading-relaxed max-w-[280px]">
            {t.home.subtitle}
          </p>
        </div>

        <p className="relative z-10 text-blue-200 text-sm">
          © 2026 ft_transcendence
        </p>
      </div>

      <div className="flex-1 flex flex-col min-h-screen">

        <div className="flex justify-between items-center px-6 pt-5">
          {/* mobile */}
          <div className="lg:hidden flex items-center gap-2">
            <div className="w-9 h-9 bg-[#1A73E8] rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-base">T</span>
            </div>
            <span className="text-[16px] font-bold text-[#1A73E8]">{t.common.appName}</span>
          </div>
          <div className="lg:ml-auto">
            {/* langs */}
            <div className="relative">
              <button
                onClick={() => setShowLangMenu((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-full text-sm font-medium text-[#49454F] shadow-sm border border-gray-100 hover:border-[#1A73E8] transition-colors"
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
                          language === lang ? 'bg-[#D2E3FC] text-[#1A73E8]' : 'text-[#1C1B1F] hover:bg-[#F1F3F4]'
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
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
          <div className="w-full max-w-sm">

            <div className="mb-8">
              <div className="lg:hidden w-14 h-14 bg-[#1A73E8] rounded-[18px] flex items-center justify-center mb-5 shadow-lg shadow-blue-200">
                <span className="text-white text-2xl font-bold">T</span>
              </div>
              <h1 className="text-[28px] font-bold text-[#1C1B1F] leading-tight">
                {t.auth.welcomeBack}
              </h1>
              <p className="text-[#49454F] mt-1.5 text-[15px]">{t.auth.signInToContinue}</p>
            </div>

            {/* card */}
            <div className="bg-white rounded-[28px] shadow-sm border border-gray-100 overflow-hidden">
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#49454F] uppercase tracking-wider ml-1">
                    {t.auth.email}
                  </label>
                  <input
                    type="email"
                    placeholder={t.auth.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3.5 bg-[#F1F3F4] rounded-xl text-[#1C1B1F] placeholder-[#79747E] outline-none focus:ring-2 focus:ring-[#1A73E8] focus:bg-white transition-all text-[15px]"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#49454F] uppercase tracking-wider ml-1">
                    {t.auth.password}
                  </label>
                  <input
                    type="password"
                    placeholder={t.auth.password}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3.5 bg-[#F1F3F4] rounded-xl text-[#1C1B1F] placeholder-[#79747E] outline-none focus:ring-2 focus:ring-[#1A73E8] focus:bg-white transition-all text-[15px]"
                    required
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-2 bg-[#FCE8E6] text-[#C5221F] text-sm px-4 py-3 rounded-xl">
                    <span>⚠️</span>
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-[#1A73E8] text-white font-bold rounded-xl text-[15px] hover:bg-[#1557B0] active:scale-[0.98] transition-all disabled:opacity-50 shadow-md shadow-blue-100 mt-2"
                >
                  {loading ? t.auth.signingIn : t.auth.signIn}
                </button>
              </form>

              <div className="flex items-center px-6 pb-2">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="px-3 text-xs text-[#79747E] font-medium">or</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              <div className="px-6 pb-6">
                <button
                  onClick={() => (window.location.href = 'http://localhost:4000/auth/google')}
                  className="w-full py-3.5 bg-white border border-gray-200 text-[#1C1B1F] font-medium rounded-xl flex items-center justify-center gap-3 hover:bg-[#F1F3F4] active:scale-[0.98] transition-all text-[15px]"
                >
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt="Google"
                    className="w-5 h-5"
                  />
                  <span>{t.auth.continueWithGoogle}</span>
                </button>
              </div>
            </div>

            <p className="mt-6 text-center text-[#49454F] text-sm">
              {t.auth.noAccount}{' '}
              <Link to="/register" className="text-[#1A73E8] font-bold">
                {t.auth.signUp}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
