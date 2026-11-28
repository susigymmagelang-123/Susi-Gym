import {
  BarChart3,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  QrCode,
  Receipt,
  RefreshCw,
  Settings,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AppPage, StaffRole } from '../types';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { DEFAULT_LOGO_PATH } from '../lib/utils';

export interface NavItem {
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
  roles: StaffRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'register', label: 'Pendaftaran Member', icon: UserPlus, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'scan', label: 'Scan Member', icon: QrCode, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'members', label: 'Daftar Member', icon: Users, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'cards', label: 'Kartu & Cetak', icon: CreditCard, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'renewals', label: 'Perpanjangan', icon: RefreshCw, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'scan-history', label: 'Riwayat Scan', icon: History, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'transactions', label: 'Transaksi', icon: Receipt, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'reports', label: 'Laporan', icon: BarChart3, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'admins', label: 'Manajemen Admin', icon: Shield, roles: ['super_admin', 'admin', 'kasir'] },
  { id: 'settings', label: 'Pengaturan', icon: Settings, roles: ['super_admin', 'admin'] },
];

interface SidebarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
}

export function Sidebar({ currentPage, onNavigate }: SidebarProps) {
  const { staffProfile, isCloudMode, logout } = useAuth();
  const { settings } = useGymData();

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(staffProfile.role));
  const logoSrc = settings.logoUrl || DEFAULT_LOGO_PATH;

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#111111] text-white border-r border-zinc-800 z-30 no-print">
      {/* Brand Logo */}
      <div className="px-5 py-5 border-b border-zinc-800/90 flex items-center gap-3">
        <img
          src={logoSrc}
          alt={settings.gymName}
          referrerPolicy="no-referrer"
          className="w-10 h-10 rounded-xl object-cover border border-[#D4AF37]/50 bg-black shrink-0"
        />
        <div className="min-w-0">
          <p className="font-display font-bold text-base tracking-wide text-[#D4AF37] truncate">
            {settings.gymName || 'SUNS GYM'}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#D4AF37] text-[#111111] font-bold shadow-sm'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#111111]' : 'text-zinc-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Optional Cloud Account Footer only when linked to Google */}
      {isCloudMode && (
        <div className="p-3.5 border-t border-zinc-800 bg-[#161618]">
          <div className="flex items-center gap-3 mb-3">
            {staffProfile.photoUrl ? (
              <img
                src={staffProfile.photoUrl}
                alt={staffProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/40 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] flex items-center justify-center font-bold text-sm shrink-0">
                {staffProfile.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{staffProfile.displayName}</p>
              <p className="text-[11px] text-zinc-400 truncate">{staffProfile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-zinc-700 text-xs font-semibold text-zinc-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Putuskan Akun Google
          </button>
        </div>
      )}
    </aside>
  );
}
