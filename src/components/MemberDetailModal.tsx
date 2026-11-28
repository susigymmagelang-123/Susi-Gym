import { useEffect, useState } from 'react';
import {
  CreditCard,
  Eye,
  EyeOff,
  History,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { Member, MemberPrivateIdentity } from '../types';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { formatDateID, formatRupiah, formatTimestampID, getRealtimeMemberStatus } from '../lib/utils';
import { MemberStatusTag } from './StatusBadge';
import { MemberCardGraphic } from './MemberCardGraphic';
import { useToast } from './Toast';

interface MemberDetailModalProps {
  member: Member | null;
  initialTab?: 'profile' | 'card' | 'history';
  onClose: () => void;
  onEdit?: (member: Member) => void;
  onRenew?: (member: Member) => void;
}

export function MemberDetailModal({
  member,
  initialTab = 'profile',
  onClose,
  onEdit,
  onRenew,
}: MemberDetailModalProps) {
  const { canViewPrivateKtp } = useAuth();
  const { transactions, renewals, scanLogs, settings, getMemberPrivateIdentity, logActivity } = useGymData();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'profile' | 'card' | 'history'>(initialTab);
  const [privateKtp, setPrivateKtp] = useState<MemberPrivateIdentity | null>(null);
  const [showSensitive, setShowSensitive] = useState(false);
  const [loadingSensitive, setLoadingSensitive] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
    setShowSensitive(false);
    setPrivateKtp(null);
  }, [member?.id, initialTab]);

  if (!member) return null;

  const rtStatus = getRealtimeMemberStatus(member, settings.expiringThresholdDays);
  const memberTx = transactions.filter((t) => t.memberId === member.id);
  const memberRenewals = renewals.filter((r) => r.memberId === member.id);
  const memberScans = scanLogs.filter((s) => s.memberId === member.id);

  const handleToggleSensitive = async () => {
    if (!canViewPrivateKtp) {
      showToast('Akses Terbatas', 'Hanya Admin dan Super Admin yang dapat membuka NIK lengkap dan foto KTP.', 'warning');
      return;
    }
    if (showSensitive) {
      setShowSensitive(false);
      return;
    }
    if (!privateKtp) {
      setLoadingSensitive(true);
      try {
        const data = await getMemberPrivateIdentity(member.id);
        setPrivateKtp(data);
        await logActivity('Akses Data KTP Privat', 'member', `Membuka NIK/KTP ${member.memberCode}`, member.id);
      } catch (err) {
        showToast('Gagal memuat data KTP', err instanceof Error ? err.message : 'Kesalahan akses.', 'error');
        setLoadingSensitive(false);
        return;
      } finally {
        setLoadingSensitive(false);
      }
    }
    setShowSensitive(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-4xl overflow-hidden my-auto">
        {/* Top Header */}
        <div className="bg-[#111111] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#D4AF37]/30 no-print">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#D4AF37]/50 bg-zinc-900 shrink-0 flex items-center justify-center">
              {member.photoUrl ? (
                <img src={member.photoUrl} alt={member.fullName} className="w-full h-full object-cover" />
              ) : (
                <User className="w-6 h-6 text-zinc-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-bold text-lg text-white truncate">{member.fullName}</h2>
                <span className="font-mono text-xs font-semibold text-[#D4AF37]">{member.memberCode}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mt-0.5">
                <span>Paket {member.packageName}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Berakhir {formatDateID(member.endDate)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <MemberStatusTag status={rtStatus.status} daysRemaining={rtStatus.daysRemaining} />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Tutup detail member"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 border-b border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'profile'
                  ? 'border-[#D4AF37] text-[#111111]'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Detail Profil & Keanggotaan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('card')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'card'
                  ? 'border-[#D4AF37] text-[#111111]'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              Kartu Member
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'history'
                  ? 'border-[#D4AF37] text-[#111111]'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Riwayat ({memberTx.length + memberScans.length})
            </button>
          </div>

          <div className="flex items-center gap-2 pb-2 sm:pb-0">
            {onRenew && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRenew(member);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Perpanjang
              </button>
            )}
            {onEdit && canViewPrivateKtp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(member);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-semibold hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Data
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Data Pribadi */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#111111] pb-2 border-b border-zinc-200">
                  Data Pribadi Anggota
                </h3>

                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">ID Member</dt>
                    <dd className="font-mono font-semibold text-[#111111] tabular-nums">{member.memberCode}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Token Barcode</dt>
                    <dd className="font-mono text-xs text-zinc-700 tabular-nums">{member.barcodeToken}</dd>
                  </div>
                  <div className="flex justify-between items-center gap-4">
                    <dt className="text-zinc-500">NIK (Privasi)</dt>
                    <dd className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#111111] tabular-nums">
                        {showSensitive && privateKtp?.nik ? privateKtp.nik : member.nikMasked}
                      </span>
                      {canViewPrivateKtp ? (
                        <button
                          type="button"
                          onClick={handleToggleSensitive}
                          disabled={loadingSensitive}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-300 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                        >
                          {showSensitive ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          {loadingSensitive ? 'Memuat...' : showSensitive ? 'Sembunyikan' : 'Lihat KTP'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                          <Lock className="w-3 h-3" /> Terbatas
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Tempat, Tgl Lahir</dt>
                    <dd className="font-medium text-right">
                      {[member.birthPlace, member.birthDate ? formatDateID(member.birthDate) : '']
                        .filter(Boolean)
                        .join(', ') || '-'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Jenis Kelamin</dt>
                    <dd className="font-medium">{member.gender}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" /> No. HP / WA
                    </dt>
                    <dd className="font-mono font-medium tabular-nums">{member.phone}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" /> Email
                    </dt>
                    <dd className="font-medium">{member.email || '-'}</dd>
                  </div>
                  <div className="pt-2 border-t border-zinc-100">
                    <dt className="text-zinc-500 flex items-center gap-1.5 mb-1">
                      <MapPin className="w-3.5 h-3.5" /> Alamat Lengkap
                    </dt>
                    <dd className="text-zinc-800 leading-relaxed">
                      {[
                        member.address,
                        member.rtRw ? `RT/RW ${member.rtRw}` : '',
                        member.kelurahan ? `Kel. ${member.kelurahan}` : '',
                        member.kecamatan ? `Kec. ${member.kecamatan}` : '',
                        member.city,
                        member.province,
                      ]
                        .filter(Boolean)
                        .join(', ') || '-'}
                    </dd>
                  </div>
                </dl>

                {showSensitive && privateKtp?.ktpPhotoUrl && (
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#B59024]" />
                        Arsip Foto KTP (Khusus Admin)
                      </span>
                    </div>
                    <img
                      src={privateKtp.ktpPhotoUrl}
                      alt="Arsip KTP"
                      className="w-full max-h-48 object-contain rounded-lg border border-zinc-200 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Data Keanggotaan */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-[#111111] pb-2 border-b border-zinc-200">
                  Informasi Keanggotaan & Pembayaran
                </h3>
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Tanggal Pendaftaran</dt>
                    <dd className="font-medium tabular-nums">{formatDateID(member.registrationDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Paket Membership</dt>
                    <dd className="font-semibold text-[#111111]">
                      {member.packageName} ({member.durationDays} hari)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Mulai Aktif</dt>
                    <dd className="font-medium tabular-nums">{formatDateID(member.startDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Tanggal Berakhir</dt>
                    <dd className="font-bold text-[#111111] tabular-nums">{formatDateID(member.endDate)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Sisa Masa Aktif</dt>
                    <dd className="font-mono font-bold tabular-nums">
                      {rtStatus.daysRemaining >= 0 ? `${rtStatus.daysRemaining} hari` : `Lewat ${Math.abs(rtStatus.daysRemaining)} hari`}
                    </dd>
                  </div>
                  <div className="pt-2 border-t border-zinc-100 flex justify-between gap-4">
                    <dt className="text-zinc-500">Harga Paket</dt>
                    <dd className="font-mono tabular-nums">{formatRupiah(member.packagePrice)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Diskon</dt>
                    <dd className="font-mono text-zinc-600 tabular-nums">- {formatRupiah(member.discount)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-700 font-semibold">Total Pembayaran</dt>
                    <dd className="font-mono font-bold text-[#111111] tabular-nums">{formatRupiah(member.totalPaid)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-zinc-500">Metode / Status Bayar</dt>
                    <dd className="font-medium">
                      {member.paymentMethod} · <span className="font-semibold">{member.paymentStatus}</span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 pt-2 border-t border-zinc-100 text-xs text-zinc-500">
                    <dt>Didaftarkan oleh</dt>
                    <dd>{member.createdByName}</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {activeTab === 'card' && (
            <MemberCardGraphic
              member={member}
              settings={settings}
              onReprintLogged={async (m) => {
                await logActivity('Cetak Ulang Kartu Member', 'member', `Mencetak ulang kartu ${m.memberCode}`, m.id);
                showToast('Cetak Ulang Dicatat', `Riwayat cetak ulang kartu ${m.memberCode} telah disimpan.`);
              }}
            />
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                  Riwayat Transaksi & Perpanjangan ({memberTx.length})
                </h4>
                {memberTx.length === 0 ? (
                  <p className="text-xs text-zinc-500">Belum ada riwayat transaksi.</p>
                ) : (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                          <th className="py-2.5 px-3 font-semibold">Jenis</th>
                          <th className="py-2.5 px-3 font-semibold">Paket</th>
                          <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                          <th className="py-2.5 px-3 font-semibold">Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {memberTx.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2.5 px-3 font-mono tabular-nums">{formatDateID(tx.transactionDate)}</td>
                            <td className="py-2.5 px-3 font-medium">{tx.type}</td>
                            <td className="py-2.5 px-3">{tx.packageName}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                              {formatRupiah(tx.totalPaid)}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-600">{tx.processedByName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {memberRenewals.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                    Detail Perpanjangan ({memberRenewals.length})
                  </h4>
                  <div className="border border-zinc-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Waktu</th>
                          <th className="py-2.5 px-3 font-semibold">Paket Baru</th>
                          <th className="py-2.5 px-3 font-semibold">Masa Aktif Baru</th>
                          <th className="py-2.5 px-3 font-semibold">Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {memberRenewals.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3 tabular-nums">{formatTimestampID(r.createdAt)}</td>
                            <td className="py-2.5 px-3 font-medium">{r.packageName}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">
                              {formatDateID(r.newStartDate)} s/d {formatDateID(r.newEndDate)}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-600">{r.processedByName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                  Riwayat Scan Kartu ({memberScans.length})
                </h4>
                {memberScans.length === 0 ? (
                  <p className="text-xs text-zinc-500">Belum ada riwayat scan kartu.</p>
                ) : (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Waktu Scan</th>
                          <th className="py-2.5 px-3 font-semibold">Status Hasil</th>
                          <th className="py-2.5 px-3 font-semibold">Sisa Hari</th>
                          <th className="py-2.5 px-3 font-semibold">Petugas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {memberScans.map((sc) => (
                          <tr key={sc.id}>
                            <td className="py-2.5 px-3 tabular-nums">{formatTimestampID(sc.scannedAt)}</td>
                            <td className="py-2.5 px-3">
                              <MemberStatusTag status={sc.resultStatus} />
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">{sc.daysRemaining ?? 0} hr</td>
                            <td className="py-2.5 px-3 text-zinc-600">{sc.scannedByName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
