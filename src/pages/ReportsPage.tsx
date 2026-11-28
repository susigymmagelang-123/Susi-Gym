import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer, Table } from 'lucide-react';
import { useGymData } from '../context/GymDataContext';
import { formatDateID, formatRupiah, getRealtimeMemberStatus, todayISO } from '../lib/utils';
import { exportReportToPdf, exportRowsToCsv, exportRowsToExcel } from '../lib/exportUtils';
import { useToast } from '../components/Toast';

type ReportKind =
  | 'all_members'
  | 'active_members'
  | 'expired_members'
  | 'expiring_members'
  | 'registrations_period'
  | 'transactions'
  | 'revenue_summary';

export function ReportsPage() {
  const { members, transactions, settings } = useGymData();
  const { showToast } = useToast();

  const [reportKind, setReportKind] = useState<ReportKind>('all_members');
  const [dateFrom, setDateFrom] = useState(todayISO().slice(0, 8) + '01');
  const [dateTo, setDateTo] = useState(todayISO());
  const [revenueGrouping, setRevenueGrouping] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const reportData = useMemo(() => {
    const threshold = settings.expiringThresholdDays;

    if (
      reportKind === 'all_members' ||
      reportKind === 'active_members' ||
      reportKind === 'expired_members' ||
      reportKind === 'expiring_members' ||
      reportKind === 'registrations_period'
    ) {
      const filtered = members.filter((m) => {
        const rt = getRealtimeMemberStatus(m, threshold);
        if (reportKind === 'active_members') return rt.status === 'AKTIF' || rt.status === 'AKAN_HABIS';
        if (reportKind === 'expired_members') return rt.status === 'KEDALUWARSA';
        if (reportKind === 'expiring_members') return rt.status === 'AKAN_HABIS';
        if (reportKind === 'registrations_period') {
          return (!dateFrom || m.registrationDate >= dateFrom) && (!dateTo || m.registrationDate <= dateTo);
        }
        return true;
      });

      const titleMap: Record<string, string> = {
        all_members: 'Laporan Seluruh Member SUNS GYM',
        active_members: 'Laporan Member Aktif',
        expired_members: 'Laporan Member Kedaluwarsa',
        expiring_members: `Laporan Member Akan Habis (<= ${threshold} Hari)`,
        registrations_period: `Laporan Pendaftaran Periode ${formatDateID(dateFrom)} – ${formatDateID(dateTo)}`,
      };

      const headers = ['No', 'ID Member', 'Nama Lengkap', 'No. HP', 'Paket', 'Tgl Daftar', 'Tgl Berakhir', 'Status'];
      const rows = filtered.map((m, idx) => {
        const rt = getRealtimeMemberStatus(m, threshold);
        return [
          idx + 1,
          m.memberCode,
          m.fullName,
          m.phone,
          m.packageName,
          formatDateID(m.registrationDate),
          formatDateID(m.endDate),
          rt.label,
        ];
      });

      return {
        title: titleMap[reportKind],
        subtitle: `Total ${rows.length} data member · Dicetak oleh sistem ${settings.gymName}`,
        headers,
        rows,
      };
    }

    if (reportKind === 'transactions') {
      const filtered = transactions.filter(
        (t) => (!dateFrom || t.transactionDate >= dateFrom) && (!dateTo || t.transactionDate <= dateTo)
      );
      const total = filtered.reduce((acc, t) => acc + (Number(t.totalPaid) || 0), 0);
      const headers = ['No', 'Tanggal', 'ID Member', 'Nama Member', 'Jenis', 'Paket', 'Diskon', 'Total Bayar', 'Metode', 'Admin'];
      const rows = filtered.map((t, idx) => [
        idx + 1,
        formatDateID(t.transactionDate),
        t.memberCode,
        t.memberName,
        t.type,
        t.packageName,
        formatRupiah(t.discount),
        formatRupiah(t.totalPaid),
        t.paymentMethod,
        t.processedByName,
      ]);

      return {
        title: `Laporan Transaksi (${formatDateID(dateFrom)} – ${formatDateID(dateTo)})`,
        subtitle: `Total ${rows.length} transaksi · Akumulasi Pemasukan: ${formatRupiah(total)}`,
        headers,
        rows,
      };
    }

    // Revenue Summary
    const filtered = transactions.filter(
      (t) => (!dateFrom || t.transactionDate >= dateFrom) && (!dateTo || t.transactionDate <= dateTo)
    );
    const buckets = new Map<string, { count: number; gross: number; discount: number; net: number }>();

    for (const tx of filtered) {
      let key = tx.transactionDate;
      if (revenueGrouping === 'monthly') {
        key = tx.transactionDate.slice(0, 7);
      } else if (revenueGrouping === 'weekly') {
        const d = new Date(tx.transactionDate + 'T00:00:00');
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        key = `Minggu ${monday.toISOString().slice(0, 10)}`;
      }
      const prev = buckets.get(key) || { count: 0, gross: 0, discount: 0, net: 0 };
      prev.count += 1;
      prev.gross += Number(tx.amount) || 0;
      prev.discount += Number(tx.discount) || 0;
      prev.net += Number(tx.totalPaid) || 0;
      buckets.set(key, prev);
    }

    const sortedKeys = Array.from(buckets.keys()).sort();
    const totalNet = filtered.reduce((acc, t) => acc + (Number(t.totalPaid) || 0), 0);
    const headers = ['Periode', 'Jumlah Transaksi', 'Subtotal Paket', 'Total Diskon', 'Total Pemasukan Bersih'];
    const rows = sortedKeys.map((k) => {
      const b = buckets.get(k)!;
      return [k, b.count, formatRupiah(b.gross), formatRupiah(b.discount), formatRupiah(b.net)];
    });

    return {
      title: `Laporan Pemasukan (${revenueGrouping === 'daily' ? 'Harian' : revenueGrouping === 'weekly' ? 'Mingguan' : 'Bulanan'})`,
      subtitle: `Rentang ${formatDateID(dateFrom)} – ${formatDateID(dateTo)} · Total Pemasukan: ${formatRupiah(totalNet)}`,
      headers,
      rows,
    };
  }, [reportKind, members, transactions, dateFrom, dateTo, revenueGrouping, settings]);

  const fileSlug = `SUNS-GYM-${reportKind}-${todayISO()}`;

  const handleExportPdf = () => {
    exportReportToPdf(reportData.title, reportData.subtitle, reportData.headers, reportData.rows, fileSlug, {
      name: settings.gymName,
      address: settings.address,
      whatsapp: settings.whatsapp,
    });
    showToast('Ekspor PDF Berhasil', `${fileSlug}.pdf telah diunduh.`);
  };

  const handleExportExcel = () => {
    exportRowsToExcel('Laporan SUNS GYM', reportData.headers, reportData.rows, fileSlug);
    showToast('Ekspor Excel Berhasil', `${fileSlug}.xlsx telah diunduh.`);
  };

  const handleExportCsv = () => {
    exportRowsToCsv(reportData.headers, reportData.rows, fileSlug);
    showToast('Ekspor CSV Berhasil', `${fileSlug}.csv telah diunduh.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#111111]">Laporan & Cetak Data</h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            Ekspor laporan keanggotaan dan keuangan dalam format PDF, Excel, CSV, atau cetak langsung ke printer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          >
            <Table className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak Printer
          </button>
        </div>
      </div>

      {/* Report Selector */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-4 no-print">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all_members', label: 'Seluruh Member' },
            { id: 'active_members', label: 'Member Aktif' },
            { id: 'expiring_members', label: 'Akan Habis' },
            { id: 'expired_members', label: 'Kedaluwarsa' },
            { id: 'registrations_period', label: 'Pendaftaran Periode' },
            { id: 'transactions', label: 'Laporan Transaksi' },
            { id: 'revenue_summary', label: 'Laporan Pemasukan' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setReportKind(item.id as ReportKind)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                reportKind === item.id
                  ? 'bg-[#111111] text-[#D4AF37]'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {(reportKind === 'registrations_period' ||
          reportKind === 'transactions' ||
          reportKind === 'revenue_summary') && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-600">Dari:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-zinc-300"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-600">Sampai:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-zinc-300"
              />
            </div>

            {reportKind === 'revenue_summary' && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 ml-auto">
                {[
                  { id: 'daily', label: 'Harian' },
                  { id: 'weekly', label: 'Mingguan' },
                  { id: 'monthly', label: 'Bulanan' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setRevenueGrouping(g.id as typeof revenueGrouping)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      revenueGrouping === g.id ? 'bg-white text-[#111111] shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Printable Preview Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50">
          <h2 className="font-display font-bold text-lg text-[#111111]">{reportData.title}</h2>
          <p className="text-xs text-zinc-600 mt-0.5">{reportData.subtitle}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-white">
              <tr>
                {reportData.headers.map((h) => (
                  <th key={h} className="py-3 px-4 font-semibold whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="py-12 text-center text-zinc-500">
                    Tidak ada data pada laporan ini.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-zinc-50">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-4 tabular-nums whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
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
