import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import {
  CreditCard,
  Download,
  FileText,
  FlipHorizontal2,
  Printer,
  RefreshCw,
} from 'lucide-react';
import type { GymSettings, Member } from '../types';
import { DEFAULT_LOGO_PATH, formatDateID } from '../lib/utils';
import { downloadElementAsPng, downloadMemberCardPdf } from '../lib/exportUtils';
import { useToast } from './Toast';

interface MemberCardGraphicProps {
  member: Member;
  settings: GymSettings;
  onReprintLogged?: (member: Member) => void;
  compactActions?: boolean;
}

export function MemberCardGraphic({
  member,
  settings,
  onReprintLogged,
  compactActions = false,
}: MemberCardGraphicProps) {
  const { showToast } = useToast();
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [exporting, setExporting] = useState<'pdf' | 'png' | null>(null);

  const frontRef = useRef<HTMLDivElement | null>(null);
  const backRef = useRef<HTMLDivElement | null>(null);
  const barcodeSvgRef = useRef<SVGSVGElement | null>(null);

  const logoSrc = settings.logoUrl || DEFAULT_LOGO_PATH;
  const showQr = settings.showQrOnCard ?? true;
  const showBarcode = settings.showBarcodeOnCard ?? true;

  useEffect(() => {
    if (barcodeSvgRef.current && showBarcode) {
      try {
        JsBarcode(barcodeSvgRef.current, member.barcodeToken, {
          format: 'CODE128',
          lineColor: '#111111',
          background: '#FFFFFF',
          width: 1.7,
          height: 36,
          displayValue: true,
          fontSize: 10,
          font: 'JetBrains Mono, monospace',
          margin: 4,
        });
      } catch (err) {
        console.error('Barcode render error:', err);
      }
    }
  }, [member.barcodeToken, showBarcode]);

  useEffect(() => {
    if (!showQr) return;
    QRCode.toDataURL(member.barcodeToken, {
      width: 140,
      margin: 1,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [member.barcodeToken, showQr]);

  const handleDownloadPng = async () => {
    const target = side === 'front' ? frontRef.current : backRef.current;
    if (!target) return;
    setExporting('png');
    try {
      await downloadElementAsPng(target, `${member.memberCode}-${side}`);
      showToast('Kartu PNG berhasil diunduh', `${member.memberCode} sisi ${side === 'front' ? 'depan' : 'belakang'}.`);
    } catch (err) {
      showToast('Gagal mengunduh PNG', err instanceof Error ? err.message : 'Coba ulangi kembali.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!frontRef.current || !backRef.current) return;
    setExporting('pdf');
    try {
      await downloadMemberCardPdf(frontRef.current, backRef.current, `Kartu-Member-${member.memberCode}`);
      showToast('Kartu PDF (ID-1) berhasil diunduh', 'Berisi sisi depan dan belakang siap cetak ukuran 85,60 x 53,98 mm.');
    } catch (err) {
      showToast('Gagal membuat PDF kartu', err instanceof Error ? err.message : 'Coba ulangi kembali.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handlePrint = (isReprint = false) => {
    if (isReprint && onReprintLogged) {
      onReprintLogged(member);
    }
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Interactive Preview Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center p-1 rounded-lg bg-zinc-100 border border-zinc-200">
          <button
            type="button"
            onClick={() => setSide('front')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              side === 'front' ? 'bg-[#111111] text-[#D4AF37]' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Tampak Depan
          </button>
          <button
            type="button"
            onClick={() => setSide('back')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              side === 'back' ? 'bg-[#111111] text-[#D4AF37]' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Tampak Belakang
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-[#111111] cursor-pointer"
        >
          <FlipHorizontal2 className="w-4 h-4" />
          Balik Kartu
        </button>
      </div>

      {/* Rendered Cards Grid (Both kept in DOM for instant PDF/Print export) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* FRONT CARD (ID-1 Aspect Ratio 85.60 : 53.98) */}
        <div className={`${side === 'front' ? 'block' : 'hidden lg:block'} print-card-sheet`}>
          <p className="text-[11px] font-medium text-zinc-500 mb-1.5 no-print">
            Sisi Depan · Standar ID-1 (85,60 × 53,98 mm)
          </p>
          <div
            ref={frontRef}
            className="relative w-full max-w-[400px] aspect-[85.6/53.98] rounded-2xl overflow-hidden bg-[#111111] text-white shadow-xl border border-[#D4AF37]/45 select-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 85% 15%, rgba(212,175,55,0.22), transparent 50%), linear-gradient(135deg, #111111 0%, #1c1a15 65%, #111111 100%)',
            }}
          >
            {/* Top gold accent stripe */}
            <div className="h-1.5 w-full bg-gradient-to-r from-[#9F7D1C] via-[#E7C65E] to-[#9F7D1C]" />

            <div className="p-4 sm:p-5 h-[calc(100%-6px)] flex flex-col justify-between">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={logoSrc}
                    alt={settings.gymName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover border border-[#D4AF37]/60 shrink-0 bg-black"
                  />
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm tracking-wider text-[#D4AF37] leading-none truncate">
                      {settings.gymName || 'SUNS GYM'}
                    </p>
                    <p className="text-[9px] tracking-[0.22em] text-zinc-300 mt-1 font-semibold">
                      MEMBERSHIP CARD
                    </p>
                  </div>
                </div>

                <span className="px-2 py-0.5 rounded border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#E7C65E] text-[10px] font-semibold tracking-wide shrink-0">
                  {member.packageName}
                </span>
              </div>

              {/* Card Body: Member Identity & QR Code after Name */}
              <div className="flex items-center justify-between gap-3.5 my-1">
                <div className="min-w-0 flex-1 space-y-1">
                  <div>
                    <p className="text-[9px] text-zinc-400 tracking-wider uppercase">Nama Anggota</p>
                    <p className="font-display font-bold text-base text-white leading-tight truncate">
                      {member.fullName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] text-zinc-400 tracking-wider uppercase">ID Member</p>
                    <p className="font-mono text-xs font-bold text-[#D4AF37] tracking-wider tabular-nums">
                      {member.memberCode}
                    </p>
                  </div>
                </div>

                {showQr && qrDataUrl && (
                  <div className="bg-white p-1.5 rounded-xl border border-[#D4AF37]/60 shrink-0 shadow-sm">
                    <img
                      src={qrDataUrl}
                      alt="QR Member"
                      className="w-16 h-16 rounded"
                    />
                  </div>
                )}
              </div>

              {/* Card Footer: Validity Dates */}
              <div className="flex items-end justify-between pt-2 border-t border-white/10 text-[10px]">
                <div>
                  <span className="text-zinc-400 block text-[8.5px]">Mulai Aktif</span>
                  <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                    {formatDateID(member.startDate)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-zinc-400 block text-[8.5px]">Berlaku Hingga</span>
                  <span className="font-mono font-bold text-[#D4AF37] tabular-nums">
                    {formatDateID(member.endDate)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BACK CARD (ID-1 Aspect Ratio 85.60 : 53.98) */}
        <div className={`${side === 'back' ? 'block' : 'hidden lg:block'} print-card-sheet`}>
          <p className="text-[11px] font-medium text-zinc-500 mb-1.5 no-print">
            Sisi Belakang · Barcode Code 128 & QR Check-in
          </p>
          <div
            ref={backRef}
            className="relative w-full max-w-[400px] aspect-[85.6/53.98] rounded-2xl overflow-hidden bg-[#111111] text-white shadow-xl border border-[#D4AF37]/45 select-none"
            style={{
              backgroundImage:
                'linear-gradient(145deg, #161618 0%, #111111 70%, #1c1910 100%)',
            }}
          >
            {/* Magnetic-style gold header strip */}
            <div className="h-6 w-full bg-[#1C1C20] border-b border-[#D4AF37]/30 px-4 flex items-center justify-between">
              <span className="text-[9px] font-semibold tracking-[0.2em] text-[#D4AF37]">
                {settings.gymName || 'SUNS GYM'} ACCESS PASS
              </span>
              <span className="font-mono text-[9px] text-zinc-400 tabular-nums">{member.memberCode}</span>
            </div>

            <div className="p-3.5 sm:p-4 h-[calc(100%-24px)] flex flex-col justify-between">
              {/* Centered Barcode Box */}
              <div className="my-auto w-full bg-white rounded-xl px-3 py-2.5 flex items-center justify-center shadow-inner">
                {showBarcode ? (
                  <div className="w-full flex items-center justify-center overflow-hidden">
                    <svg ref={barcodeSvgRef} className="max-w-full h-auto" />
                  </div>
                ) : (
                  <div className="w-full text-center text-[#111111] font-mono text-xs font-bold">
                    {member.barcodeToken}
                  </div>
                )}
              </div>

              {/* Terms & Contact */}
              <div className="space-y-1 text-[9px] text-zinc-300 leading-snug pt-1">
                <p className="text-zinc-300 line-clamp-2">
                  {settings.cardFooterNote ||
                    'Kartu ini adalah milik resmi member SUNS GYM. Harap dibawa setiap kali latihan.'}
                </p>
                <div className="flex items-center justify-between text-[8.5px] text-[#D4AF37] pt-0.5 border-t border-white/10">
                  <span className="truncate max-w-[65%]">{settings.address}</span>
                  <span className="font-mono shrink-0">WA: {settings.whatsapp}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className={`flex flex-wrap items-center gap-2.5 pt-2 no-print ${compactActions ? '' : 'border-t border-zinc-200 pt-4'}`}>
        <button
          type="button"
          onClick={() => handlePrint(false)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-semibold hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          Cetak Kartu
        </button>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={exporting === 'pdf'}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <FileText className="w-4 h-4" />
          {exporting === 'pdf' ? 'Menyiapkan PDF...' : 'Download Kartu PDF'}
        </button>

        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={exporting === 'png'}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-zinc-300 text-[#111111] text-xs font-semibold hover:bg-zinc-50 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          {exporting === 'png' ? 'Mengunduh...' : 'Download Kartu PNG'}
        </button>

        {onReprintLogged && (
          <button
            type="button"
            onClick={() => handlePrint(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-zinc-300 text-zinc-700 text-xs font-semibold hover:bg-zinc-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Cetak Ulang Kartu
          </button>
        )}

        <span className="ml-auto hidden sm:inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
          <CreditCard className="w-3.5 h-3.5" />
          ID-1 · 85,60 × 53,98 mm
        </span>
      </div>
    </div>
  );
}
