import { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { formatDateID, formatTimestampID } from '../lib/utils';
import { MemberStatusTag } from '../components/StatusBadge';
import type { ScanResultStatus } from '../types';

export function ScanHistoryPage() {
  const { scanLogs } = useGymData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ScanResultStatus>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scanLogs.filter((sc) => {
      if (statusFilter !== 'all' && sc.resultStatus !== statusFilter) return false;
      if (q) {
        return (
          (sc.memberName || '').toLowerCase().includes(q) ||
          (sc.memberCode || '').toLowerCase().includes(q) ||
          sc.scannedCode.toLowerCase().includes(q) ||
          sc.scannedByName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scanLogs, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#111111]">Riwayat Scan Kartu Member</h1>
        <p className="text-sm text-zinc-600 mt-0.5">
          Catatan lengkap setiap pemindaian barcode dan status keanggotaan saat check-in.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama member, ID, kode barcode, atau petugas..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-100">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'AKTIF', label: 'Aktif' },
            { id: 'AKAN_HABIS', label: 'Segera Habis' },
            { id: 'KEDALUWARSA', label: 'Kedaluwarsa' },
            { id: 'TIDAK_DITEMUKAN', label: 'Tidak Ditemukan' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                statusFilter === tab.id ? 'bg-[#111111] text-[#D4AF37]' : 'text-zinc-600 hover:text-[#111111]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-white">
              <tr>
                <th className="py-3 px-4 font-semibold">Tanggal & Jam Scan</th>
                <th className="py-3 px-4 font-semibold">Kode Terpindai</th>
                <th className="py-3 px-4 font-semibold">Nama Member</th>
                <th className="py-3 px-4 font-semibold">Paket</th>
                <th className="py-3 px-4 font-semibold">Berakhir</th>
                <th className="py-3 px-4 font-semibold text-right">Sisa Hari</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Petugas Scan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-500">
                    <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    Belum ada riwayat pemindaian kartu.
                  </td>
                </tr>
              ) : (
                filtered.map((sc) => (
                  <tr key={sc.id} className="hover:bg-zinc-50">
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      {formatTimestampID(sc.scannedAt)}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-700 whitespace-nowrap">
                      {sc.memberCode || sc.scannedCode}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#111111]">
                      {sc.memberName || <span className="text-zinc-400 italic">Tidak terdaftar</span>}
                    </td>
                    <td className="py-3 px-4">{sc.packageName || '-'}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {sc.endDate ? formatDateID(sc.endDate) : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                      {sc.resultStatus === 'TIDAK_DITEMUKAN'
                        ? '-'
                        : `${sc.daysRemaining ?? 0} hr`}
                    </td>
                    <td className="py-3 px-4">
                      <MemberStatusTag status={sc.resultStatus} />
                    </td>
                    <td className="py-3 px-4 text-zinc-600">{sc.scannedByName}</td>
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
