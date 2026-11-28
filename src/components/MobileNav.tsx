import { useState } from 'react';
import {
  ArrowLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AppPage } from '../types';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { useAndroidBackModal, useBackNavigation } from '../context/BackNavigationContext';
import { DEFAULT_LOGO_PATH } from '../lib/utils';
import { NAV_ITEMS } from './Sidebar';

interface MobileNavProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
}

export function MobileNav({ currentPage, onNavigate }: MobileNavProps) {
  const { staffProfile, isCloudMode, logout } = useAuth();
  const { settings } = useGymData();
  const { triggerBack } = useBackNavigation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useAndroidBackModal(drawerOpen, 'mobile_drawer', () => setDrawerOpen(false));

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(staffProfile.role));
  const logoSrc = settings.logoUrl || DEFAULT_LOGO_PATH;
  const canGoBack = currentPage !== 'dashboard';

  return (
    <>
      {/* Mobile Compact Header with Android Back Navigation support */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#111111] text-white px-3 h-14 flex items-center justify-between border-b border-zinc-800 no-print">
        <div className="flex items-center gap-2 min-w-0">
          {canGoBack && (
            <button
              type="button"
              onClick={triggerBack}
              className="p-2 -ml-1 rounded-lg text-zinc-200 hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Kembali"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <img
            src={logoSrc}
            alt={settings.gymName}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-[#D4AF37]/50 bg-black shrink-0"
          />
          <span className="font-display font-bold text-sm tracking-wide text-[#D4AF37] truncate">
            {settings.gymName || 'SUNS GYM'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="p-2 rounded-lg text-zinc-200 hover:bg-white/10 cursor-pointer"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Slide-Over Menu Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex justify-end no-print">
          <div className="w-72 max-w-[85vw] bg-[#111111] text-white h-full flex flex-col border-l border-zinc-800 pb-[env(safe-area-inset-bottom)]">
            <div className="px-4 py-4 border-b border-zinc-800 flex items-center justify-between">
              <p className="font-display font-bold text-sm text-[#D4AF37]">{settings.gymName || 'SUNS GYM'}</p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onNavigate(item.id);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#D4AF37] text-[#111111] font-bold'
                        : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {isCloudMode && (
              <div className="p-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-zinc-700 text-xs font-semibold text-zinc-200 hover:bg-white/5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Putuskan Akun Google
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Quick Bar positioned safely above Android Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111111] border-t border-zinc-800 pb-[env(safe-area-inset-bottom)] no-print">
        <div className="grid grid-cols-4 h-14">
          {[
            { id: 'dashboard' as AppPage, label: 'Beranda', icon: LayoutDashboard },
            { id: 'register' as AppPage, label: 'Daftar', icon: UserPlus },
            { id: 'scan' as AppPage, label: 'Scan', icon: QrCode },
            { id: 'members' as AppPage, label: 'Member', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                  active ? 'text-[#D4AF37]' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
