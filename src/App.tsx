import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { AppPage, Member } from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GymDataProvider } from './context/GymDataContext';
import {
  BackNavigationProvider,
  useAndroidBackModal,
  useBackNavigation,
} from './context/BackNavigationContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { MemberDetailModal } from './components/MemberDetailModal';
import { DashboardPage } from './pages/DashboardPage';
import { RegisterMemberPage } from './pages/RegisterMemberPage';
import { MembersListPage } from './pages/MembersListPage';
import { PrintCardPage } from './pages/PrintCardPage';
import { ScanMemberPage } from './pages/ScanMemberPage';
import { ScanHistoryPage } from './pages/ScanHistoryPage';
import { RenewMembershipPage } from './pages/RenewMembershipPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminManagementPage } from './pages/AdminManagementPage';
import { SettingsPage } from './pages/SettingsPage';

function AppShell() {
  const { authReady, isCloudMode, staffProfile, canManagePackages } = useAuth();
  const { pushPageHistory, registerPageBackHandler } = useBackNavigation();

  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const pageStackRef = useRef<AppPage[]>(['dashboard']);
  const currentPageRef = useRef<AppPage>('dashboard');
  currentPageRef.current = currentPage;

  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [renewTargetMember, setRenewTargetMember] = useState<Member | null>(null);
  const [detailModal, setDetailModal] = useState<{
    member: Member | null;
    tab: 'profile' | 'card' | 'history';
  }>({ member: null, tab: 'profile' });

  const closeDetailModal = useCallback(() => {
    setDetailModal({ member: null, tab: 'profile' });
  }, []);

  useAndroidBackModal(Boolean(detailModal.member), 'modal_member_detail', closeDetailModal);

  useEffect(() => {
    registerPageBackHandler(() => {
      if (pageStackRef.current.length > 1) {
        pageStackRef.current.pop();
        const prev = pageStackRef.current[pageStackRef.current.length - 1];
        if (prev !== 'register') setEditingMember(null);
        setCurrentPage(prev);
        return true;
      }
      if (currentPageRef.current !== 'dashboard') {
        pageStackRef.current = ['dashboard'];
        setEditingMember(null);
        setCurrentPage('dashboard');
        return true;
      }
      return false;
    });
  }, [registerPageBackHandler]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#D4AF37]" />
        <p className="text-sm text-zinc-300 font-medium">Memuat SUNS GYM...</p>
      </div>
    );
  }

  const handleNavigate = (page: AppPage) => {
    const targetPage = page === 'settings' && !canManagePackages ? 'dashboard' : page;
    if (targetPage !== 'register') {
      setEditingMember(null);
    }
    if (targetPage === currentPage) return;

    if (targetPage === 'dashboard') {
      pageStackRef.current = ['dashboard'];
    } else {
      pageStackRef.current.push(targetPage);
    }
    pushPageHistory(targetPage);
    setCurrentPage(targetPage);
  };

  const handleOpenEdit = (member: Member) => {
    setEditingMember(member);
    if (currentPage !== 'register') {
      pageStackRef.current.push('register');
      pushPageHistory('register');
    }
    setCurrentPage('register');
  };

  const handleOpenRenew = (member: Member) => {
    setRenewTargetMember(member);
    if (currentPage !== 'renewals') {
      pageStackRef.current.push('renewals');
      pushPageHistory('renewals');
    }
    setCurrentPage('renewals');
  };

  const pageTitleMap: Record<AppPage, string> = {
    dashboard: 'Dashboard',
    register: editingMember ? 'Edit Data Member' : 'Pendaftaran Member Baru',
    members: 'Daftar & Manajemen Member',
    cards: 'Kartu Member & Cetak Kartu',
    scan: 'Scan Barcode Member',
    'scan-history': 'Riwayat Scan Kartu',
    renewals: 'Perpanjangan Membership',
    transactions: 'Transaksi & Pembayaran',
    reports: 'Laporan & Ekspor Data',
    admins: 'Manajemen Admin & Profil',
    settings: 'Pengaturan Aplikasi',
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#111111] flex flex-col lg:flex-row">
      <Sidebar currentPage={currentPage} onNavigate={handleNavigate} />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <MobileNav currentPage={currentPage} onNavigate={handleNavigate} />

        {/* Desktop Top Header */}
        <header className="hidden lg:flex items-center justify-between gap-8 px-8 h-16 bg-white border-b border-zinc-200 sticky top-0 z-20 no-print">
          <span className="font-display font-bold text-base text-[#111111] truncate">
            {pageTitleMap[currentPage]}
          </span>

          {isCloudMode && (
            <span className="text-xs font-medium text-zinc-600 whitespace-nowrap shrink-0">
              {staffProfile.displayName}
            </span>
          )}
        </header>

        {/* Main Viewport with safe bottom clearance above Android navigation bar */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-10 max-w-[1440px] w-full mx-auto">
          {currentPage === 'dashboard' && (
            <DashboardPage
              onNavigate={handleNavigate}
              onSelectMember={(m) => setDetailModal({ member: m, tab: 'profile' })}
            />
          )}

          {currentPage === 'register' && (
            <RegisterMemberPage
              editingMember={editingMember}
              onCancelEdit={() => {
                setEditingMember(null);
                handleNavigate('members');
              }}
              onNavigate={handleNavigate}
            />
          )}

          {currentPage === 'members' && (
            <MembersListPage
              onNavigate={handleNavigate}
              onViewMember={(m, tab = 'profile') => setDetailModal({ member: m, tab })}
              onEditMember={handleOpenEdit}
              onRenewMember={handleOpenRenew}
            />
          )}

          {currentPage === 'cards' && <PrintCardPage />}

          {currentPage === 'scan' && (
            <ScanMemberPage
              onRenewMember={handleOpenRenew}
              onViewMember={(m) => setDetailModal({ member: m, tab: 'profile' })}
            />
          )}

          {currentPage === 'scan-history' && <ScanHistoryPage />}

          {currentPage === 'renewals' && <RenewMembershipPage preselectedMember={renewTargetMember} />}

          {currentPage === 'transactions' && <TransactionsPage />}

          {currentPage === 'reports' && <ReportsPage />}

          {currentPage === 'admins' && <AdminManagementPage />}

          {currentPage === 'settings' && <SettingsPage />}
        </main>
      </div>

      <MemberDetailModal
        member={detailModal.member}
        initialTab={detailModal.tab}
        onClose={closeDetailModal}
        onEdit={handleOpenEdit}
        onRenew={handleOpenRenew}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <GymDataProvider>
            <BackNavigationProvider>
              <AppShell />
            </BackNavigationProvider>
          </GymDataProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
