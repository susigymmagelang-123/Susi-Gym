import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../lib/utils';
import type { AdminUser, StaffRole } from '../types';

const LOCAL_PROFILE_KEY = 'suns_gym_local_operator_v1';

const DEFAULT_OPERATOR_PROFILE: AdminUser = {
  id: 'local_operator',
  uid: 'local_operator',
  email: 'admin@sunsgym.id',
  displayName: 'SUNS GYM',
  role: 'super_admin',
  status: 'active',
  phone: '085113744538',
  photoUrl: '',
};

function loadLocalOperatorProfile(): AdminUser {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return DEFAULT_OPERATOR_PROFILE;
    const parsed = JSON.parse(raw) as Partial<AdminUser>;
    return {
      ...DEFAULT_OPERATOR_PROFILE,
      displayName: parsed.displayName?.trim() || DEFAULT_OPERATOR_PROFILE.displayName,
      phone: parsed.phone ?? DEFAULT_OPERATOR_PROFILE.phone,
      photoUrl: parsed.photoUrl ?? DEFAULT_OPERATOR_PROFILE.photoUrl,
    };
  } catch {
    return DEFAULT_OPERATOR_PROFILE;
  }
}

interface AuthContextValue {
  firebaseUser: User | null;
  staffProfile: AdminUser;
  isCloudMode: boolean;
  authReady: boolean;
  isOffline: boolean;
  accessDeniedReason: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateOwnProfile: (payload: { displayName: string; phone?: string; photoUrl?: string }) => Promise<void>;
  canManageAdmins: boolean;
  canManageSettings: boolean;
  canManagePackages: boolean;
  canDeleteMember: boolean;
  canViewPrivateKtp: boolean;
  isRole: (roles: StaffRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<AdminUser | null>(null);
  const [localProfile, setLocalProfile] = useState<AdminUser>(() => loadLocalOperatorProfile());
  const [authReady, setAuthReady] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null);

  useEffect(() => {
    testFirestoreConnection().then((ok) => {
      if (!ok) setIsOffline(true);
    });
  }, []);

  useEffect(() => {
    let unsubStaffDoc: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubStaffDoc) {
        unsubStaffDoc();
        unsubStaffDoc = null;
      }

      setFirebaseUser(user);
      setAccessDeniedReason(null);

      if (!user) {
        setCloudProfile(null);
        setAuthReady(true);
        return;
      }

      const emailLower = (user.email || '').trim().toLowerCase();
      if (!user.emailVerified) {
        setCloudProfile(null);
        setAccessDeniedReason('Email akun Google Anda belum terverifikasi.');
        setAuthReady(true);
        return;
      }

      const adminDocRef = doc(db, 'admins', user.uid);
      try {
        const snap = await getDoc(adminDocRef);

        if (!snap.exists()) {
          if (emailLower === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
            await setDoc(adminDocRef, {
              uid: user.uid,
              email: emailLower,
              displayName: (user.displayName || 'Super Admin SUNS GYM').slice(0, 120),
              role: 'super_admin',
              status: 'active',
              phone: '',
              photoUrl: (user.photoURL || '').slice(0, 2000),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            const inviteRef = doc(db, 'adminInvites', emailLower);
            const inviteSnap = await getDoc(inviteRef);

            if (inviteSnap.exists() && inviteSnap.data()?.status === 'pending') {
              const inviteData = inviteSnap.data();
              await setDoc(adminDocRef, {
                uid: user.uid,
                email: emailLower,
                displayName: (user.displayName || inviteData.displayName || 'Staf SUNS GYM').slice(0, 120),
                role: inviteData.role,
                status: 'active',
                phone: '',
                photoUrl: (user.photoURL || '').slice(0, 2000),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              await updateDoc(inviteRef, {
                status: 'claimed',
                updatedAt: serverTimestamp(),
              });
            } else {
              setCloudProfile(null);
              setAccessDeniedReason(
                `Email "${emailLower}" belum terdaftar sebagai staf resmi SUNS GYM. Hubungi Super Admin untuk mengundang email Anda.`
              );
              setAuthReady(true);
              return;
            }
          }
        }

        unsubStaffDoc = onSnapshot(
          adminDocRef,
          (docSnap) => {
            if (!docSnap.exists()) {
              setCloudProfile(null);
              setAccessDeniedReason('Profil staf tidak ditemukan.');
            } else {
              const data = docSnap.data();
              const profile: AdminUser = {
                id: docSnap.id,
                uid: data.uid,
                email: data.email,
                displayName: data.displayName,
                role: data.role,
                status: data.status,
                phone: data.phone || '',
                photoUrl: data.photoUrl || '',
                createdAt: data.createdAt,
                updatedAt: data.updatedAt,
              };
              if (profile.status !== 'active') {
                setCloudProfile(null);
                setAccessDeniedReason('Akun staf Anda sedang dinonaktifkan oleh Super Admin.');
              } else {
                setCloudProfile(profile);
                setAccessDeniedReason(null);
              }
            }
            setAuthReady(true);
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, `admins/${user.uid}`);
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Missing or insufficient permissions')) {
          setCloudProfile(null);
          setAccessDeniedReason(
            `Email "${emailLower}" tidak memiliki izin akses cloud SUNS GYM.`
          );
          setAuthReady(true);
        } else {
          handleFirestoreError(err, OperationType.GET, `admins/${user.uid}`);
        }
      }
    });

    return () => {
      unsubAuth();
      if (unsubStaffDoc) unsubStaffDoc();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAccessDeniedReason(null);
    await signInWithPopup(auth, googleProvider);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setCloudProfile(null);
    setAccessDeniedReason(null);
  }, []);

  const isCloudMode = Boolean(cloudProfile && cloudProfile.status === 'active');
  const staffProfile = cloudProfile && cloudProfile.status === 'active' ? cloudProfile : localProfile;

  const updateOwnProfile = useCallback(
    async (payload: { displayName: string; phone?: string; photoUrl?: string }) => {
      if (!isCloudMode) {
        const next: AdminUser = {
          ...localProfile,
          displayName: payload.displayName.trim().slice(0, 120) || DEFAULT_OPERATOR_PROFILE.displayName,
          phone: (payload.phone || '').trim().slice(0, 30),
          photoUrl: (payload.photoUrl || '').trim().slice(0, 2000),
        };
        setLocalProfile(next);
        try {
          localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return;
      }

      const ref = doc(db, 'admins', staffProfile.uid);
      try {
        await updateDoc(ref, {
          displayName: payload.displayName.trim().slice(0, 120),
          phone: (payload.phone || '').trim().slice(0, 30),
          photoUrl: (payload.photoUrl || '').trim().slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `admins/${staffProfile.uid}`);
      }
    },
    [isCloudMode, localProfile, staffProfile.uid]
  );

  const isRole = useCallback(
    (roles: StaffRole[]) => {
      return roles.includes(staffProfile.role);
    },
    [staffProfile.role]
  );

  const canManageAdmins = isRole(['super_admin']);
  const canManageSettings = isRole(['super_admin']);
  const canManagePackages = isRole(['super_admin', 'admin']);
  const canDeleteMember = isRole(['super_admin', 'admin']);
  const canViewPrivateKtp = isRole(['super_admin', 'admin']);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        staffProfile,
        isCloudMode,
        authReady,
        isOffline,
        accessDeniedReason,
        signInWithGoogle,
        logout,
        updateOwnProfile,
        canManageAdmins,
        canManageSettings,
        canManagePackages,
        canDeleteMember,
        canViewPrivateKtp,
        isRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
