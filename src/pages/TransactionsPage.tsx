import { useMemo, useState } from 'react';
import { Calendar, DollarSign, Receipt, Search, TrendingUp } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { addDaysISO, formatDateID, formatRupiah, todayISO } from '../lib/utils';

export function TransactionsPage() {
  const { transactions } = useGymData();

  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'Pendaftaran Baru' | 'Perpanjangan' | 'Pembayaran'>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');

  const today = todayISO();
  const weekStart = addDaysISO(today, -6);
  const monthPrefix = today.slice(0, 7);

  const revenueSummary = useMemo(() => {
    let harian = 0;
    let mingguan = 0;
    let bulanan = 0;
    let total = 0;

    for (const tx of transactions) {
      const val = Number(tx.totalPaid) || 0;
      total += val;
      if (tx.transactionDate === today) harian += val;
      if (tx.transactionDate >= weekStart && tx.transactionDate <= today) mingguan += val;
      if ((tx.transactionDate || '').startsWith(monthPrefix)) bulanan += val;
    }

    return { harian, mingguan, bulanan, total };
  }, [transactions, today, weekStart, monthPrefix]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (methodFilter !== 'all' && tx.paymentMethod !== methodFilter) return false;
      if (period === 'today' && tx.transactionDate !== today) return false;
      if (period === 'week' && (tx.transactionDate < weekStart || tx.transactionDate > today)) return false;
      if (period === 'month' && !(tx.transactionDate || '').startsWith(monthPrefix)) return false;
      if (q) {
        return (
          tx.memberName.toLowerCase().includes(q) ||
          tx.memberCode.toLowerCase().includes(q) ||
          tx.packageName.toLowerCase().includes(q) ||
          tx.processedByName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, search, period, typeFilter, methodFilter, today, weekStart, monthPrefix]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#111111]">Riwayat Transaksi & Pemasukan</h1>
        <p className="text-sm text-zinc-600 mt-0.5">
          Rekapitulasi seluruh pembayaran pendaftaran baru, perpanjangan, diskon, dan laporan pemasukan.
        </p>
      </div>

      {/* Revenue Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pemasukan Hari Ini', value: revenueSummary.harian, icon: DollarSign, dark: true },
          { label: 'Pemasukan 7 Hari Terakhir', value: revenueSummary.mingguan, icon: TrendingUp, dark: false },
          { label: 'Pemasukan Bulan Ini', value: revenueSummary.bulanan, icon: Calendar, dark: false },
          { label: 'Total Seluruh Pemasukan', value: revenueSummary.total, icon: Receipt, dark: false },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`rounded-2xl p-4 border ${
                card.dark
                  ? 'bg-[#111111] text-white border-[#D4AF37]/40'
                  : 'bg-white text-[#111111] border-zinc-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className={`text-xs font-medium ${card.dark ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.dark ? 'text-[#D4AF37]' : 'text-[#9B7A16]'}`} />
              </div>
              <p
                className={`font-display font-bold text-xl tabular-nums ${
                  card.dark ? 'text-[#D4AF37]' : 'text-[#111111]'
                }`}
              >
                {formatRupiah(card.value)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama member, kode, paket, atau admin..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-zinc-100">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'today', label: 'Harian' },
              { id: 'week', label: 'Mingguan' },
              { id: 'month', label: 'Bulanan' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id as typeof period)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  period === p.id ? 'bg-[#111111] text-[#D4AF37]' : 'text-zinc-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
          >
            <option value="all">Semua Jenis</option>
            <option value="Pendaftaran Baru">Pendaftaran Baru</option>
            <option value="Perpanjangan">Perpanjangan</option>
            <option value="Pembayaran">Pembayaran</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-zinc-300 text-xs bg-white"
          >
            <option value="all">Semua Metode</option>
            <option value="Tunai">Tunai</option>
            <option value="Transfer Bank">Transfer Bank</option>
            <option value="QRIS">QRIS</option>
            <option value="Kartu Debit/Kredit">Kartu Debit/Kredit</option>
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-white">
              <tr>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold">ID Member</th>
                <th className="py-3 px-4 font-semibold">Nama Member</th>
                <th className="py-3 px-4 font-semibold">Jenis Transaksi</th>
                <th className="py-3 px-4 font-semibold">Paket</th>
                <th className="py-3 px-4 font-semibold text-right">Harga</th>
                <th className="py-3 px-4 font-semibold text-right">Diskon</th>
                <th className="py-3 px-4 font-semibold text-right">Total Bayar</th>
                <th className="py-3 px-4 font-semibold">Metode & Status</th>
                <th className="py-3 px-4 font-semibold">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-zinc-500">
                    Tidak ada transaksi yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-zinc-50">
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      {formatDateID(tx.transactionDate)}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">{tx.memberCode}</td>
                    <td className="py-3 px-4 font-semibold text-[#111111]">{tx.memberName}</td>
                    <td className="py-3 px-4">{tx.type}</td>
                    <td className="py-3 px-4">{tx.packageName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatRupiah(tx.amount)}</td>
                    <td className="py-3 px-4 text-right font-mono text-zinc-500 tabular-nums">
                      {formatRupiah(tx.discount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#111111] tabular-nums">
                      {formatRupiah(tx.totalPaid)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {tx.paymentMethod} · <span className="font-semibold">{tx.paymentStatus}</span>
                    </td>
                    <td className="py-3 px-4 text-zinc-600">{tx.processedByName}</td>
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
