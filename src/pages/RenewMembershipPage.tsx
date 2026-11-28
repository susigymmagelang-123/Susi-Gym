import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Loader2, RefreshCw, Search, User } from 'lucide-react';
import type { Member, PaymentMethod, PaymentStatus } from '../types';
import { useGymData } from '../context/GymDataContext';
import {
  addDaysISO,
  diffDaysFromToday,
  formatDateID,
  formatRupiah,
  formatTimestampID,
  getRealtimeMemberStatus,
  todayISO,
} from '../lib/utils';
import { MemberStatusTag } from '../components/StatusBadge';
import { useToast } from '../components/Toast';

interface RenewMembershipPageProps {
  preselectedMember?: Member | null;
}

export function RenewMembershipPage({ preselectedMember }: RenewMembershipPageProps) {
  const { members, packages, renewals, settings, renewMember } = useGymData();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState<string>(preselectedMember?.id || '');

  const [packageId, setPackageId] = useState('');
  const [packageName, setPackageName] = useState('');
  const [durationDays, setDurationDays] = useState(30);
  const [amount, setAmount] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Lunas');
  const [expiredStartDate, setExpiredStartDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (preselectedMember) {
      setSelectedMemberId(preselectedMember.id);
    }
  }, [preselectedMember]);

  useEffect(() => {
    const activePkgs = packages.filter((p) => p.isActive);
    if (!packageId && activePkgs.length > 0) {
      const def = activePkgs.find((p) => p.name.toLowerCase().includes('bulanan')) || activePkgs[0];
      setPackageId(def.id);
      setPackageName(def.name);
      setDurationDays(def.durationDays);
      setAmount(def.price);
    }
  }, [packages, packageId]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q)
    );
  }, [members, search]);

  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;

  // Business Rule:
  // If member is still active (endDate >= today && status === 'active'), newStartDate = endDate + 1 day.
  // If member is already expired, newStartDate = admin-chosen start date (default today).
  const isCurrentlyActive = selectedMember
    ? selectedMember.membershipStatus === 'active' && diffDaysFromToday(selectedMember.endDate) >= 0
    : false;

  const computedStartDate = selectedMember
    ? isCurrentlyActive
      ? addDaysISO(selectedMember.endDate, 1)
      : expiredStartDate
    : todayISO();

  const computedEndDate = addDaysISO(computedStartDate, durationDays);
  const totalPaid = Math.max(0, amount - discount);

  const handleSelectPackage = (id: string) => {
    const found = packages.find((p) => p.id === id);
    if (!found) return;
    setPackageId(found.id);
    setPackageName(found.name);
    setDurationDays(found.durationDays);
    setAmount(found.price);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember) {
      showToast('Pilih Member', 'Cari dan pilih member yang akan diperpanjang terlebih dahulu.', 'warning');
      return;
    }
    if (!packageId) {
      showToast('Pilih Paket', 'Pilih paket perpanjangan terlebih dahulu.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await renewMember({
        member: selectedMember,
        packageId,
        packageName,
        durationDays,
        amount,
        discount,
        totalPaid,
        paymentMethod,
        paymentStatus,
        newStartDate: computedStartDate,
        newEndDate: computedEndDate,
        notes,
      });
      showToast(
        'Perpanjangan Berhasil',
        `Masa aktif ${selectedMember.fullName} diperpanjang hingga ${formatDateID(computedEndDate)}.`
      );
      setDiscount(0);
      setNotes('');
    } catch (err) {
      showToast('Gagal Memperpanjang', err instanceof Error ? err.message : 'Terjadi kesalahan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#111111]">Perpanjangan Membership</h1>
        <p className="text-sm text-zinc-600 mt-0.5">
          Perpanjangan member aktif otomatis disambung setelah tanggal kedaluwarsa sebelumnya; member kedaluwarsa dimulai dari tanggal pilihan admin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Member Search Picker */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-zinc-200 overflow-hidden">
          <div className="p-4 border-b border-zinc-200 space-y-2">
            <h2 className="font-display font-bold text-sm text-[#111111]">1. Cari & Pilih Member</h2>
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik nama, ID member, atau nomor HP..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-zinc-300 text-xs focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-zinc-100">
            {filteredMembers.length === 0 ? (
              <p className="p-6 text-center text-xs text-zinc-500">Tidak ada member cocok.</p>
            ) : (
              filteredMembers.map((m) => {
                const rt = getRealtimeMemberStatus(m, settings.expiringThresholdDays);
                const selected = selectedMember?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      selected ? 'bg-[#111111] text-white' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-zinc-200 shrink-0 flex items-center justify-center">
                      {m.photoUrl ? (
                        <img src={m.photoUrl} alt={m.fullName} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-zinc-500" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold truncate ${selected ? 'text-[#D4AF37]' : 'text-[#111111]'}`}>
                        {m.fullName}
                      </p>
                      <p className={`text-[11px] font-mono ${selected ? 'text-zinc-300' : 'text-zinc-500'}`}>
                        {m.memberCode} · Exp {formatDateID(m.endDate)}
                      </p>
                    </div>
                    {!selected && <MemberStatusTag status={rt.status} />}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Renewal Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-5">
          <h2 className="font-display font-bold text-base text-[#111111] border-b border-zinc-200 pb-3">
            2. Detail Paket & Pembayaran Perpanjangan
          </h2>

          {!selectedMember ? (
            <div className="py-12 text-center text-zinc-500 text-sm">
              Pilih member dari daftar di sebelah kiri untuk memproses perpanjangan.
            </div>
          ) : (
            <>
              {/* Current Member Summary */}
              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-[#111111]">{selectedMember.fullName}</p>
                  <p className="text-xs text-zinc-600 font-mono mt-0.5">
                    {selectedMember.memberCode} · Paket saat ini: {selectedMember.packageName} (s/d{' '}
                    {formatDateID(selectedMember.endDate)})
                  </p>
                </div>
                <MemberStatusTag
                  status={getRealtimeMemberStatus(selectedMember, settings.expiringThresholdDays).status}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Pilih Paket Baru</label>
                  <select
                    value={packageId}
                    onChange={(e) => handleSelectPackage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm bg-white"
                  >
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.durationDays} hari) — {formatRupiah(p.price)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Durasi Perpanjangan (Hari)</label>
                  <input
                    type="number"
                    min={1}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Harga Paket (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={amount}
                    onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Diskon (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Metode Pembayaran</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS">QRIS</option>
                    <option value="Kartu Debit/Kredit">Kartu Debit/Kredit</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Status Pembayaran</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                  >
                    <option value="Lunas">Lunas</option>
                    <option value="DP">DP</option>
                    <option value="Belum Lunas">Belum Lunas</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {isCurrentlyActive ? 'Mulai Aktif Baru (Otomatis Lanjut)' : 'Tanggal Mulai Baru (Member Kedaluwarsa)'}
                  </label>
                  {isCurrentlyActive ? (
                    <input
                      type="text"
                      readOnly
                      value={formatDateID(computedStartDate)}
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-sm font-semibold tabular-nums"
                    />
                  ) : (
                    <input
                      type="date"
                      value={expiredStartDate}
                      onChange={(e) => setExpiredStartDate(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm"
                    />
                  )}
                </div>

                <div className="sm:col-span-2 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
                    <Calendar className="w-4 h-4 text-amber-700" />
                    Masa Aktif Setelah Perpanjangan:
                  </span>
                  <span className="font-mono font-bold text-sm text-[#111111] tabular-nums">
                    {formatDateID(computedStartDate)} s/d {formatDateID(computedEndDate)}
                  </span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Catatan (Opsional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Misal: Promo perpanjangan awal bulan"
                    className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#111111] text-white flex items-center justify-between">
                <span className="text-xs text-zinc-300">Total Pembayaran Perpanjangan</span>
                <span className="font-mono font-bold text-xl text-[#D4AF37] tabular-nums">
                  {formatRupiah(totalPaid)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] text-[#111111] font-bold text-sm hover:bg-[#E5C158] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menyimpan Perpanjangan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Simpan Transaksi & Perpanjang Masa Aktif
                  </>
                )}
              </button>
            </>
          )}
        </form>
      </div>

      {/* Renewal History Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-[#B59024]" />
          <h2 className="font-display font-bold text-base text-[#111111]">Riwayat Perpanjangan Membership</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Waktu Proses</th>
                <th className="py-3 px-4 font-semibold">ID Member</th>
                <th className="py-3 px-4 font-semibold">Nama Member</th>
                <th className="py-3 px-4 font-semibold">Paket Baru</th>
                <th className="py-3 px-4 font-semibold">Exp Sebelumnya</th>
                <th className="py-3 px-4 font-semibold">Masa Aktif Baru</th>
                <th className="py-3 px-4 font-semibold text-right">Total Bayar</th>
                <th className="py-3 px-4 font-semibold">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {renewals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-500">
                    Belum ada riwayat perpanjangan membership.
                  </td>
                </tr>
              ) : (
                renewals.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-50">
                    <td className="py-2.5 px-4 tabular-nums">{formatTimestampID(r.createdAt)}</td>
                    <td className="py-2.5 px-4 font-mono font-bold">{r.memberCode}</td>
                    <td className="py-2.5 px-4 font-semibold text-[#111111]">{r.memberName}</td>
                    <td className="py-2.5 px-4">{r.packageName}</td>
                    <td className="py-2.5 px-4 font-mono text-zinc-500 tabular-nums">
                      {formatDateID(r.previousEndDate)}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatDateID(r.newStartDate)} s/d {formatDateID(r.newEndDate)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums">
                      {formatRupiah(r.totalPaid)}
                    </td>
                    <td className="py-2.5 px-4 text-zinc-600">{r.processedByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
