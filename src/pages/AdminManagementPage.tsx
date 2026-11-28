import React, { useState } from 'react';
import {
  Activity,
  ExternalLink,
  KeyRound,
  Loader2,
  MailPlus,
  Save,
  Shield,
  Trash2,
  UserCheck,
  UserCog,
} from 'lucide-react';
import type { AdminUser, StaffRole, StaffStatus } from '../types';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { formatTimestampID, roleLabelID } from '../lib/utils';
import { useToast } from '../components/Toast';

export function AdminManagementPage() {
  const {
    staffProfile,
    isCloudMode,
    canManageAdmins,
    updateOwnProfile,
    signInWithGoogle,
    accessDeniedReason,
  } = useAuth();
  const {
    admins,
    adminInvites,
    activityLogs,
    inviteStaff,
    updateStaffAccount,
    deleteStaffAccount,
    revokeInvite,
  } = useGymData();
  const { showToast } = useToast();

  // Personal Profile State
  const [myName, setMyName] = useState(staffProfile?.displayName || '');
  const [myPhone, setMyPhone] = useState(staffProfile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [connectingCloud, setConnectingCloud] = useState(false);

  // Invite Staff State (Super Admin)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('kasir');
  const [inviting, setInviting] = useState(false);

  // Confirm delete staff
  const [confirmDeleteAdmin, setConfirmDeleteAdmin] = useState<AdminUser | null>(null);

  if (!staffProfile) return null;

  const handleSaveOwnProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myName.trim()) {
      showToast('Nama wajib diisi', undefined, 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        displayName: myName,
        phone: myPhone,
        photoUrl: staffProfile.photoUrl,
      });
      showToast('Profil Diperbarui', 'Informasi profil telah disimpan.');
    } catch (err) {
      showToast('Gagal Memperbarui Profil', err instanceof Error ? err.message : 'Kesalahan sistem.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConnectGoogleCloud = async () => {
    setConnectingCloud(true);
    try {
      await signInWithGoogle();
      showToast('Sinkronisasi Cloud Aktif', 'Aplikasi terhubung dengan Firebase Firestore.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Gagal Menghubungkan Google', msg, 'error');
      }
    } finally {
      setConnectingCloud(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    if (!cleanEmail.includes('@') || !inviteName.trim()) {
      showToast('Data Tidak Lengkap', 'Masukkan alamat email Google dan nama staf.', 'error');
      return;
    }
    setInviting(true);
    try {
      await inviteStaff({ email: cleanEmail, displayName: inviteName, role: inviteRole });
      showToast(
        'Undangan Staf Dikirim',
        `${cleanEmail} kini dapat masuk menggunakan Google Sign-In sebagai ${roleLabelID(inviteRole)}.`
      );
      setInviteEmail('');
      setInviteName('');
      setInviteRole('kasir');
    } catch (err) {
      showToast('Gagal Mengundang Staf', err instanceof Error ? err.message : 'Kesalahan sistem.', 'error');
    } finally {
      setInviting(false);
    }
  };

  const handleChangeRoleOrStatus = async (admin: AdminUser, role: StaffRole, status: StaffStatus) => {
    try {
      await updateStaffAccount(admin.id, {
        displayName: admin.displayName,
        role,
        status,
        phone: admin.phone,
      });
      showToast('Hak Akses Diperbarui', `${admin.displayName} sekarang berstatus ${status} (${roleLabelID(role)}).`);
    } catch (err) {
      showToast('Gagal Mengubah Akun', err instanceof Error ? err.message : 'Kesalahan sistem.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#111111]">Manajemen Admin & Profil</h1>
        <p className="text-sm text-zinc-600 mt-0.5">
          Kelola profil operator, sinkronisasi cloud opsional, dan log aktivitas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Own Profile & Cloud Sync Card */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-zinc-200 p-5 space-y-5">
          <div className="flex items-center gap-3 pb-3 border-b border-zinc-200">
            <div className="w-10 h-10 rounded-xl bg-[#111111] text-[#D4AF37] flex items-center justify-center">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-[#111111]">Profil Operator</h2>
              <p className="text-xs text-zinc-500">
                {isCloudMode ? staffProfile.email : 'Penyimpanan Lokal Perangkat'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveOwnProfile} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Nama Tampilan</label>
              <input
                type="text"
                required
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Nomor HP / WhatsApp</label>
              <input
                type="tel"
                value={myPhone}
                onChange={(e) => setMyPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-60 cursor-pointer"
            >
              {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Profil
            </button>
          </form>

          {/* Optional Cloud Sync */}
          {!isCloudMode ? (
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                <Shield className="w-4 h-4 text-[#B59024]" />
                Sinkronisasi Cloud (Opsional)
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Aplikasi berjalan langsung secara lokal. Hubungkan akun Google admin apabila ingin menyinkronkan database antar perangkat melalui Cloud Firestore.
              </p>
              {accessDeniedReason && (
                <p className="text-xs text-red-600">{accessDeniedReason}</p>
              )}
              <button
                type="button"
                onClick={handleConnectGoogleCloud}
                disabled={connectingCloud}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 disabled:opacity-60 cursor-pointer"
              >
                {connectingCloud && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Hubungkan Akun Google Cloud
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                <KeyRound className="w-4 h-4 text-[#B59024]" />
                Keamanan Akun Google
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Sinkronisasi Cloud Firestore aktif. Kelola kata sandi dan verifikasi 2 langkah langsung melalui Akun Google Anda.
              </p>
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9B7A16] hover:underline"
              >
                Buka Keamanan Akun Google
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Super Admin Staff Management */}
        <div className="lg:col-span-7 space-y-6">
          {canManageAdmins && isCloudMode ? (
            <>
              {/* Invite New Staff */}
              <form
                onSubmit={handleInviteSubmit}
                className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4"
              >
                <div className="flex items-center gap-2 border-b border-zinc-200 pb-3">
                  <MailPlus className="w-4 h-4 text-[#B59024]" />
                  <h2 className="font-display font-bold text-base text-[#111111]">
                    Tambah / Undang Staf Baru
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Email Google Staf</label>
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="staf@gmail.com"
                      className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Nama Lengkap</label>
                    <input
                      type="text"
                      required
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="Nama Kasir / Admin"
                      className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Peran (Role)</label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                    >
                      <option value="kasir">Kasir</option>
                      <option value="admin">Admin</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pt-1">
                  <p className="text-[11px] text-zinc-500">
                    Staf cukup login menggunakan email Google yang didaftarkan untuk langsung aktif sesuai perannya.
                  </p>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    {inviting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserCheck className="w-3.5 h-3.5" />}
                    Daftarkan Staf
                  </button>
                </div>
              </form>

              {/* Pending Invites */}
              {adminInvites.filter((i) => i.status === 'pending').length > 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
                  <div className="px-5 py-3 border-b border-zinc-200 bg-zinc-50 text-xs font-bold text-zinc-700">
                    Undangan Menunggu Login Pertama
                  </div>
                  <div className="divide-y divide-zinc-100">
                    {adminInvites
                      .filter((i) => i.status === 'pending')
                      .map((inv) => (
                        <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <p className="font-semibold text-[#111111]">{inv.displayName}</p>
                            <p className="text-zinc-500 font-mono">
                              {inv.email} · {roleLabelID(inv.role)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => revokeInvite(inv.email)}
                            className="text-red-600 font-semibold hover:underline cursor-pointer"
                          >
                            Batalkan
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Registered Staff List */}
              <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-200 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#B59024]" />
                  <h2 className="font-display font-bold text-base text-[#111111]">
                    Daftar Akun Staf Terdaftar ({admins.length})
                  </h2>
                </div>

                <div className="divide-y divide-zinc-100">
                  {admins.map((adm) => {
                    const isSelf = adm.uid === staffProfile.uid;
                    return (
                      <div key={adm.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#111111]">
                            {adm.displayName} {isSelf && <span className="text-xs text-[#9B7A16]">(Anda)</span>}
                          </p>
                          <p className="text-xs text-zinc-500 font-mono">{adm.email}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            disabled={isSelf}
                            value={adm.role}
                            onChange={(e) =>
                              handleChangeRoleOrStatus(adm, e.target.value as StaffRole, adm.status)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs bg-white disabled:opacity-60"
                          >
                            <option value="super_admin">Super Admin</option>
                            <option value="admin">Admin</option>
                            <option value="kasir">Kasir</option>
                          </select>

                          <select
                            disabled={isSelf}
                            value={adm.status}
                            onChange={(e) =>
                              handleChangeRoleOrStatus(adm, adm.role, e.target.value as StaffStatus)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs bg-white disabled:opacity-60"
                          >
                            <option value="active">Aktif</option>
                            <option value="inactive">Nonaktif</option>
                          </select>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdmin(adm)}
                              className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Hapus akun staf"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-2">
              <h2 className="font-display font-bold text-base text-[#111111]">
                {isCloudMode ? 'Ringkasan Hak Akses' : 'Mode Akses Langsung'}
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {isCloudMode ? (
                  <>
                    Anda terhubung sebagai <span className="font-bold text-[#111111]">{roleLabelID(staffProfile.role)}</span>. Penambahan akun staf hanya dapat dilakukan oleh Super Admin.
                  </>
                ) : (
                  'Aplikasi berjalan langsung dengan penyimpanan lokal perangkat. Semua fitur pendaftaran, scan KTP, kartu member, dan laporan aktif sepenuhnya. Hubungkan Akun Google Cloud apabila membutuhkan sinkronisasi antar perangkat.'
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Admin Activity Logs */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#B59024]" />
          <h2 className="font-display font-bold text-base text-[#111111]">Riwayat Aktivitas Admin & Staf</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-white">
              <tr>
                <th className="py-3 px-4 font-semibold">Waktu</th>
                <th className="py-3 px-4 font-semibold">Petugas</th>
                <th className="py-3 px-4 font-semibold">Peran</th>
                <th className="py-3 px-4 font-semibold">Aksi</th>
                <th className="py-3 px-4 font-semibold">Detail Aktivitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {activityLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-zinc-500">
                    Belum ada catatan aktivitas.
                  </td>
                </tr>
              ) : (
                activityLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50">
                    <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                      {formatTimestampID(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#111111]">{log.actorName}</td>
                    <td className="py-2.5 px-4">{roleLabelID(log.actorRole)}</td>
                    <td className="py-2.5 px-4 font-semibold">{log.action}</td>
                    <td className="py-2.5 px-4 text-zinc-600">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Staff Confirmation */}
      {confirmDeleteAdmin && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-[#111111]">Hapus Akses Staf</h3>
            <p className="text-sm text-zinc-600">
              Apakah Anda yakin ingin menghapus akses staf untuk{' '}
              <span className="font-bold text-[#111111]">{confirmDeleteAdmin.displayName}</span> (
              {confirmDeleteAdmin.email})?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteAdmin(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteStaffAccount(confirmDeleteAdmin);
                  showToast('Akun Staf Dihapus', `${confirmDeleteAdmin.email} telah dicabut aksesnya.`);
                  setConfirmDeleteAdmin(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Hapus Akses
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
