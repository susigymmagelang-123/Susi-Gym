import type { Timestamp } from 'firebase/firestore';
import type { GymSettings, Member, RealtimeMemberStatus, StaffRole } from '../types';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'susigymmagelang@gmail.com';
export const DEFAULT_LOGO_PATH = '/assets/aistudio/LOGO_SUNS_GYM_9583e8af.jpg';

export const DEFAULT_PACKAGES_SEED = [
  { id: 'pkg_harian', name: 'Harian', durationDays: 1, price: 35000, description: 'Akses penuh seluruh fasilitas gym selama 1 hari.', isActive: true },
  { id: 'pkg_mingguan', name: 'Mingguan', durationDays: 7, price: 120000, description: 'Akses penuh gym selama 7 hari berturut-turut.', isActive: true },
  { id: 'pkg_bulanan', name: 'Bulanan', durationDays: 30, price: 250000, description: 'Paket membership reguler selama 30 hari.', isActive: true },
  { id: 'pkg_3bulan', name: '3 Bulan', durationDays: 90, price: 680000, description: 'Hemat lebih banyak untuk komitmen latihan 3 bulan.', isActive: true },
  { id: 'pkg_6bulan', name: '6 Bulan', durationDays: 180, price: 1250000, description: 'Membership setengah tahun dengan tarif prioritas.', isActive: true },
  { id: 'pkg_tahunan', name: 'Tahunan', durationDays: 365, price: 2200000, description: 'Keanggotaan VIP penuh selama 12 bulan.', isActive: true },
];

export const DEFAULT_GYM_SETTINGS: Omit<GymSettings, 'updatedBy' | 'updatedAt'> = {
  gymName: 'SUNS GYM',
  tagline: 'STRONGER BETTER YOU',
  logoUrl: DEFAULT_LOGO_PATH,
  address: 'Skylight Plaza Jl. Tentara Pelajar No. 7, Kemirirejo, Kota Magelang',
  whatsapp: '085113744538',
  expiringThresholdDays: 7,
  enableScanSound: true,
  enableNotifications: true,
  showPhotoOnCard: true,
  showQrOnCard: true,
  showBarcodeOnCard: true,
  cardFooterNote: 'Kartu ini resmi milik member SUNS GYM. Harap ditunjukkan saat check-in.',
  printerPaperSize: 'ID-1 (85.60 x 53.98 mm)',
};

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  if (!y || !m || !d) return todayISO();
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + Math.max(0, days));
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysFromToday(endDateISO: string): number {
  const [ey, em, ed] = endDateISO.split('-').map(Number);
  if (!ey || !em || !ed) return -999;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endMidnight = new Date(ey, em - 1, ed).getTime();
  return Math.round((endMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
}

export function formatDateID(isoDate?: string): string {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTimestampID(ts?: Timestamp | { seconds?: number } | null): string {
  if (!ts) return '-';
  let date: Date | null = null;
  if ('toDate' in ts && typeof ts.toDate === 'function') {
    date = ts.toDate();
  } else if ('seconds' in ts && typeof ts.seconds === 'number') {
    date = new Date(ts.seconds * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getRealtimeMemberStatus(
  member: Pick<Member, 'endDate' | 'membershipStatus'>,
  thresholdDays = 7
): { status: RealtimeMemberStatus; daysRemaining: number; label: string } {
  const daysRemaining = diffDaysFromToday(member.endDate);
  if (member.membershipStatus === 'inactive') {
    return { status: 'NONAKTIF', daysRemaining, label: 'Tidak Aktif' };
  }
  if (daysRemaining < 0) {
    return { status: 'KEDALUWARSA', daysRemaining, label: 'Kedaluwarsa' };
  }
  if (daysRemaining <= thresholdDays) {
    return { status: 'AKAN_HABIS', daysRemaining, label: 'Segera Habis' };
  }
  return { status: 'AKTIF', daysRemaining, label: 'Aktif' };
}

export function isValidNik16(nik: string): boolean {
  return /^[0-9]{16}$/.test(nik.trim());
}

export function maskNik(nik: string): string {
  const clean = nik.replace(/\D/g, '');
  if (clean.length !== 16) return '••••••••••••••••';
  return `${clean.slice(0, 4)}••••••••${clean.slice(12, 16)}`;
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generateMemberCode(existingMembers: Member[]): string {
  const year = new Date().getFullYear();
  const prefix = `SG-${year}-`;
  let maxNum = 0;
  for (const m of existingMembers) {
    if (m.memberCode.startsWith(prefix)) {
      const suffix = parseInt(m.memberCode.slice(prefix.length), 10);
      if (!Number.isNaN(suffix) && suffix > maxNum) {
        maxNum = suffix;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateBarcodeToken(memberCode: string): string {
  const compact = memberCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SUNS-${compact}-${rand}`;
}

export function roleLabelID(role: StaffRole): string {
  switch (role) {
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
      return 'Admin';
    case 'kasir':
      return 'Kasir';
    default:
      return role;
  }
}

export async function compressImageToDataUrl(
  sourceDataUrl: string,
  maxWidth: number,
  maxHeight: number,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas tidak tersedia untuk kompresi gambar.'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk dikompresi.'));
    img.src = sourceDataUrl;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}
