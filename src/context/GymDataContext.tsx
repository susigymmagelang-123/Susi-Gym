import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type ActivityLogRecord,
  type AdminInvite,
  type AdminUser,
  type GenderType,
  type GymSettings,
  type Member,
  type MemberPrivateIdentity,
  type MembershipPackage,
  type MembershipStatus,
  type PaymentMethod,
  type PaymentStatus,
  type RenewalRecord,
  type ScanLogRecord,
  type ScanResultStatus,
  type StaffRole,
  type StaffStatus,
  type TransactionRecord,
} from '../types';
import {
  DEFAULT_GYM_SETTINGS,
  DEFAULT_PACKAGES_SEED,
  generateBarcodeToken,
  generateDocId,
  generateMemberCode,
  maskNik,
} from '../lib/utils';
import { useAuth } from './AuthContext';

export interface RegisterMemberInput {
  fullName: string;
  nik: string;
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
  ktpPhotoUrl?: string;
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
}

export interface UpdateMemberInput {
  fullName: string;
  nik?: string;
  ktpPhotoUrl?: string;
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
}

export interface RenewMemberInput {
  member: Member;
  packageId: string;
  packageName: string;
  durationDays: number;
  amount: number;
  discount: number;
  totalPaid: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  newStartDate: string;
  newEndDate: string;
  notes?: string;
}

interface GymDataContextValue {
  members: Member[];
  packages: MembershipPackage[];
  transactions: TransactionRecord[];
  renewals: RenewalRecord[];
  scanLogs: ScanLogRecord[];
  activityLogs: ActivityLogRecord[];
  admins: AdminUser[];
  adminInvites: AdminInvite[];
  settings: GymSettings;
  dataLoading: boolean;
  registerMember: (input: RegisterMemberInput) => Promise<Member>;
  updateMember: (memberId: string, input: UpdateMemberInput) => Promise<void>;
  deleteMember: (member: Member) => Promise<void>;
  getMemberPrivateIdentity: (memberId: string) => Promise<MemberPrivateIdentity | null>;
  renewMember: (input: RenewMemberInput) => Promise<void>;
  recordScanLog: (payload: {
    scannedCode: string;
    member?: Member | null;
    daysRemaining?: number;
    resultStatus: ScanResultStatus;
  }) => Promise<void>;
  savePackage: (pkg: {
    id?: string;
    name: string;
    durationDays: number;
    price: number;
    description?: string;
    isActive: boolean;
  }) => Promise<void>;
  deletePackage: (pkg: MembershipPackage) => Promise<void>;
  saveSettings: (next: Omit<GymSettings, 'updatedBy' | 'updatedAt'>) => Promise<void>;
  inviteStaff: (payload: { email: string; displayName: string; role: StaffRole }) => Promise<void>;
  updateStaffAccount: (
    adminId: string,
    payload: { displayName: string; role: StaffRole; status: StaffStatus; phone?: string }
  ) => Promise<void>;
  deleteStaffAccount: (admin: AdminUser) => Promise<void>;
  revokeInvite: (email: string) => Promise<void>;
  logActivity: (action: string, targetType: string, details: string, targetId?: string) => Promise<void>;
}

const LOCAL_STORE_KEY = 'suns_gym_local_db_v1';

interface LocalStorePayload {
  members: Member[];
  privateIdentities: Record<string, MemberPrivateIdentity>;
  packages: MembershipPackage[];
  transactions: TransactionRecord[];
  renewals: RenewalRecord[];
  scanLogs: ScanLogRecord[];
  activityLogs: ActivityLogRecord[];
  settings: GymSettings;
}

function createInitialLocalStore(): LocalStorePayload {
  const now = Timestamp.now();
  return {
    members: [],
    privateIdentities: {},
    packages: DEFAULT_PACKAGES_SEED.map((p) => ({
      ...p,
      createdBy: 'local_operator',
      createdAt: now,
      updatedAt: now,
    })),
    transactions: [],
    renewals: [],
    scanLogs: [],
    activityLogs: [],
    settings: {
      ...DEFAULT_GYM_SETTINGS,
      updatedBy: 'local_operator',
      updatedAt: now,
    },
  };
}

function loadLocalStore(): LocalStorePayload {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) return createInitialLocalStore();
    const parsed = JSON.parse(raw) as Partial<LocalStorePayload>;
    const fallback = createInitialLocalStore();
    return {
      members: Array.isArray(parsed.members) ? parsed.members : fallback.members,
      privateIdentities: parsed.privateIdentities && typeof parsed.privateIdentities === 'object' ? parsed.privateIdentities : {},
      packages: Array.isArray(parsed.packages) && parsed.packages.length > 0 ? parsed.packages : fallback.packages,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      renewals: Array.isArray(parsed.renewals) ? parsed.renewals : [],
      scanLogs: Array.isArray(parsed.scanLogs) ? parsed.scanLogs : [],
      activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
      settings: parsed.settings ? { ...fallback.settings, ...parsed.settings } : fallback.settings,
    };
  } catch {
    return createInitialLocalStore();
  }
}

function saveLocalStore(store: LocalStorePayload) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

const GymDataContext = createContext<GymDataContextValue | null>(null);

export function GymDataProvider({ children }: { children: React.ReactNode }) {
  const { authReady, staffProfile, isCloudMode, canManageAdmins, canManagePackages, canViewPrivateKtp } = useAuth();

  const [members, setMembers] = useState<Member[]>([]);
  const [packages, setPackages] = useState<MembershipPackage[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [renewals, setRenewals] = useState<RenewalRecord[]>([]);
  const [scanLogs, setScanLogs] = useState<ScanLogRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [settings, setSettings] = useState<GymSettings>({
    ...DEFAULT_GYM_SETTINGS,
    updatedBy: 'system',
  });
  const [dataLoading, setDataLoading] = useState(true);
  const seededDefaultsRef = useRef(false);
  const localStoreRef = useRef<LocalStorePayload>(loadLocalStore());

  const syncLocalState = useCallback((updater: (prev: LocalStorePayload) => LocalStorePayload) => {
    const next = updater(localStoreRef.current);
    localStoreRef.current = next;
    saveLocalStore(next);
    setMembers(next.members);
    setPackages(next.packages);
    setTransactions(next.transactions);
    setRenewals(next.renewals);
    setScanLogs(next.scanLogs);
    setActivityLogs(next.activityLogs);
    setSettings(next.settings);
  }, []);

  const logActivity = useCallback(
    async (action: string, targetType: string, details: string, targetId?: string) => {
      const logId = generateDocId('LOG');
      if (!isCloudMode) {
        const entry: ActivityLogRecord = {
          id: logId,
          actorUid: staffProfile.uid,
          actorName: staffProfile.displayName.slice(0, 120),
          actorRole: staffProfile.role,
          action: action.slice(0, 100),
          targetType: targetType.slice(0, 60),
          ...(targetId ? { targetId: targetId.slice(0, 128) } : {}),
          details: details.slice(0, 400),
          createdAt: Timestamp.now(),
        };
        syncLocalState((prev) => ({
          ...prev,
          activityLogs: [entry, ...prev.activityLogs].slice(0, 250),
        }));
        return;
      }

      const ref = doc(db, 'activityLogs', logId);
      try {
        await setDoc(ref, {
          actorUid: staffProfile.uid,
          actorName: staffProfile.displayName.slice(0, 120),
          actorRole: staffProfile.role,
          action: action.slice(0, 100),
          targetType: targetType.slice(0, 60),
          ...(targetId ? { targetId: targetId.slice(0, 128) } : {}),
          details: details.slice(0, 400),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `activityLogs/${logId}`);
      }
    },
    [isCloudMode, staffProfile, syncLocalState]
  );

  useEffect(() => {
    if (!authReady) return;

    if (!isCloudMode) {
      const loaded = loadLocalStore();
      localStoreRef.current = loaded;
      saveLocalStore(loaded);
      setMembers(loaded.members);
      setPackages(loaded.packages);
      setTransactions(loaded.transactions);
      setRenewals(loaded.renewals);
      setScanLogs(loaded.scanLogs);
      setActivityLogs(loaded.activityLogs);
      setSettings(loaded.settings);
      setAdmins([staffProfile]);
      setAdminInvites([]);
      setDataLoading(false);
      seededDefaultsRef.current = false;
      return;
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    // 1. Packages
    unsubs.push(
      onSnapshot(
        query(collection(db, 'packages'), orderBy('durationDays', 'asc')),
        async (snap) => {
          const list: MembershipPackage[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MembershipPackage, 'id'>),
          }));
          setPackages(list);

          if (list.length === 0 && canManagePackages && !seededDefaultsRef.current) {
            seededDefaultsRef.current = true;
            try {
              const batch = writeBatch(db);
              for (const pkg of DEFAULT_PACKAGES_SEED) {
                batch.set(doc(db, 'packages', pkg.id), {
                  name: pkg.name,
                  durationDays: pkg.durationDays,
                  price: pkg.price,
                  description: pkg.description,
                  isActive: pkg.isActive,
                  createdBy: staffProfile.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              await batch.commit();
            } catch (err) {
              console.error('Gagal mengisi paket default:', err);
            }
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'packages')
      )
    );

    // 2. Members
    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), orderBy('createdAt', 'desc')),
        (snap) => {
          const list: Member[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Member, 'id'>),
          }));
          setMembers(list);
          setDataLoading(false);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'members')
      )
    );

    // 3. Transactions
    unsubs.push(
      onSnapshot(
        query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(500)),
        (snap) => {
          setTransactions(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TransactionRecord, 'id'>),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
      )
    );

    // 4. Renewals
    unsubs.push(
      onSnapshot(
        query(collection(db, 'renewals'), orderBy('createdAt', 'desc'), limit(300)),
        (snap) => {
          setRenewals(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<RenewalRecord, 'id'>),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'renewals')
      )
    );

    // 5. Scan Logs
    unsubs.push(
      onSnapshot(
        query(collection(db, 'scanLogs'), orderBy('scannedAt', 'desc'), limit(300)),
        (snap) => {
          setScanLogs(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ScanLogRecord, 'id'>),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'scanLogs')
      )
    );

    // 6. Settings
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'gym'),
        async (snap) => {
          if (snap.exists()) {
            setSettings(snap.data() as GymSettings);
          } else if (canManagePackages) {
            try {
              await setDoc(doc(db, 'settings', 'gym'), {
                ...DEFAULT_GYM_SETTINGS,
                updatedBy: staffProfile.uid,
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              console.error('Gagal menginisialisasi pengaturan default:', err);
            }
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/gym')
      )
    );

    // 7. Activity Logs
    const activityQuery = canViewPrivateKtp
      ? query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(250))
      : query(
          collection(db, 'activityLogs'),
          where('actorUid', '==', staffProfile.uid),
          orderBy('createdAt', 'desc'),
          limit(100)
        );
    unsubs.push(
      onSnapshot(
        activityQuery,
        (snap) => {
          setActivityLogs(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ActivityLogRecord, 'id'>),
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'activityLogs')
      )
    );

    // 8. Admins & Invites
    if (canManageAdmins) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'admins'), orderBy('createdAt', 'desc')),
          (snap) => {
            setAdmins(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AdminUser, 'id'>),
              }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminInvites'), orderBy('createdAt', 'desc')),
          (snap) => {
            setAdminInvites(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AdminInvite, 'id'>),
              }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'adminInvites')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, isCloudMode, staffProfile, canManageAdmins, canManagePackages, canViewPrivateKtp]);

  const registerMember = useCallback(
    async (input: RegisterMemberInput): Promise<Member> => {
      const cleanNik = input.nik.replace(/\D/g, '');
      if (!BLUEPRINT_LIMITS.NIK_REGEX.test(cleanNik)) {
        throw new Error('NIK wajib terdiri dari tepat 16 digit angka.');
      }

      const memberId = generateDocId('MEM');
      const memberCode = generateMemberCode(members);
      const barcodeToken = generateBarcodeToken(memberCode);
      const txId = generateDocId('TRX');

      const memberDocBase = {
        memberCode,
        barcodeToken,
        fullName: input.fullName.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        nikMasked: maskNik(cleanNik),
        birthPlace: (input.birthPlace || '').trim().slice(0, 100),
        birthDate: (input.birthDate || '').trim().slice(0, 20),
        gender: input.gender,
        address: (input.address || '').trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX),
        rtRw: (input.rtRw || '').trim().slice(0, 20),
        kelurahan: (input.kelurahan || '').trim().slice(0, 100),
        kecamatan: (input.kecamatan || '').trim().slice(0, 100),
        city: (input.city || '').trim().slice(0, 100),
        province: (input.province || '').trim().slice(0, 100),
        phone: input.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX),
        email: (input.email || '').trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
        photoUrl: (input.photoUrl || '').slice(0, BLUEPRINT_LIMITS.PHOTO_MAX),
        registrationDate: input.registrationDate,
        packageId: input.packageId,
        packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
        durationDays: Math.max(1, Math.round(input.durationDays)),
        packagePrice: Math.max(0, Number(input.packagePrice)),
        discount: Math.max(0, Number(input.discount)),
        totalPaid: Math.max(0, Number(input.totalPaid)),
        paymentMethod: input.paymentMethod,
        startDate: input.startDate,
        endDate: input.endDate,
        paymentStatus: input.paymentStatus,
        membershipStatus: input.membershipStatus,
        createdBy: staffProfile.uid,
        createdByName: staffProfile.displayName.slice(0, 120),
      };

      if (!isCloudMode) {
        const now = Timestamp.now();
        const newMember: Member = {
          id: memberId,
          ...memberDocBase,
          createdAt: now,
          updatedAt: now,
        };
        const priv: MemberPrivateIdentity = {
          nik: cleanNik,
          ktpPhotoUrl: (input.ktpPhotoUrl || '').slice(0, BLUEPRINT_LIMITS.KTP_PHOTO_MAX),
          updatedBy: staffProfile.uid,
          updatedAt: now,
        };
        const tx: TransactionRecord = {
          id: txId,
          memberId,
          memberCode,
          memberName: memberDocBase.fullName,
          type: 'Pendaftaran Baru',
          packageId: input.packageId,
          packageName: memberDocBase.packageName,
          durationDays: memberDocBase.durationDays,
          amount: memberDocBase.packagePrice,
          discount: memberDocBase.discount,
          totalPaid: memberDocBase.totalPaid,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          newStartDate: input.startDate,
          newEndDate: input.endDate,
          notes: 'Pendaftaran anggota baru SUNS GYM',
          transactionDate: input.registrationDate,
          processedBy: staffProfile.uid,
          processedByName: staffProfile.displayName.slice(0, 120),
          createdAt: now,
        };
        syncLocalState((prev) => ({
          ...prev,
          members: [newMember, ...prev.members],
          privateIdentities: { ...prev.privateIdentities, [memberId]: priv },
          transactions: [tx, ...prev.transactions],
        }));
        await logActivity(
          'Pendaftaran Member Baru',
          'member',
          `Mendaftarkan ${memberDocBase.fullName} (${memberCode}) paket ${memberDocBase.packageName}`,
          memberId
        );
        return newMember;
      }

      const memberDocPayload = {
        ...memberDocBase,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const privatePayload = {
        nik: cleanNik,
        ktpPhotoUrl: (input.ktpPhotoUrl || '').slice(0, BLUEPRINT_LIMITS.KTP_PHOTO_MAX),
        updatedBy: staffProfile.uid,
        updatedAt: serverTimestamp(),
      };

      const txPayload = {
        memberId,
        memberCode,
        memberName: memberDocPayload.fullName,
        type: 'Pendaftaran Baru' as const,
        packageId: input.packageId,
        packageName: memberDocPayload.packageName,
        durationDays: memberDocPayload.durationDays,
        amount: memberDocPayload.packagePrice,
        discount: memberDocPayload.discount,
        totalPaid: memberDocPayload.totalPaid,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
        newStartDate: input.startDate,
        newEndDate: input.endDate,
        notes: 'Pendaftaran anggota baru SUNS GYM',
        transactionDate: input.registrationDate,
        processedBy: staffProfile.uid,
        processedByName: staffProfile.displayName.slice(0, 120),
        createdAt: serverTimestamp(),
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'members', memberId), memberDocPayload);
        batch.set(doc(db, 'members', memberId, 'private', 'ktp'), privatePayload);
        batch.set(doc(db, 'transactions', txId), txPayload);
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `members/${memberId}`);
      }

      await logActivity(
        'Pendaftaran Member Baru',
        'member',
        `Mendaftarkan ${memberDocPayload.fullName} (${memberCode}) paket ${memberDocPayload.packageName}`,
        memberId
      );

      const { createdAt: _c, updatedAt: _u, ...memberBase } = memberDocPayload;
      return {
        id: memberId,
        ...memberBase,
      };
    },
    [members, isCloudMode, staffProfile, syncLocalState, logActivity]
  );

  const updateMember = useCallback(
    async (memberId: string, input: UpdateMemberInput) => {
      const baseFields = {
        fullName: input.fullName.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        birthPlace: (input.birthPlace || '').trim().slice(0, 100),
        birthDate: (input.birthDate || '').trim().slice(0, 20),
        gender: input.gender,
        address: (input.address || '').trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX),
        rtRw: (input.rtRw || '').trim().slice(0, 20),
        kelurahan: (input.kelurahan || '').trim().slice(0, 100),
        kecamatan: (input.kecamatan || '').trim().slice(0, 100),
        city: (input.city || '').trim().slice(0, 100),
        province: (input.province || '').trim().slice(0, 100),
        phone: input.phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX),
        email: (input.email || '').trim().slice(0, BLUEPRINT_LIMITS.EMAIL_MAX),
        photoUrl: (input.photoUrl || '').slice(0, BLUEPRINT_LIMITS.PHOTO_MAX),
        packageId: input.packageId,
        packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
        durationDays: Math.max(1, Math.round(input.durationDays)),
        packagePrice: Math.max(0, Number(input.packagePrice)),
        discount: Math.max(0, Number(input.discount)),
        totalPaid: Math.max(0, Number(input.totalPaid)),
        paymentMethod: input.paymentMethod,
        startDate: input.startDate,
        endDate: input.endDate,
        paymentStatus: input.paymentStatus,
        membershipStatus: input.membershipStatus,
      };

      const cleanNik = input.nik ? input.nik.replace(/\D/g, '') : '';
      if (cleanNik && !BLUEPRINT_LIMITS.NIK_REGEX.test(cleanNik)) {
        throw new Error('NIK wajib terdiri dari tepat 16 digit angka.');
      }

      if (!isCloudMode) {
        const now = Timestamp.now();
        syncLocalState((prev) => {
          const nextMembers = prev.members.map((m) =>
            m.id === memberId
              ? {
                  ...m,
                  ...baseFields,
                  ...(cleanNik ? { nikMasked: maskNik(cleanNik) } : {}),
                  updatedAt: now,
                }
              : m
          );
          const existingPriv = prev.privateIdentities[memberId];
          const nextPriv = cleanNik
            ? {
                ...prev.privateIdentities,
                [memberId]: {
                  nik: cleanNik,
                  ktpPhotoUrl:
                    input.ktpPhotoUrl !== undefined
                      ? input.ktpPhotoUrl.slice(0, BLUEPRINT_LIMITS.KTP_PHOTO_MAX)
                      : existingPriv?.ktpPhotoUrl || '',
                  updatedBy: staffProfile.uid,
                  updatedAt: now,
                },
              }
            : prev.privateIdentities;
          return { ...prev, members: nextMembers, privateIdentities: nextPriv };
        });
        await logActivity('Edit Data Member', 'member', `Memperbarui data member ${input.fullName}`, memberId);
        return;
      }

      const memberRef = doc(db, 'members', memberId);
      const updateFields: Record<string, unknown> = {
        ...baseFields,
        ...(cleanNik ? { nikMasked: maskNik(cleanNik) } : {}),
        updatedAt: serverTimestamp(),
      };

      try {
        await updateDoc(memberRef, updateFields);
        if (cleanNik && canViewPrivateKtp) {
          const privateRef = doc(db, 'members', memberId, 'private', 'ktp');
          const privSnap = await getDoc(privateRef);
          const nextPriv = {
            nik: cleanNik,
            ktpPhotoUrl:
              input.ktpPhotoUrl !== undefined
                ? input.ktpPhotoUrl.slice(0, BLUEPRINT_LIMITS.KTP_PHOTO_MAX)
                : privSnap.exists()
                ? privSnap.data().ktpPhotoUrl || ''
                : '',
            updatedBy: staffProfile.uid,
            updatedAt: serverTimestamp(),
          };
          await setDoc(privateRef, nextPriv);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `members/${memberId}`);
      }

      await logActivity('Edit Data Member', 'member', `Memperbarui data member ${input.fullName}`, memberId);
    },
    [isCloudMode, staffProfile, canViewPrivateKtp, syncLocalState, logActivity]
  );

  const deleteMember = useCallback(
    async (member: Member) => {
      if (!isCloudMode) {
        syncLocalState((prev) => {
          const nextPriv = { ...prev.privateIdentities };
          delete nextPriv[member.id];
          return {
            ...prev,
            members: prev.members.filter((m) => m.id !== member.id),
            privateIdentities: nextPriv,
          };
        });
        await logActivity(
          'Hapus Member',
          'member',
          `Menghapus member ${member.fullName} (${member.memberCode})`,
          member.id
        );
        return;
      }

      try {
        const privRef = doc(db, 'members', member.id, 'private', 'ktp');
        const privSnap = await getDoc(privRef);
        const batch = writeBatch(db);
        if (privSnap.exists()) {
          batch.delete(privRef);
        }
        batch.delete(doc(db, 'members', member.id));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `members/${member.id}`);
      }

      await logActivity(
        'Hapus Member',
        'member',
        `Menghapus member ${member.fullName} (${member.memberCode})`,
        member.id
      );
    },
    [isCloudMode, syncLocalState, logActivity]
  );

  const getMemberPrivateIdentity = useCallback(
    async (memberId: string): Promise<MemberPrivateIdentity | null> => {
      if (!isCloudMode) {
        return localStoreRef.current.privateIdentities[memberId] || null;
      }
      try {
        const snap = await getDoc(doc(db, 'members', memberId, 'private', 'ktp'));
        if (!snap.exists()) return null;
        return snap.data() as MemberPrivateIdentity;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `members/${memberId}/private/ktp`);
      }
    },
    [isCloudMode]
  );

  const renewMember = useCallback(
    async (input: RenewMemberInput) => {
      const txId = generateDocId('TRX');
      const renId = generateDocId('REN');
      const today = new Date().toISOString().slice(0, 10);

      if (!isCloudMode) {
        const now = Timestamp.now();
        const tx: TransactionRecord = {
          id: txId,
          memberId: input.member.id,
          memberCode: input.member.memberCode,
          memberName: input.member.fullName,
          type: 'Perpanjangan',
          packageId: input.packageId,
          packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
          durationDays: Math.max(1, Math.round(input.durationDays)),
          amount: Math.max(0, Number(input.amount)),
          discount: Math.max(0, Number(input.discount)),
          totalPaid: Math.max(0, Number(input.totalPaid)),
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          previousEndDate: input.member.endDate,
          newStartDate: input.newStartDate,
          newEndDate: input.newEndDate,
          notes: (input.notes || `Perpanjangan paket ${input.packageName}`).slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
          transactionDate: today,
          processedBy: staffProfile.uid,
          processedByName: staffProfile.displayName.slice(0, 120),
          createdAt: now,
        };
        const ren: RenewalRecord = {
          id: renId,
          memberId: input.member.id,
          memberCode: input.member.memberCode,
          memberName: input.member.fullName,
          packageId: input.packageId,
          packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
          durationDays: Math.max(1, Math.round(input.durationDays)),
          previousEndDate: input.member.endDate,
          newStartDate: input.newStartDate,
          newEndDate: input.newEndDate,
          amount: Math.max(0, Number(input.amount)),
          discount: Math.max(0, Number(input.discount)),
          totalPaid: Math.max(0, Number(input.totalPaid)),
          paymentMethod: input.paymentMethod,
          transactionId: txId,
          processedBy: staffProfile.uid,
          processedByName: staffProfile.displayName.slice(0, 120),
          createdAt: now,
        };
        syncLocalState((prev) => ({
          ...prev,
          members: prev.members.map((m) =>
            m.id === input.member.id
              ? {
                  ...m,
                  packageId: input.packageId,
                  packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
                  durationDays: Math.max(1, Math.round(input.durationDays)),
                  packagePrice: Math.max(0, Number(input.amount)),
                  discount: Math.max(0, Number(input.discount)),
                  totalPaid: Math.max(0, Number(input.totalPaid)),
                  paymentMethod: input.paymentMethod,
                  startDate: input.newStartDate,
                  endDate: input.newEndDate,
                  paymentStatus: input.paymentStatus,
                  membershipStatus: 'active',
                  updatedAt: now,
                }
              : m
          ),
          transactions: [tx, ...prev.transactions],
          renewals: [ren, ...prev.renewals],
        }));
        await logActivity(
          'Perpanjangan Membership',
          'member',
          `Memperpanjang ${input.member.fullName} (${input.member.memberCode}) dengan paket ${input.packageName} hingga ${input.newEndDate}`,
          input.member.id
        );
        return;
      }

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'members', input.member.id), {
          packageId: input.packageId,
          packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
          durationDays: Math.max(1, Math.round(input.durationDays)),
          packagePrice: Math.max(0, Number(input.amount)),
          discount: Math.max(0, Number(input.discount)),
          totalPaid: Math.max(0, Number(input.totalPaid)),
          paymentMethod: input.paymentMethod,
          startDate: input.newStartDate,
          endDate: input.newEndDate,
          paymentStatus: input.paymentStatus,
          membershipStatus: 'active',
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'transactions', txId), {
          memberId: input.member.id,
          memberCode: input.member.memberCode,
          memberName: input.member.fullName,
          type: 'Perpanjangan',
          packageId: input.packageId,
          packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
          durationDays: Math.max(1, Math.round(input.durationDays)),
          amount: Math.max(0, Number(input.amount)),
          discount: Math.max(0, Number(input.discount)),
          totalPaid: Math.max(0, Number(input.totalPaid)),
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          previousEndDate: input.member.endDate,
          newStartDate: input.newStartDate,
          newEndDate: input.newEndDate,
          notes: (input.notes || `Perpanjangan paket ${input.packageName}`).slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
          transactionDate: today,
          processedBy: staffProfile.uid,
          processedByName: staffProfile.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
        });

        batch.set(doc(db, 'renewals', renId), {
          memberId: input.member.id,
          memberCode: input.member.memberCode,
          memberName: input.member.fullName,
          packageId: input.packageId,
          packageName: input.packageName.slice(0, BLUEPRINT_LIMITS.SHORT_MAX),
          durationDays: Math.max(1, Math.round(input.durationDays)),
          previousEndDate: input.member.endDate,
          newStartDate: input.newStartDate,
          newEndDate: input.newEndDate,
          amount: Math.max(0, Number(input.amount)),
          discount: Math.max(0, Number(input.discount)),
          totalPaid: Math.max(0, Number(input.totalPaid)),
          paymentMethod: input.paymentMethod,
          transactionId: txId,
          processedBy: staffProfile.uid,
          processedByName: staffProfile.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
        });

        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `renewals/${renId}`);
      }

      await logActivity(
        'Perpanjangan Membership',
        'member',
        `Memperpanjang ${input.member.fullName} (${input.member.memberCode}) dengan paket ${input.packageName} hingga ${input.newEndDate}`,
        input.member.id
      );
    },
    [isCloudMode, staffProfile, syncLocalState, logActivity]
  );

  const recordScanLog = useCallback(
    async (payload: {
      scannedCode: string;
      member?: Member | null;
      daysRemaining?: number;
      resultStatus: ScanResultStatus;
    }) => {
      const scanId = generateDocId('SCN');
      if (!isCloudMode) {
        const entry: ScanLogRecord = {
          id: scanId,
          scannedCode: payload.scannedCode.slice(0, 100),
          memberId: payload.member?.id || '',
          memberCode: payload.member?.memberCode || '',
          memberName: payload.member?.fullName || '',
          packageName: payload.member?.packageName || '',
          endDate: payload.member?.endDate || '',
          daysRemaining: typeof payload.daysRemaining === 'number' ? Math.round(payload.daysRemaining) : 0,
          resultStatus: payload.resultStatus,
          scannedBy: staffProfile.uid,
          scannedByName: staffProfile.displayName.slice(0, 120),
          scannedAt: Timestamp.now(),
        };
        syncLocalState((prev) => ({
          ...prev,
          scanLogs: [entry, ...prev.scanLogs].slice(0, 300),
        }));
        return;
      }

      try {
        await setDoc(doc(db, 'scanLogs', scanId), {
          scannedCode: payload.scannedCode.slice(0, 100),
          memberId: payload.member?.id || '',
          memberCode: payload.member?.memberCode || '',
          memberName: payload.member?.fullName || '',
          packageName: payload.member?.packageName || '',
          endDate: payload.member?.endDate || '',
          daysRemaining: typeof payload.daysRemaining === 'number' ? Math.round(payload.daysRemaining) : 0,
          resultStatus: payload.resultStatus,
          scannedBy: staffProfile.uid,
          scannedByName: staffProfile.displayName.slice(0, 120),
          scannedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `scanLogs/${scanId}`);
      }
    },
    [isCloudMode, staffProfile, syncLocalState]
  );

  const savePackage = useCallback(
    async (pkg: {
      id?: string;
      name: string;
      durationDays: number;
      price: number;
      description?: string;
      isActive: boolean;
    }) => {
      const pkgId = pkg.id || generateDocId('PKG');

      if (!isCloudMode) {
        const now = Timestamp.now();
        syncLocalState((prev) => {
          const exists = prev.packages.some((p) => p.id === pkgId);
          const nextPackages = exists
            ? prev.packages.map((p) =>
                p.id === pkgId
                  ? {
                      ...p,
                      name: pkg.name.trim().slice(0, 80),
                      durationDays: Math.max(1, Math.round(pkg.durationDays)),
                      price: Math.max(0, Number(pkg.price)),
                      description: (pkg.description || '').trim().slice(0, 300),
                      isActive: Boolean(pkg.isActive),
                      updatedAt: now,
                    }
                  : p
              )
            : [
                ...prev.packages,
                {
                  id: pkgId,
                  name: pkg.name.trim().slice(0, 80),
                  durationDays: Math.max(1, Math.round(pkg.durationDays)),
                  price: Math.max(0, Number(pkg.price)),
                  description: (pkg.description || '').trim().slice(0, 300),
                  isActive: Boolean(pkg.isActive),
                  createdBy: staffProfile.uid,
                  createdAt: now,
                  updatedAt: now,
                },
              ];
          nextPackages.sort((a, b) => a.durationDays - b.durationDays);
          return { ...prev, packages: nextPackages };
        });
        await logActivity(
          pkg.id ? 'Ubah Paket Membership' : 'Tambah Paket Membership',
          'package',
          `${pkg.id ? 'Memperbarui' : 'Menambahkan'} paket ${pkg.name}`,
          pkgId
        );
        return;
      }

      const ref = doc(db, 'packages', pkgId);
      try {
        if (pkg.id) {
          await updateDoc(ref, {
            name: pkg.name.trim().slice(0, 80),
            durationDays: Math.max(1, Math.round(pkg.durationDays)),
            price: Math.max(0, Number(pkg.price)),
            description: (pkg.description || '').trim().slice(0, 300),
            isActive: Boolean(pkg.isActive),
            updatedAt: serverTimestamp(),
          });
          await logActivity('Ubah Paket Membership', 'package', `Memperbarui paket ${pkg.name}`, pkgId);
        } else {
          await setDoc(ref, {
            name: pkg.name.trim().slice(0, 80),
            durationDays: Math.max(1, Math.round(pkg.durationDays)),
            price: Math.max(0, Number(pkg.price)),
            description: (pkg.description || '').trim().slice(0, 300),
            isActive: Boolean(pkg.isActive),
            createdBy: staffProfile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logActivity('Tambah Paket Membership', 'package', `Menambahkan paket ${pkg.name}`, pkgId);
        }
      } catch (err) {
        handleFirestoreError(err, pkg.id ? OperationType.UPDATE : OperationType.CREATE, `packages/${pkgId}`);
      }
    },
    [isCloudMode, staffProfile, syncLocalState, logActivity]
  );

  const deletePackage = useCallback(
    async (pkg: MembershipPackage) => {
      if (!isCloudMode) {
        syncLocalState((prev) => ({
          ...prev,
          packages: prev.packages.filter((p) => p.id !== pkg.id),
        }));
        await logActivity('Hapus Paket Membership', 'package', `Menghapus paket ${pkg.name}`, pkg.id);
        return;
      }

      try {
        await deleteDoc(doc(db, 'packages', pkg.id));
        await logActivity('Hapus Paket Membership', 'package', `Menghapus paket ${pkg.name}`, pkg.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `packages/${pkg.id}`);
      }
    },
    [isCloudMode, syncLocalState, logActivity]
  );

  const saveSettings = useCallback(
    async (next: Omit<GymSettings, 'updatedBy' | 'updatedAt'>) => {
      const cleanPayload = {
        gymName: next.gymName.trim().slice(0, 80),
        tagline: (next.tagline || '').trim().slice(0, 120),
        logoUrl: (next.logoUrl || '').slice(0, BLUEPRINT_LIMITS.PHOTO_MAX),
        address: (next.address || '').trim().slice(0, 300),
        whatsapp: (next.whatsapp || '').trim().slice(0, 30),
        expiringThresholdDays: Math.min(90, Math.max(1, Math.round(next.expiringThresholdDays))),
        enableScanSound: Boolean(next.enableScanSound),
        enableNotifications: Boolean(next.enableNotifications),
        showPhotoOnCard: Boolean(next.showPhotoOnCard ?? true),
        showQrOnCard: Boolean(next.showQrOnCard ?? true),
        showBarcodeOnCard: Boolean(next.showBarcodeOnCard ?? true),
        cardFooterNote: (next.cardFooterNote || '').trim().slice(0, 250),
        printerPaperSize: (next.printerPaperSize || '').trim().slice(0, 40),
        updatedBy: staffProfile.uid,
      };

      if (!isCloudMode) {
        syncLocalState((prev) => ({
          ...prev,
          settings: {
            ...cleanPayload,
            updatedAt: Timestamp.now(),
          },
        }));
        await logActivity('Ubah Pengaturan Aplikasi', 'settings', 'Memperbarui konfigurasi SUNS GYM', 'gym');
        return;
      }

      const ref = doc(db, 'settings', 'gym');
      try {
        const snap = await getDoc(ref);
        const payload = {
          ...cleanPayload,
          updatedAt: serverTimestamp(),
        };
        if (snap.exists()) {
          await updateDoc(ref, payload);
        } else {
          await setDoc(ref, payload);
        }
        await logActivity('Ubah Pengaturan Aplikasi', 'settings', 'Memperbarui konfigurasi SUNS GYM', 'gym');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, 'settings/gym');
      }
    },
    [isCloudMode, staffProfile, syncLocalState, logActivity]
  );

  const inviteStaff = useCallback(
    async (payload: { email: string; displayName: string; role: StaffRole }) => {
      if (!isCloudMode) {
        throw new Error('Hubungkan akun Google Super Admin terlebih dahulu untuk mengundang staf cloud.');
      }
      const emailKey = payload.email.trim().toLowerCase();
      try {
        await setDoc(doc(db, 'adminInvites', emailKey), {
          email: emailKey,
          displayName: payload.displayName.trim().slice(0, 120),
          role: payload.role,
          status: 'pending',
          invitedBy: staffProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await logActivity('Undang Staf Baru', 'admin', `Mengundang ${emailKey} sebagai ${payload.role}`, emailKey);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `adminInvites/${emailKey}`);
      }
    },
    [isCloudMode, staffProfile, logActivity]
  );

  const updateStaffAccount = useCallback(
    async (
      adminId: string,
      payload: { displayName: string; role: StaffRole; status: StaffStatus; phone?: string }
    ) => {
      if (!isCloudMode) return;
      try {
        await updateDoc(doc(db, 'admins', adminId), {
          displayName: payload.displayName.trim().slice(0, 120),
          role: payload.role,
          status: payload.status,
          phone: (payload.phone || '').trim().slice(0, 30),
          updatedAt: serverTimestamp(),
        });
        await logActivity(
          'Ubah Hak Akses Staf',
          'admin',
          `Memperbarui akun ${payload.displayName} (${payload.role} · ${payload.status})`,
          adminId
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `admins/${adminId}`);
      }
    },
    [isCloudMode, logActivity]
  );

  const deleteStaffAccount = useCallback(
    async (admin: AdminUser) => {
      if (!isCloudMode) return;
      try {
        await deleteDoc(doc(db, 'admins', admin.id));
        await logActivity('Hapus Akun Staf', 'admin', `Menghapus staf ${admin.email}`, admin.id);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admins/${admin.id}`);
      }
    },
    [isCloudMode, logActivity]
  );

  const revokeInvite = useCallback(
    async (email: string) => {
      if (!isCloudMode) return;
      try {
        await deleteDoc(doc(db, 'adminInvites', email));
        await logActivity('Batalkan Undangan Staf', 'admin', `Membatalkan undangan untuk ${email}`, email);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `adminInvites/${email}`);
      }
    },
    [isCloudMode, logActivity]
  );

  return (
    <GymDataContext.Provider
      value={{
        members,
        packages,
        transactions,
        renewals,
        scanLogs,
        activityLogs,
        admins,
        adminInvites,
        settings,
        dataLoading,
        registerMember,
        updateMember,
        deleteMember,
        getMemberPrivateIdentity,
        renewMember,
        recordScanLog,
        savePackage,
        deletePackage,
        saveSettings,
        inviteStaff,
        updateStaffAccount,
        deleteStaffAccount,
        revokeInvite,
        logActivity,
      }}
    >
      {children}
    </GymDataContext.Provider>
  );
}

export function useGymData() {
  const ctx = useContext(GymDataContext);
  if (!ctx) throw new Error('useGymData must be used within GymDataProvider');
  return ctx;
}
