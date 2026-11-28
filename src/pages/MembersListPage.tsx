import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  User,
  UserPlus,
} from 'lucide-react';
import type { AppPage, Member } from '../types';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { formatDateID, getRealtimeMemberStatus } from '../lib/utils';
import { MemberStatusTag } from '../components/StatusBadge';
import { useToast } from '../components/Toast';

interface MembersListPageProps {
  onNavigate: (page: AppPage) => void;
  onViewMember: (member: Member, tab?: 'profile' | 'card' | 'history') => void;
  onEditMember: (member: Member) => void;
  onRenewMember: (member: Member) => void;
}

export function MembersListPage({
  onNavigate,
  onViewMember,
  onEditMember,
  onRenewMember,
}: MembersListPageProps) {
  const { canDeleteMember, canViewPrivateKtp } = useAuth();
  const { members, packages, settings, deleteMember } = useGymData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'AKTIF' | 'AKAN_HABIS' | 'NONAKTIF' | 'KEDALUWARSA'>('all');
  const [packageFilter, setPackageFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<'reg_desc' | 'reg_asc' | 'end_asc' | 'name_asc'>('reg_desc');
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [confirmDelete, setConfirmDelete] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = members.filter((m) => {
      if (q) {
        const matchText =
          m.fullName.toLowerCase().includes(q) ||
          m.memberCode.toLowerCase().includes(q) ||
          m.phone.toLowerCase().includes(q);
        if (!matchText) return false;
      }
      if (packageFilter !== 'all' && m.packageId !== packageFilter) return false;
      if (dateFrom && m.registrationDate < dateFrom) return false;
      if (dateTo && m.registrationDate > dateTo) return false;

      if (statusFilter !== 'all') {
        const rt = getRealtimeMemberStatus(m, settings.expiringThresholdDays);
        if (statusFilter === 'AKTIF' && rt.status !== 'AKTIF' && rt.status !== 'AKAN_HABIS') return false;
        if (statusFilter === 'AKAN_HABIS' && rt.status !== 'AKAN_HABIS') return false;
        if (statusFilter === 'NONAKTIF' && rt.status !== 'NONAKTIF') return false;
        if (statusFilter === 'KEDALUWARSA' && rt.status !== 'KEDALUWARSA') return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'reg_asc') return a.registrationDate.localeCompare(b.registrationDate);
      if (sortBy === 'end_asc') return a.endDate.localeCompare(b.endDate);
      if (sortBy === 'name_asc') return a.fullName.localeCompare(b.fullName);
      return b.registrationDate.localeCompare(a.registrationDate);
    });

    return list;
  }, [members, search, statusFilter, packageFilter, dateFrom, dateTo, sortBy, settings.expiringThresholdDays]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMembers = filteredMembers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteMember(confirmDelete);
      showToast('Member Dihapus', `Data ${confirmDelete.fullName} telah dihapus dari sistem.`);
      setConfirmDelete(null);
    } catch (err) {
      showToast('Gagal Menghapus', err instanceof Error ? err.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#111111]">Daftar & Manajemen Member</h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            Total {filteredMembers.length} dari {members.length} anggota terdaftar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4" />
          Tambah Member Baru
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama, ID member, atau nomor HP..."
              className="w-full pl-10 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={packageFilter}
              onChange={(e) => {
                setPackageFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
            >
              <option value="all">Semua Paket</option>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  Paket {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              title="Dari tanggal pendaftaran"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              title="Sampai tanggal pendaftaran"
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs"
            />
          </div>

          <div className="md:col-span-1">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="w-full px-2 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
              title="Urutkan"
            >
              <option value="reg_desc">Terbaru</option>
              <option value="reg_asc">Terlama</option>
              <option value="end_asc">Segera Habis</option>
              <option value="name_asc">Nama A-Z</option>
            </select>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-100">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'AKTIF', label: 'Aktif' },
              { id: 'AKAN_HABIS', label: 'Segera Habis' },
              { id: 'KEDALUWARSA', label: 'Kedaluwarsa' },
              { id: 'NONAKTIF', label: 'Tidak Aktif' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id as typeof statusFilter);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-[#111111] text-[#D4AF37]'
                    : 'text-zinc-600 hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(search || statusFilter !== 'all' || packageFilter !== 'all' || dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setPackageFilter('all');
                setDateFrom('');
                setDateTo('');
                setCurrentPage(1);
              }}
              className="text-xs font-semibold text-zinc-500 hover:text-[#111111] cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* Members Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-white">
              <tr>
                <th className="py-3 px-3 font-semibold w-10">No</th>
                <th className="py-3 px-3 font-semibold">Foto</th>
                <th className="py-3 px-3 font-semibold">ID Member</th>
                <th className="py-3 px-3 font-semibold">Nama Lengkap</th>
                <th className="py-3 px-3 font-semibold">No. HP</th>
                <th className="py-3 px-3 font-semibold">Paket</th>
                <th className="py-3 px-3 font-semibold">Tgl Daftar</th>
                <th className="py-3 px-3 font-semibold">Tgl Berakhir</th>
                <th className="py-3 px-3 font-semibold text-right">Sisa Aktif</th>
                <th className="py-3 px-3 font-semibold">Status</th>
                <th className="py-3 px-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {paginatedMembers.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-zinc-500 text-sm">
                    Tidak ada member yang sesuai dengan kriteria pencarian.
                  </td>
                </tr>
              ) : (
                paginatedMembers.map((m, idx) => {
                  const rt = getRealtimeMemberStatus(m, settings.expiringThresholdDays);
                  const rowNum = (safePage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={m.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-zinc-500 tabular-nums">{rowNum}</td>
                      <td className="py-2.5 px-3">
                        <div className="w-9 h-9 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200 flex items-center justify-center">
                          {m.photoUrl ? (
                            <img src={m.photoUrl} alt={m.fullName} className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-4 h-4 text-zinc-400" />
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#111111] tabular-nums whitespace-nowrap">
                        {m.memberCode}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => onViewMember(m, 'profile')}
                          className="font-semibold text-[#111111] hover:text-[#9B7A16] text-left cursor-pointer"
                        >
                          {m.fullName}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-700 tabular-nums whitespace-nowrap">
                        {m.phone}
                      </td>
                      <td className="py-2.5 px-3 font-medium whitespace-nowrap">{m.packageName}</td>
                      <td className="py-2.5 px-3 font-mono text-zinc-600 tabular-nums whitespace-nowrap">
                        {formatDateID(m.registrationDate)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-[#111111] tabular-nums whitespace-nowrap">
                        {formatDateID(m.endDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        {rt.daysRemaining >= 0 ? `${rt.daysRemaining} hr` : `Lewat ${Math.abs(rt.daysRemaining)} hr`}
                      </td>
                      <td className="py-2.5 px-3">
                        <MemberStatusTag status={rt.status} />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onViewMember(m, 'profile')}
                            title="Lihat Detail Member"
                            className="p-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewMember(m, 'card')}
                            title="Kartu & Cetak"
                            className="p-1.5 rounded-lg border border-zinc-200 text-[#9B7A16] hover:bg-amber-50 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRenewMember(m)}
                            title="Perpanjang Membership"
                            className="p-1.5 rounded-lg border border-zinc-200 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          {canViewPrivateKtp && (
                            <button
                              type="button"
                              onClick={() => onEditMember(m)}
                              title="Edit Data Member"
                              className="p-1.5 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteMember && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(m)}
                              title="Hapus Member"
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-zinc-600">
            <span>Tampilkan</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 rounded border border-zinc-300 bg-white font-mono"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>baris · Halaman {safePage} dari {totalPages}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-zinc-200">
            <h3 className="font-display font-bold text-lg text-[#111111]">Konfirmasi Hapus Member</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus member{' '}
              <span className="font-bold text-[#111111]">{confirmDelete.fullName}</span> (
              <span className="font-mono">{confirmDelete.memberCode}</span>)? Tindakan ini akan menghapus data profil dan arsip KTP terkait secara permanen.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
