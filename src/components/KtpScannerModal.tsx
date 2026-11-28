import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Crop,
  FileText,
  Loader2,
  RefreshCw,
  RotateCw,
  ScanLine,
  Upload,
  X,
} from 'lucide-react';
import type { KtpOcrResult } from '../types';
import { extractKtpAutomatically } from '../lib/ktpParser';
import { compressImageToDataUrl, fileToDataUrl } from '../lib/utils';
import { useAndroidBackModal } from '../context/BackNavigationContext';

interface KtpScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyOcr: (result: KtpOcrResult, croppedKtpDataUrl: string, portraitDataUrl?: string) => void;
}

function extractPortraitFromKtp(ktpDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sx = Math.round(img.width * 0.69);
      const sy = Math.round(img.height * 0.21);
      const sw = Math.max(40, Math.round(img.width * 0.25));
      const sh = Math.max(40, Math.round(img.height * 0.53));
      const side = Math.min(sw, sh);
      const cx = sx + Math.round((sw - side) / 2);
      const cy = sy + Math.round((sh - side) / 3);
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, cx, cy, side, side, 0, 0, 360, 360);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve('');
    img.src = ktpDataUrl;
  });
}

interface CropRect {
  x: number; // percentage 0-100
  y: number;
  w: number;
  h: number;
}

const EMPTY_KTP_RESULT: KtpOcrResult = {
  nik: '',
  fullName: '',
  birthPlace: '',
  birthDate: '',
  gender: '',
  address: '',
  rtRw: '',
  kelurahan: '',
  kecamatan: '',
  city: '',
  province: '',
};

export function KtpScannerModal({ isOpen, onClose, onApplyOcr }: KtpScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const guideBoxRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const imageContainerRef = useRef<HTMLDivElement | null>(null);

  const [step, setStep] = useState<'capture' | 'crop' | 'review'>('capture');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraStarting, setCameraStarting] = useState(false);

  const [rawImageUrl, setRawImageUrl] = useState<string>('');
  const [croppedImageUrl, setCroppedImageUrl] = useState<string>('');
  const [uploadedDocName, setUploadedDocName] = useState<string>('');
  const [cropRect, setCropRect] = useState<CropRect>({ x: 5, y: 8, w: 90, h: 84 });
  const [draggingHandle, setDraggingHandle] = useState<'move' | 'se' | null>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number; startRect: CropRect } | null>(null);

  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrStatusText, setOcrStatusText] = useState<string>('');
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<KtpOcrResult>(EMPTY_KTP_RESULT);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  useAndroidBackModal(isOpen, 'modal_scan_ktp', handleCloseModal);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);
    setCameraStarting(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser tidak mendukung akses kamera langsung. Gunakan tombol Unggah Foto / PDF KTP.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Izin kamera ditolak atau kamera tidak tersedia.';
      setCameraError(msg);
    } finally {
      setCameraStarting(false);
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (isOpen) {
      setStep('capture');
      setRawImageUrl('');
      setCroppedImageUrl('');
      setUploadedDocName('');
      setOcrError(null);
      setOcrLoading(false);
      setOcrStatusText('');
      setOcrResult(EMPTY_KTP_RESULT);
    } else {
      stopCamera();
    }
  }, [isOpen, stopCamera]);

  useEffect(() => {
    if (isOpen && step === 'capture') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, step, startCamera, stopCamera]);

  if (!isOpen) return null;

  /**
   * Mengambil frame kamera sesuai area garis bantu ukuran KTP (ID-1 85.6 x 53.98 mm),
   * lalu langsung mengekstrak isi KTP ke Data Pribadi Anggota.
   */
  const handleCaptureAndExtract = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;

    let sx = 0;
    let sy = 0;
    let sw = vw;
    let sh = vh;

    if (guideBoxRef.current) {
      const vRect = video.getBoundingClientRect();
      const gRect = guideBoxRef.current.getBoundingClientRect();
      if (vRect.width > 0 && vRect.height > 0 && gRect.width > 0 && gRect.height > 0) {
        const scale = Math.max(vRect.width / vw, vRect.height / vh);
        const renderedW = vw * scale;
        const renderedH = vh * scale;
        const offsetX = (renderedW - vRect.width) / 2;
        const offsetY = (renderedH - vRect.height) / 2;

        const gx = gRect.left - vRect.left;
        const gy = gRect.top - vRect.top;
        const padX = (gRect.width * 0.04) / scale;
        const padY = (gRect.height * 0.04) / scale;

        sx = Math.max(0, Math.round((gx + offsetX) / scale - padX));
        sy = Math.max(0, Math.round((gy + offsetY) / scale - padY));
        sw = Math.min(vw - sx, Math.round(gRect.width / scale + padX * 2));
        sh = Math.min(vh - sy, Math.round(gRect.height / scale + padY * 2));
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(320, sw);
    canvas.height = Math.max(200, sh);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const capturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const compressedForOcr = await compressImageToDataUrl(capturedDataUrl, 1200, 900, 0.9);
    const compressedArchive = await compressImageToDataUrl(capturedDataUrl, 1100, 800, 0.85);

    setRawImageUrl(compressedForOcr);
    setCroppedImageUrl(compressedArchive);
    setUploadedDocName('');
    setCropRect({ x: 3, y: 4, w: 94, h: 92 });
    setOcrError(null);
    setOcrLoading(true);
    setOcrStatusText('Mengekstrak isi KTP ke Data Pribadi...');

    try {
      const res = await extractKtpAutomatically(compressedForOcr, (msg) => setOcrStatusText(msg));
      if (!res.success) {
        setOcrError(res.message);
        setStep('crop');
        return;
      }
      const portraitDataUrl = await extractPortraitFromKtp(compressedArchive);
      onApplyOcr(res.data, compressedArchive, portraitDataUrl);
      handleCloseModal();
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Gagal mengekstrak foto KTP.');
      setStep('crop');
    } finally {
      setOcrLoading(false);
      setOcrStatusText('');
    }
  };

  const handleUploadKtpFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setOcrError(null);
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      if (file.size > 6 * 1024 * 1024) {
        setOcrError('Ukuran file PDF KTP terlalu besar (maksimal 6 MB).');
        return;
      }
      try {
        setOcrLoading(true);
        setOcrStatusText('Mengekstrak dokumen PDF KTP...');
        const pdfDataUrl = await fileToDataUrl(file);
        const res = await extractKtpAutomatically(pdfDataUrl, (msg) => setOcrStatusText(msg));
        if (!res.success) {
          setOcrError(res.message);
          return;
        }
        onApplyOcr(res.data, '');
        handleCloseModal();
      } catch {
        setOcrError('Gagal membaca file PDF KTP.');
      } finally {
        setOcrLoading(false);
        setOcrStatusText('');
      }
      return;
    }

    try {
      setOcrLoading(true);
      setOcrStatusText('Mengekstrak foto KTP ke Data Pribadi...');
      const url = await fileToDataUrl(file);
      const compressed = await compressImageToDataUrl(url, 1200, 900, 0.9);
      const archive = await compressImageToDataUrl(url, 1100, 800, 0.85);
      setUploadedDocName(file.name);
      setRawImageUrl(compressed);
      setCroppedImageUrl(archive);
      setCropRect({ x: 4, y: 6, w: 92, h: 88 });

      const res = await extractKtpAutomatically(compressed, (msg) => setOcrStatusText(msg));
      if (!res.success) {
        setOcrError(res.message);
        setStep('crop');
        return;
      }
      const portraitDataUrl = await extractPortraitFromKtp(archive);
      onApplyOcr(res.data, archive, portraitDataUrl);
      handleCloseModal();
    } catch {
      setOcrError('Gagal membaca file gambar KTP.');
    } finally {
      setOcrLoading(false);
      setOcrStatusText('');
    }
  };

  const handleRotateImage = () => {
    if (!rawImageUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((90 * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      setRawImageUrl(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.src = rawImageUrl;
  };

  const generateCroppedImage = async (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        const sx = Math.round((cropRect.x / 100) * img.width);
        const sy = Math.round((cropRect.y / 100) * img.height);
        const sw = Math.max(40, Math.round((cropRect.w / 100) * img.width));
        const sh = Math.max(40, Math.round((cropRect.h / 100) * img.height));

        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = sh;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas crop tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        const rawCropped = canvas.toDataURL('image/jpeg', 0.9);
        const compressed = await compressImageToDataUrl(rawCropped, 1100, 800, 0.88);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error('Gagal memproses area crop KTP.'));
      img.src = rawImageUrl;
    });
  };

  const handleRunOcr = async (directApply = true) => {
    setOcrError(null);
    setOcrLoading(true);
    setOcrStatusText('Mengekstrak isi KTP...');
    try {
      const targetImage = await generateCroppedImage();
      setCroppedImageUrl(targetImage);

      const res = await extractKtpAutomatically(targetImage, (msg) => setOcrStatusText(msg));
      if (!res.success) {
        setOcrError(res.message);
        return;
      }
      if (directApply) {
        const portraitDataUrl = await extractPortraitFromKtp(targetImage);
        onApplyOcr(res.data, targetImage, portraitDataUrl);
        handleCloseModal();
        return;
      }
      setOcrResult(res.data);
      setStep('review');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : 'Gagal mengekstrak KTP.');
    } finally {
      setOcrLoading(false);
      setOcrStatusText('');
    }
  };

  const handlePointerDown = (e: React.PointerEvent, mode: 'move' | 'se') => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingHandle(mode);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startRect: { ...cropRect },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingHandle || !dragStartRef.current || !imageContainerRef.current) return;
    const bounds = imageContainerRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragStartRef.current.clientX) / bounds.width) * 100;
    const dyPct = ((e.clientY - dragStartRef.current.clientY) / bounds.height) * 100;
    const s = dragStartRef.current.startRect;

    if (draggingHandle === 'move') {
      const nextX = Math.min(Math.max(0, s.x + dxPct), 100 - s.w);
      const nextY = Math.min(Math.max(0, s.y + dyPct), 100 - s.h);
      setCropRect({ ...s, x: nextX, y: nextY });
    } else {
      const nextW = Math.min(Math.max(20, s.w + dxPct), 100 - s.x);
      const nextH = Math.min(Math.max(20, s.h + dyPct), 100 - s.y);
      setCropRect({ ...s, w: nextW, h: nextH });
    }
  };

  const handlePointerUp = () => {
    setDraggingHandle(null);
    dragStartRef.current = null;
  };

  const nikValid = /^[0-9]{16}$/.test(ocrResult.nik.trim());

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-3xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="bg-[#111111] text-white px-5 py-3.5 flex items-center justify-between border-b border-[#D4AF37]/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
              <ScanLine className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-base text-white">Scan KTP</h2>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* LIVE CAMERA WITH KTP ID-1 SIZE GUIDE */}
          {step === 'capture' && (
            <div className="space-y-4">
              <div className="relative rounded-xl overflow-hidden bg-[#111111] aspect-[4/3] sm:aspect-[16/10] flex items-center justify-center border border-zinc-800">
                {cameraError ? (
                  <div className="p-6 text-center max-w-md space-y-3">
                    <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
                    <p className="text-sm font-medium text-white">{cameraError}</p>
                    <p className="text-xs text-zinc-400">
                      Anda tetap dapat mengunggah foto atau dokumen PDF KTP langsung.
                    </p>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />

                    {/* Garis Bantu Ukuran e-KTP (Standar ID-1: 85.60 x 53.98 mm) */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 sm:p-8">
                      <div
                        ref={guideBoxRef}
                        className="relative w-full max-w-[440px] aspect-[85.6/53.98] rounded-xl border-2 border-dashed border-[#D4AF37]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.58)] flex flex-col justify-between p-3"
                      >
                        {/* 4 Corner Alignment Brackets */}
                        <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-4 border-l-4 border-[#D4AF37] rounded-tl-lg" />
                        <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-4 border-r-4 border-[#D4AF37] rounded-tr-lg" />
                        <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-4 border-l-4 border-[#D4AF37] rounded-bl-lg" />
                        <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-4 border-r-4 border-[#D4AF37] rounded-br-lg" />

                        {/* Header Guideline */}
                        <div className="w-3/5 mx-auto border-b border-dashed border-[#D4AF37]/50 pb-1 text-center">
                          <span className="text-[10px] font-semibold tracking-wider text-[#D4AF37]/90 uppercase">
                            Area e-KTP (85,6 × 54 mm)
                          </span>
                        </div>

                        {/* Middle Guidelines (NIK/Text area + Pas Foto area) */}
                        <div className="flex items-center justify-between gap-3 px-2 flex-1 my-1.5">
                          <div className="flex-1 space-y-1.5 opacity-60">
                            <div className="h-2 w-2/3 border-b border-dashed border-[#D4AF37]" />
                            <div className="h-2 w-4/5 border-b border-dashed border-white/50" />
                            <div className="h-2 w-3/5 border-b border-dashed border-white/50" />
                          </div>
                          <div className="w-[22%] aspect-[3/4] rounded border border-dashed border-[#D4AF37]/70 flex items-center justify-center">
                            <span className="text-[9px] text-[#D4AF37]/80 font-medium">FOTO</span>
                          </div>
                        </div>

                        {/* Bottom Instruction */}
                        <div className="text-center">
                          <span className="inline-block bg-black/75 text-[#D4AF37] text-[11px] font-medium px-2.5 py-0.5 rounded">
                            Paskan seluruh kartu KTP di dalam garis bantu
                          </span>
                        </div>
                      </div>
                    </div>

                    {cameraStarting && (
                      <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-white text-sm gap-2">
                        <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
                        Membuka kamera...
                      </div>
                    )}
                  </>
                )}

                {ocrLoading && (
                  <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center text-white text-sm gap-2.5 px-4 text-center z-10">
                    <Loader2 className="w-7 h-7 animate-spin text-[#D4AF37]" />
                    <span className="font-semibold">{ocrStatusText || 'Mengekstrak isi KTP...'}</span>
                  </div>
                )}
              </div>

              {ocrError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p>{ocrError}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                    disabled={ocrLoading}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Kamera ({facingMode === 'environment' ? 'Belakang' : 'Depan'})
                  </button>

                  <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    Unggah Foto / PDF
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleUploadKtpFile}
                      disabled={ocrLoading}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleCaptureAndExtract}
                  disabled={Boolean(cameraError) || cameraStarting || ocrLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-sm font-bold hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  <Camera className="w-4 h-4" />
                  Ambil Foto & Ekstrak KTP
                </button>
              </div>
            </div>
          )}

          {/* FALLBACK MANUAL CROP / RETRY STEP IF AUTO-EXTRACT FAILED */}
          {step === 'crop' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Crop className="w-4 h-4 text-[#B59024]" />
                  Sesuaikan kotak emas tepat pada area e-KTP lalu coba ekstrak ulang.
                </span>
                <button
                  type="button"
                  onClick={handleRotateImage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 font-semibold hover:bg-zinc-50 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Putar 90°
                </button>
              </div>

              <div className="w-full rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center p-2 select-none touch-none">
                <div
                  ref={imageContainerRef}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="relative inline-block max-w-full overflow-hidden rounded-lg"
                >
                  <img
                    src={rawImageUrl}
                    alt="Preview Foto KTP"
                    className="block max-h-[360px] w-auto max-w-full pointer-events-none select-none"
                  />
                  <div
                    onPointerDown={(e) => handlePointerDown(e, 'move')}
                    style={{
                      left: `${cropRect.x}%`,
                      top: `${cropRect.y}%`,
                      width: `${cropRect.w}%`,
                      height: `${cropRect.h}%`,
                    }}
                    className="absolute border-2 border-[#D4AF37] bg-[#D4AF37]/10 cursor-move shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                  >
                    <div
                      onPointerDown={(e) => handlePointerDown(e, 'se')}
                      className="absolute -bottom-2 -right-2 w-6 h-6 rounded-full bg-[#D4AF37] border-2 border-[#111111] cursor-nwse-resize shadow"
                      title="Ubah ukuran area crop"
                    />
                  </div>
                </div>
              </div>

              {ocrError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p>{ocrError}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOcrError(null);
                    setStep('capture');
                  }}
                  disabled={ocrLoading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Ambil Ulang Foto
                </button>

                <button
                  type="button"
                  onClick={() => handleRunOcr(true)}
                  disabled={ocrLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-sm font-bold hover:bg-[#E5C158] disabled:opacity-60 cursor-pointer"
                >
                  {ocrLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {ocrStatusText || 'Mengekstrak Data KTP...'}
                    </>
                  ) : (
                    <>
                      <ScanLine className="w-4 h-4" />
                      Ekstrak ke Data Pribadi
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* OPTIONAL REVIEW */}
          {step === 'review' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  {croppedImageUrl ? (
                    <img
                      src={croppedImageUrl}
                      alt="KTP"
                      className="w-full rounded-xl border border-zinc-200 object-cover"
                    />
                  ) : (
                    <div className="w-full p-5 rounded-xl border border-zinc-200 bg-zinc-50 flex flex-col items-center justify-center text-center gap-2">
                      <FileText className="w-8 h-8 text-[#B59024]" />
                      <p className="text-xs font-semibold text-[#111111] break-all">
                        {uploadedDocName || 'Dokumen KTP.pdf'}
                      </p>
                    </div>
                  )}
                </div>

                <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">NIK (16 Digit)</label>
                    <input
                      type="text"
                      maxLength={16}
                      value={ocrResult.nik}
                      onChange={(e) =>
                        setOcrResult((prev) => ({ ...prev, nik: e.target.value.replace(/\D/g, '') }))
                      }
                      className={`w-full px-3 py-2 rounded-lg border text-sm font-mono tabular-nums ${
                        nikValid ? 'border-emerald-400 bg-emerald-50/40' : 'border-red-300 bg-red-50/40'
                      }`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      value={ocrResult.fullName}
                      onChange={(e) => setOcrResult((prev) => ({ ...prev, fullName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setStep('capture')}
                  className="px-4 py-2.5 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  Ambil Ulang
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyOcr(ocrResult, croppedImageUrl);
                    handleCloseModal();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-sm font-bold hover:bg-[#E5C158] cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Simpan ke Data Pribadi
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
