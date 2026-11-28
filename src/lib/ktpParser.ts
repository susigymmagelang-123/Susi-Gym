import Tesseract from 'tesseract.js';
import type { KtpOcrResult } from '../types';

function cleanLine(text: string): string {
  return text.replace(/[|_=~`^]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeDateDdMmYyyy(raw: string): string {
  const match = raw.match(/(\d{2})[-/\s.](\d{2})[-/\s.](\d{4})/);
  if (!match) return '';
  const [, dd, mm, yyyy] = match;
  const d = Number(dd);
  const m = Number(mm);
  const y = Number(yyyy);
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1920 || y > 2026) return '';
  return `${yyyy}-${mm}-${dd}`;
}

export function parseIndonesianKtpText(rawText: string): KtpOcrResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter((l) => l.length > 0);

  const joined = lines.join('\n');

  const nikLine = lines.find((l) => /\bNIK\b/i.test(l)) || joined;
  const nikCandidate = nikLine
    .replace(/O/g, '0')
    .replace(/[Il]/g, '1')
    .replace(/\s+/g, '');
  const nikMatch = nikCandidate.match(/\d{16}/) || joined.replace(/\s+/g, '').match(/\d{16}/);
  const nik = nikMatch ? nikMatch[0] : '';

  const findAfterLabel = (pattern: RegExp): string => {
    for (let i = 0; i < lines.length; i++) {
      if (pattern.test(lines[i])) {
        const parts = lines[i].split(':');
        if (parts.length > 1 && parts[1].trim().length > 1) {
          return parts.slice(1).join(':').trim();
        }
        const stripped = lines[i].replace(pattern, '').replace(/^[:\s-]+/, '').trim();
        if (stripped.length > 1) return stripped;
        if (lines[i + 1]) return lines[i + 1].trim();
      }
    }
    return '';
  };

  let province = '';
  let city = '';
  for (const l of lines.slice(0, 4)) {
    if (/PROVINSI/i.test(l)) {
      province = l.replace(/PROVINSI/i, '').trim();
    } else if (/^(KOTA|KABUPATEN|KAB\.?)\s+/i.test(l)) {
      city = l.trim();
    }
  }

  const fullName = findAfterLabel(/\bNAMA\b/i).replace(/[^A-Za-z\s.'-]/g, '').trim();

  const ttlRaw = findAfterLabel(/TEMPAT\s*[/.]?\s*TGL\s*LAHIR/i);
  let birthPlace = '';
  let birthDate = '';
  if (ttlRaw) {
    birthDate = normalizeDateDdMmYyyy(ttlRaw);
    birthPlace = ttlRaw
      .replace(/(\d{2})[-/\s.](\d{2})[-/\s.](\d{4}).*$/, '')
      .replace(/[,.\-:]+$/, '')
      .trim();
  }
  if (!birthDate) {
    const anyDate = joined.match(/(\d{2})[-/.](\d{2})[-/.](\d{4})/);
    if (anyDate) {
      birthDate = normalizeDateDdMmYyyy(anyDate[0]);
    }
  }

  const genderRaw = findAfterLabel(/JENIS\s*KELAMIN/i) || joined;
  let gender: 'Laki-laki' | 'Perempuan' | '' = '';
  if (/PEREMPUAN|WANITA/i.test(genderRaw)) {
    gender = 'Perempuan';
  } else if (/LAKI/i.test(genderRaw)) {
    gender = 'Laki-laki';
  }

  const address = findAfterLabel(/\bALAMAT\b/i);
  const rtRwRaw = findAfterLabel(/RT\s*[/\\]?\s*RW/i);
  const rtRwMatch = (rtRwRaw || joined).match(/\d{3}\s*[/\\]\s*\d{3}/);
  const rtRw = rtRwMatch ? rtRwMatch[0].replace(/\s+/g, '').replace('\\', '/') : rtRwRaw;

  const kelurahan = findAfterLabel(/KEL\s*[/\\]?\s*DESA/i);
  const kecamatan = findAfterLabel(/KECAMATAN/i);

  return {
    nik,
    fullName,
    birthPlace,
    birthDate,
    gender,
    address,
    rtRw,
    kelurahan,
    kecamatan,
    city,
    province,
  };
}

export async function runAiKtpOcr(
  dataUrl: string
): Promise<{ success: true; data: KtpOcrResult } | { success: false; message: string; code?: string; status?: number }> {
  const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z+]+|application\/pdf);base64,/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

  try {
    const res = await fetch('/api/ocr-ktp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: dataUrl,
        mimeType,
      }),
    });

    const payload = await res.json().catch(() => ({
      success: false,
      message: 'Respons server OCR tidak valid.',
    }));

    if (!res.ok || !payload.success) {
      return {
        success: false,
        status: res.status,
        code: payload.code,
        message: payload.message || 'Gagal membaca KTP menggunakan OCR AI.',
      };
    }

    return {
      success: true,
      data: payload.data,
    };
  } catch (err) {
    return {
      success: false,
      status: 0,
      message: err instanceof Error ? err.message : 'Gagal menghubungi layanan OCR server.',
    };
  }
}

export async function runTesseractKtpOcr(
  imageDataUrl: string,
  onProgress?: (pct: number) => void
): Promise<{ success: true; data: KtpOcrResult; rawText: string } | { success: false; message: string }> {
  try {
    const result = await Tesseract.recognize(imageDataUrl, 'ind+eng', {
      logger: (m) => {
        if (m.status === 'recognizing text' && typeof m.progress === 'number' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    const rawText = (result.data?.text ?? '').trim();
    if (!rawText || rawText.length < 15) {
      return {
        success: false,
        message: 'Teks KTP tidak terbaca oleh Tesseract OCR. Pastikan foto KTP terang, fokus, dan tidak terpotong.',
      };
    }

    const parsed = parseIndonesianKtpText(rawText);
    if (!parsed.nik && !parsed.fullName) {
      return {
        success: false,
        message: 'NIK maupun Nama pada KTP tidak terdeteksi. Coba crop lebih rapat ke area teks KTP atau ambil ulang foto.',
      };
    }

    return {
      success: true,
      data: parsed,
      rawText,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Proses Tesseract OCR gagal.',
    };
  }
}

/**
 * Mencoba OCR AI terlebih dahulu (mendukung foto & PDF), lalu otomatis fallback ke Tesseract.js
 * untuk gambar apabila layanan server OCR tidak tersedia atau kehabisan kuota.
 */
export async function extractKtpAutomatically(
  dataUrl: string,
  onStatus?: (msg: string) => void
): Promise<{ success: true; data: KtpOcrResult; engine: 'ai' | 'tesseract' } | { success: false; message: string }> {
  onStatus?.('Membaca dokumen KTP dengan OCR AI...');
  const aiRes = await runAiKtpOcr(dataUrl);
  if (aiRes.success) {
    return { success: true, data: aiRes.data, engine: 'ai' };
  }

  const isPdf = dataUrl.startsWith('data:application/pdf');
  const canFallbackToTesseract = !isPdf && (aiRes.code === 'OCR_KEY_MISSING' || aiRes.status === 503 || aiRes.status === 500 || aiRes.status === 0);

  if (canFallbackToTesseract) {
    onStatus?.('Mengalihkan ke OCR Lokal (Tesseract.js)...');
    const tessRes = await runTesseractKtpOcr(dataUrl, (pct) => {
      onStatus?.(`Membaca KTP dengan OCR Lokal (${pct}%)...`);
    });
    if (tessRes.success) {
      return { success: true, data: tessRes.data, engine: 'tesseract' };
    }
    return {
      success: false,
      message: `${aiRes.message} | Fallback OCR Lokal: ${tessRes.message}`,
    };
  }

  return { success: false, message: aiRes.message };
}
