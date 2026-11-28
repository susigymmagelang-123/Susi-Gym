import type { Timestamp } from 'firebase/firestore';

export type StaffRole = 'super_admin' | 'admin' | 'kasir';
export type StaffStatus = 'active' | 'inactive';
export type GenderType = 'Laki-laki' | 'Perempuan';
export type PaymentMethod = 'Tunai' | 'Transfer Bank' | 'QRIS' | 'Kartu Debit/Kredit';
export type PaymentStatus = 'Lunas' | 'Belum Lunas' | 'DP';
export type MembershipStatus = 'active' | 'inactive';
export type RealtimeMemberStatus = 'AKTIF' | 'AKAN_HABIS' | 'KEDALUWARSA' | 'NONAKTIF';
export type ScanResultStatus = 'AKTIF' | 'AKAN_HABIS' | 'KEDALUWARSA' | 'TIDAK_DITEMUKAN';
export type TransactionType = 'Pendaftaran Baru' | 'Perpanjangan' | 'Pembayaran';

export type AppPage =
  | 'dashboard'
  | 'register'
  | 'members'
  | 'cards'
  | 'scan'
  | 'scan-history'
  | 'renewals'
  | 'transactions'
  | 'reports'
  | 'admins'
  | 'settings';

export const BLUEPRINT_LIMITS = {
  NAME_MAX: 150,
  SHORT_MAX: 80,
  ADDRESS_MAX: 300,
  PHONE_MAX: 30,
  EMAIL_MAX: 150,
  NOTES_MAX: 300,
  PHOTO_MAX: 250000,
  KTP_PHOTO_MAX: 450000,
  NIK_REGEX: /^[0-9]{16}$/,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
};

export interface AdminUser {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  status: StaffStatus;
  phone?: string;
  photoUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminInvite {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  status: 'pending' | 'claimed' | 'revoked';
  invitedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MembershipPackage {
  id: string;
  name: string;
  durationDays: number;
  price: number;
  description?: string;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Member {
  id: string;
  memberCode: string;
  barcodeToken: string;
  fullName: string;
  nikMasked: string;
  birthPlace?: string;
  birthDate?: string;
  gender: GenderType;
  address?: string;
  rtRw?: string;
  kelurahan?: string;
  kecamatan?: string;
  city?: string;
  province?: string;
  phone: string;
  email?: string;
  photoUrl?: string;
  registrationDate: string;
  packageId: string;
  packageName: string;
  durationDays: number;
  packagePrice: number;
  discount: number;
  totalPaid: number;
  paymentMethod: PaymentMethod;
  startDate: string;
  endDate: string;
  paymentStatus: PaymentStatus;
  membershipStatus: MembershipStatus;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MemberPrivateIdentity {
  nik: string;
  ktpPhotoUrl?: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  type: TransactionType;
  packageId: string;
  packageName: string;
  durationDays: number;
  amount: number;
  discount: number;
  totalPaid: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  previousEndDate?: string;
  newStartDate: string;
  newEndDate: string;
  notes?: string;
  transactionDate: string;
  processedBy: string;
  processedByName: string;
  createdAt?: Timestamp;
}

export interface RenewalRecord {
  id: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  packageId: string;
  packageName: string;
  durationDays: number;
  previousEndDate: string;
  newStartDate: string;
  newEndDate: string;
  amount: number;
  discount: number;
  totalPaid: number;
  paymentMethod: PaymentMethod;
  transactionId: string;
  processedBy: string;
  processedByName: string;
  createdAt?: Timestamp;
}

export interface ScanLogRecord {
  id: string;
  scannedCode: string;
  memberId?: string;
  memberCode?: string;
  memberName?: string;
  packageName?: string;
  endDate?: string;
  daysRemaining?: number;
  resultStatus: ScanResultStatus;
  scannedBy: string;
  scannedByName: string;
  scannedAt?: Timestamp;
}

export interface ActivityLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt?: Timestamp;
}

export interface GymSettings {
  gymName: string;
  tagline?: string;
  logoUrl?: string;
  address?: string;
  whatsapp?: string;
  expiringThresholdDays: number;
  enableScanSound: boolean;
  enableNotifications: boolean;
  showPhotoOnCard?: boolean;
  showQrOnCard?: boolean;
  showBarcodeOnCard?: boolean;
  cardFooterNote?: string;
  printerPaperSize?: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface KtpOcrResult {
  nik: string;
  fullName: string;
  birthPlace: string;
  birthDate: string;
  gender: GenderType | '';
  address: string;
  rtRw: string;
  kelurahan: string;
  kecamatan: string;
  city: string;
  province: string;
}
