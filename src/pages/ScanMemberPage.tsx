import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  Keyboard,
  RefreshCw,
  RotateCcw,
  Upload,
  User,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { Member, ScanResultStatus } from '../types';
import { useGymData } from '../context/GymDataContext';
import { formatDateID, formatTimestampID, getRealtimeMemberStatus } from '../lib/utils';
import { playScanSound } from '../lib/sound';
import { useToast } from '../components/Toast';

interface ScanMemberPageProps {
  onRenewMember: (member: Member) => void;
  onViewMember: (member: Member) => void;
}

interface ScanOutcome {
  scannedCode: string;
  member: Member | null;
  status: ScanResultStatus;
  daysRemaining: number;
  scannedAtText: string;
}

export function ScanMemberPage({ onRenewMember, onViewMember }: ScanMemberPageProps) {
  const { members, scanLogs, settings, recordScanLog } = useGymData();
  const { showToast } = useToast();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [scanningPaused, setScanningPaused] = useState(false);

  const processBarcodeValue = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      const now = Date.now();
      if (lastScannedRef.current.code === code && now - lastScannedRef.current.time < 2500) {
        return;
      }
      lastScannedRef.current = { code, time: now };

      const normalized = code.toLowerCase();
      const matched =
        members.find(
          (m) =>
            m.barcodeToken.toLowerCase() === normalized ||
            m.memberCode.toLowerCase() === normalized
        ) || null;

      let resultStatus: ScanResultStatus = 'TIDAK_DITEMUKAN';
      let daysRemaining = 0;

      if (matched) {
        const rt = getRealtimeMemberStatus(matched, settings.expiringThresholdDays);
        daysRemaining = rt.daysRemaining;
        if (rt.status === 'AKTIF') resultStatus = 'AKTIF';
        else if (rt.status === 'AKAN_HABIS') resultStatus = 'AKAN_HABIS';
        else resultStatus = 'KEDALUWARSA';
      }

      playScanSound(resultStatus, settings.enableScanSound);

      setOutcome({
        scannedCode: code,
        member: matched,
        status: resultStatus,
        daysRemaining,
        scannedAtText: new Date().toLocaleString('id-ID'),
      });
      setScanningPaused(true);

      await recordScanLog({
        scannedCode: code,
        member: matched,
        daysRemaining,
        resultStatus,
      });
    },
    [members, settings.enableScanSound, settings.expiringThresholdDays, recordScanLog]
  );

  const stopScanner = useCallback(() => {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {
        // Ignore cleanup errors
      }
      controlsRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!cameraActive || scanningPaused) {
      stopScanner();
      return;
    }

    let cancelled = false;
    setCameraError(null);
    const reader = new BrowserMultiFormatReader();

    async function start() {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Perangkat atau browser tidak mengizinkan akses kamera.');
        }
        const videoEl = videoRef.current;
        if (!videoEl) return;

        const controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          },
          videoEl,
          (result) => {
            if (cancelled || !result) return;
            const text = result.getText();
            if (text) {
              processBarcodeValue(text);
            }
          }
        );

        if (cancelled) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : 'Kamera gagal dibuka. Periksa izin kamera pada browser Anda.'
          );
        }
      }
    }

    start();
    return () => {
      cancelled = true;
      stopScanner();
    };
  }, [cameraActive, scanningPaused, facingMode, processBarcodeValue, stopScanner]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    processBarcodeValue(manualCode.trim());
    setManualCode('');
  };

  const handleUploadBarcodeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const reader = new BrowserMultiFormatReader();
      const res = await reader.decodeFromImageUrl(url);
      if (res?.getText()) {
        await processBarcodeValue(res.getText());
      } else {
        showToast('Barcode Tidak Terbaca', 'Pastikan gambar kartu member jelas dan tidak terpotong.', 'warning');
      }
    } catch {
      showToast('Gagal Membaca Gambar', 'Tidak ditemukan barcode Code 128 atau QR pada gambar tersebut.', 'error');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleRescan = () => {
    lastScannedRef.current = { code: '', time: 0 };
    setOutcome(null);
    setScanningPaused(false);
    setCameraActive(true);
  };

  const statusBanner = outcome
    ? outcome.status === 'AKTIF'
      ? {
          bg: 'bg-emerald-600 text-white border-emerald-700',
          icon: CheckCircle2,
          title: 'MEMBER AKTIF',
          desc: `Akses diizinkan. Sisa masa aktif ${outcome.daysRemaining} hari.`,
        }
      : outcome.status === 'AKAN_HABIS'
      ? {
          bg: 'bg-amber-500 text-[#111111] border-amber-600',
          icon: AlertTriangle,
          title: 'MEMBER AKAN SEGERA HABIS',
          desc: `Perhatian: Masa aktif tersisa ${outcome.daysRemaining} hari lagi.`,
        }
      : outcome.status === 'KEDALUWARSA'
      ? {
          bg: 'bg-red-600 text-white border-red-700',
          icon: XCircle,
          title: 'MEMBER SUDAH KEDALUWARSA',
          desc: outcome.member?.membershipStatus === 'inactive'
            ? 'Keanggotaan berstatus tidak aktif.'
            : `Masa aktif telah berakhir ${Math.abs(outcome.daysRemaining)} hari yang lalu.`,
        }
      : {
          bg: 'bg-zinc-600 text-white border-zinc-700',
          icon: HelpCircle,
          title: 'MEMBER TIDAK DITEMUKAN',
          desc: `Kode "${outcome.scannedCode}" tidak terdaftar di database ${settings.gymName}.`,
        }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#111111]">Scan Barcode Member</h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            Arahkan kamera ke barcode atau QR Code kartu member untuk cek masa aktif secara real-time.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-600">
          <Volume2 className={`w-4 h-4 ${settings.enableScanSound ? 'text-[#B59024]' : 'text-zinc-400'}`} />
          <span>Suara Scan: {settings.enableScanSound ? 'Aktif' : 'Nonaktif'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Camera Scanner Box */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
          <div className="relative rounded-xl overflow-hidden bg-[#111111] aspect-[4/3] flex items-center justify-center border border-zinc-800">
            {cameraError ? (
              <div className="p-6 text-center text-white space-y-2 max-w-sm">
                <Camera className="w-9 h-9 text-amber-400 mx-auto" />
                <p className="text-sm font-semibold">Kamera Tidak Aktif</p>
                <p className="text-xs text-zinc-400">{cameraError}</p>
              </div>
            ) : scanningPaused ? (
              <div className="p-6 text-center text-white space-y-3">
                <CheckCircle2 className="w-10 h-10 text-[#D4AF37] mx-auto" />
                <p className="text-sm font-semibold">Pemindaian Selesai</p>
                <button
                  type="button"
                  onClick={handleRescan}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Scan Ulang Sekarang
                </button>
              </div>
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
                  <div className="w-full max-w-xs h-36 border-2 border-[#D4AF37] rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex items-end justify-center pb-2">
                    <span className="bg-black/75 text-[#D4AF37] text-[11px] font-medium px-2.5 py-0.5 rounded">
                      Arahkan ke Barcode / QR Kartu
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Kamera ({facingMode === 'environment' ? 'Belakang' : 'Depan'})
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Scan dari Gambar
              <input type="file" accept="image/*" onChange={handleUploadBarcodeImage} className="hidden" />
            </label>
          </div>

          {/* Manual Input / USB Barcode Gun Support */}
          <form onSubmit={handleManualSubmit} className="pt-3 border-t border-zinc-200 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
              <Keyboard className="w-3.5 h-3.5 text-[#B59024]" />
              Input Manual / Scanner Barcode USB
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Ketik ID Member (SG-2026-0001) atau Token Barcode"
                className="flex-1 px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
              >
                Cek Status
              </button>
            </div>
          </form>
        </div>

        {/* Real-time Scan Result Panel */}
        <div className="lg:col-span-6 space-y-4">
          {!outcome ? (
            <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#111111] text-[#D4AF37] flex items-center justify-center">
                <Camera className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-lg text-[#111111]">Menunggu Pemindaian Kartu</h2>
              <p className="text-sm text-zinc-500 max-w-md mx-auto">
                Arahkan kamera ke barcode atau QR Code pada kartu member SUNS GYM, atau masukkan ID Member secara manual.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden shadow-md">
              {statusBanner && (
                <div className={`px-5 py-4 border-b flex items-center gap-3.5 ${statusBanner.bg}`}>
                  <statusBanner.icon className="w-8 h-8 shrink-0" />
                  <div>
                    <p className="font-display font-extrabold text-lg tracking-wide leading-tight">
                      {statusBanner.title}
                    </p>
                    <p className="text-xs opacity-95 mt-0.5">{statusBanner.desc}</p>
                  </div>
                </div>
              )}

              {outcome.member ? (
                <div className="p-5 space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-24 rounded-xl overflow-hidden border border-zinc-300 bg-zinc-100 flex items-center justify-center shrink-0">
                      {outcome.member.photoUrl ? (
                        <img
                          src={outcome.member.photoUrl}
                          alt={outcome.member.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-8 h-8 text-zinc-400" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-display font-bold text-xl text-[#111111] truncate">
                        {outcome.member.fullName}
                      </h3>
                      <p className="font-mono text-sm font-bold text-[#9B7A16] tabular-nums">
                        {outcome.member.memberCode}
                      </p>
                      <p className="text-xs text-zinc-600">Paket: {outcome.member.packageName}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs">
                    <div>
                      <span className="text-zinc-500 block">Mulai Aktif</span>
                      <span className="font-mono font-semibold text-[#111111] tabular-nums">
                        {formatDateID(outcome.member.startDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">Berakhir</span>
                      <span className="font-mono font-semibold text-[#111111] tabular-nums">
                        {formatDateID(outcome.member.endDate)}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block">Sisa Hari</span>
                      <span className="font-mono font-bold text-[#111111] tabular-nums">
                        {outcome.daysRemaining >= 0
                          ? `${outcome.daysRemaining} hari`
                          : `Lewat ${Math.abs(outcome.daysRemaining)} hr`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onViewMember(outcome.member!)}
                        className="px-3.5 py-2 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                      >
                        Detail Lengkap
                      </button>
                      <button
                        type="button"
                        onClick={() => onRenewMember(outcome.member!)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Perpanjang Membership
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleRescan}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Scan Ulang
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 flex items-center justify-between gap-4">
                  <p className="text-xs text-zinc-600">
                    Waktu pemindaian: <span className="font-mono">{outcome.scannedAtText}</span>
                  </p>
                  <button
                    type="button"
                    onClick={handleRescan}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Scan Ulang
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Recent 5 Scans */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              5 Pemindaian Terakhir
            </h3>
            {scanLogs.slice(0, 5).length === 0 ? (
              <p className="text-xs text-zinc-400">Belum ada catatan scan.</p>
            ) : (
              <div className="divide-y divide-zinc-100 text-xs">
                {scanLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111111] truncate">
                        {log.memberName || log.scannedCode}
                      </p>
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        {formatTimestampID(log.scannedAt)} · Oleh {log.scannedByName}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[11px] shrink-0">
                      {log.resultStatus.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
