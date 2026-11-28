import { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CreditCard,
  QrCode,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Clock,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppPage, Member } from '../types';
import { useGymData } from '../context/GymDataContext';
import { formatDateID, formatTimestampID, getRealtimeMemberStatus, todayISO } from '../lib/utils';
import { MemberStatusTag } from '../components/StatusBadge';

interface DashboardPageProps {
  onNavigate: (page: AppPage) => void;
  onSelectMember: (member: Member) => void;
}

export function DashboardPage({ onNavigate, onSelectMember }: DashboardPageProps) {
  const { members, scanLogs, settings, dataLoading } = useGymData();

  const stats = useMemo(() => {
    const today = todayISO();
    let aktif = 0;
    let tidakAktif = 0;
    let segeraHabis = 0;
    let kedaluwarsa = 0;
    let daftarHariIni = 0;

    for (const m of members) {
      if (m.registrationDate === today) daftarHariIni++;
      const rt = getRealtimeMemberStatus(m, settings.expiringThresholdDays);
      if (rt.status === 'AKTIF') aktif++;
      else if (rt.status === 'AKAN_HABIS') {
        aktif++; // Masih aktif namun masuk kategori segera habis
        segeraHabis++;
      } else if (rt.status === 'KEDALUWARSA') kedaluwarsa++;
      else tidakAktif++;
    }

    return {
      total: members.length,
      aktif,
      tidakAktif,
      segeraHabis,
      kedaluwarsa,
      daftarHariIni,
    };
  }, [members, settings.expiringThresholdDays]);

  const growthData = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; jumlah: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(d);
      months.push({ key, label, jumlah: 0 });
    }
    for (const m of members) {
      const ym = (m.registrationDate || '').slice(0, 7);
      const found = months.find((x) => x.key === ym);
      if (found) found.jumlah++;
    }
    return months;
  }, [members]);

  const statusChartData = useMemo(() => {
    const normalAktif = Math.max(0, stats.aktif - stats.segeraHabis);
    return [
      { name: 'Aktif Normal', value: normalAktif, color: '#16A34A' },
      { name: 'Segera Habis', value: stats.segeraHabis, color: '#D97706' },
      { name: 'Kedaluwarsa', value: stats.kedaluwarsa, color: '#DC2626' },
      { name: 'Tidak Aktif', value: stats.tidakAktif, color: '#71717A' },
    ].filter((d) => d.value > 0);
  }, [stats]);

  const recentMembers = members.slice(0, 6);
  const recentScans = scanLogs.slice(0, 6);

  const kpiCards = [
    {
      label: 'Total Seluruh Member',
      value: stats.total,
      icon: Users,
      accent: 'bg-[#111111] text-[#D4AF37]',
    },
    {
      label: 'Member Aktif',
      value: stats.aktif,
      icon: UserCheck,
      accent: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    },
    {
      label: 'Segera Habis (<= 7 Hari)',
      value: stats.segeraHabis,
      icon: AlertTriangle,
      accent: 'bg-amber-50 text-amber-700 border border-amber-200',
    },
    {
      label: 'Member Kedaluwarsa',
      value: stats.kedaluwarsa,
      icon: Clock,
      accent: 'bg-red-50 text-red-700 border border-red-200',
    },
    {
      label: 'Member Tidak Aktif',
      value: stats.tidakAktif,
      icon: UserX,
      accent: 'bg-zinc-100 text-zinc-700 border border-zinc-200',
    },
    {
      label: 'Pendaftaran Hari Ini',
      value: stats.daftarHariIni,
      icon: CalendarPlus,
      accent: 'bg-[#D4AF37]/15 text-[#9B7A16] border border-[#D4AF37]/40',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#111111]">Dashboard Utama</h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            Ringkasan keanggotaan, pemindaian kartu, dan pertumbuhan member {settings.gymName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            Scan Barcode Member
          </button>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Pendaftaran Member Baru
          </button>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-500 leading-snug">{card.label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="font-display font-bold text-2xl text-[#111111] tabular-nums">
                {dataLoading ? '—' : card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Member Growth Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-[#111111]">Grafik Pertumbuhan Member</h2>
              <p className="text-xs text-zinc-500">Jumlah pendaftaran anggota baru dalam 6 bulan terakhir</p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={growthData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#52525B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#52525B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value ?? 0} Member`, 'Pendaftaran']}
                  contentStyle={{
                    backgroundColor: '#111111',
                    borderColor: '#D4AF37',
                    borderRadius: '10px',
                    color: '#FFFFFF',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="jumlah" fill="#D4AF37" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Membership Status Donut Chart */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 flex flex-col justify-between">
          <div>
            <h2 className="font-display font-bold text-base text-[#111111]">Grafik Status Keanggotaan</h2>
            <p className="text-xs text-zinc-500">Distribusi masa aktif member secara real-time</p>
          </div>

          {statusChartData.length === 0 ? (
            <div className="h-52 flex flex-col items-center justify-center text-center text-zinc-400 text-xs">
              <CreditCard className="w-8 h-8 mb-2 opacity-50" />
              Belum ada data member untuk ditampilkan.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${value ?? 0} Member`, String(name ?? '')]}
                    contentStyle={{
                      backgroundColor: '#111111',
                      borderColor: '#D4AF37',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 text-xs">
            {[
              { label: 'Aktif Normal', val: Math.max(0, stats.aktif - stats.segeraHabis), color: 'bg-emerald-600' },
              { label: 'Segera Habis', val: stats.segeraHabis, color: 'bg-amber-600' },
              { label: 'Kedaluwarsa', val: stats.kedaluwarsa, color: 'bg-red-600' },
              { label: 'Tidak Aktif', val: stats.tidakAktif, color: 'bg-zinc-500' },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-zinc-600 truncate">
                  <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${item.color}`} />
                  {item.label}
                </span>
                <span className="font-mono font-bold text-[#111111] tabular-nums">{item.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables: Recent Registrations & Recent Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Aktivitas Pendaftaran Terbaru */}
        <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-[#111111]">Aktivitas Pendaftaran Terbaru</h2>
              <p className="text-xs text-zinc-500">Anggota yang baru bergabung di {settings.gymName}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('members')}
              className="text-xs font-semibold text-[#9B7A16] hover:underline cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>

          {recentMembers.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-zinc-500">Belum ada member terdaftar.</p>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold cursor-pointer"
              >
                Daftarkan Member Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {recentMembers.map((m) => {
                const rt = getRealtimeMemberStatus(m, settings.expiringThresholdDays);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMember(m)}
                    className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111111] truncate">{m.fullName}</p>
                      <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5">
                        <span className="font-mono">{m.memberCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.packageName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDateID(m.registrationDate)}</span>
                      </div>
                    </div>
                    <MemberStatusTag status={rt.status} daysRemaining={rt.daysRemaining} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Riwayat Scan Kartu Terakhir */}
        <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-[#111111]">Riwayat Scan Kartu Terakhir</h2>
              <p className="text-xs text-zinc-500">Log pemeriksaan masa aktif kartu member</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scan-history')}
              className="text-xs font-semibold text-[#9B7A16] hover:underline cursor-pointer"
            >
              Riwayat Lengkap
            </button>
          </div>

          {recentScans.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-zinc-500">Belum ada aktivitas scan kartu member.</p>
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="px-4 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold cursor-pointer"
              >
                Buka Pemindai Barcode
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {recentScans.map((sc) => (
                <div key={sc.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111111] truncate">
                      {sc.memberName || 'Kode Tidak Dikenal'}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5">
                      <span className="font-mono">{sc.memberCode || sc.scannedCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimestampID(sc.scannedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Oleh {sc.scannedByName}</span>
                    </div>
                  </div>
                  <MemberStatusTag status={sc.resultStatus} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
