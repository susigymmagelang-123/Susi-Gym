import React, { useEffect, useState } from 'react';
import {
  Bell,
  CreditCard,
  DatabaseBackup,
  Loader2,
  Package,
  Pencil,
  Plus,
  Printer,
  Save,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { MembershipPackage } from '../types';
import { useAuth } from '../context/AuthContext';
import { useGymData } from '../context/GymDataContext';
import { compressImageToDataUrl, DEFAULT_LOGO_PATH, fileToDataUrl, formatRupiah, todayISO } from '../lib/utils';
import { playScanSound } from '../lib/sound';
import { useToast } from '../components/Toast';

export function SettingsPage() {
  const { canManageSettings, canManagePackages } = useAuth();
  const {
    settings,
    packages,
    members,
    transactions,
    renewals,
    scanLogs,
    saveSettings,
    savePackage,
    deletePackage,
  } = useGymData();
  const { showToast } = useToast();

  // Gym Settings Form
  const [gymName, setGymName] = useState(settings.gymName);
  const [tagline, setTagline] = useState(settings.tagline || '');
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || DEFAULT_LOGO_PATH);
  const [address, setAddress] = useState(settings.address || '');
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp || '');
  const [expiringThresholdDays, setExpiringThresholdDays] = useState(settings.expiringThresholdDays);
  const [enableScanSound, setEnableScanSound] = useState(settings.enableScanSound);
  const [enableNotifications, setEnableNotifications] = useState(settings.enableNotifications);
  const [showPhotoOnCard, setShowPhotoOnCard] = useState(settings.showPhotoOnCard ?? true);
  const [showQrOnCard, setShowQrOnCard] = useState(settings.showQrOnCard ?? true);
  const [showBarcodeOnCard, setShowBarcodeOnCard] = useState(settings.showBarcodeOnCard ?? true);
  const [cardFooterNote, setCardFooterNote] = useState(settings.cardFooterNote || '');
  const [printerPaperSize, setPrinterPaperSize] = useState(
    settings.printerPaperSize || 'ID-1 (85.60 x 53.98 mm)'
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Package Modal / Form State
  const [pkgEditing, setPkgEditing] = useState<MembershipPackage | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgDays, setPkgDays] = useState(30);
  const [pkgPrice, setPkgPrice] = useState(250000);
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgActive, setPkgActive] = useState(true);
  const [savingPkg, setSavingPkg] = useState(false);
  const [confirmDeletePkg, setConfirmDeletePkg] = useState<MembershipPackage | null>(null);

  useEffect(() => {
    setGymName(settings.gymName);
    setTagline(settings.tagline || '');
    setLogoUrl(settings.logoUrl || DEFAULT_LOGO_PATH);
    setAddress(settings.address || '');
    setWhatsapp(settings.whatsapp || '');
    setExpiringThresholdDays(settings.expiringThresholdDays);
    setEnableScanSound(settings.enableScanSound);
    setEnableNotifications(settings.enableNotifications);
    setShowPhotoOnCard(settings.showPhotoOnCard ?? true);
    setShowQrOnCard(settings.showQrOnCard ?? true);
    setShowBarcodeOnCard(settings.showBarcodeOnCard ?? true);
    setCardFooterNote(settings.cardFooterNote || '');
    setPrinterPaperSize(settings.printerPaperSize || 'ID-1 (85.60 x 53.98 mm)');
  }, [settings]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await fileToDataUrl(file);
      const compressed = await compressImageToDataUrl(raw, 400, 400, 0.85);
      setLogoUrl(compressed);
    } catch {
      showToast('Gagal Memuat Logo', 'Gunakan format gambar JPG atau PNG.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSettings) {
      showToast('Hanya Super Admin', 'Pengaturan global hanya dapat diubah oleh Super Admin.', 'warning');
      return;
    }
    setSavingSettings(true);
    try {
      await saveSettings({
        gymName,
        tagline,
        logoUrl,
        address,
        whatsapp,
        expiringThresholdDays,
        enableScanSound,
        enableNotifications,
        showPhotoOnCard,
        showQrOnCard,
        showBarcodeOnCard,
        cardFooterNote,
        printerPaperSize,
      });
      showToast('Pengaturan Disimpan', 'Konfigurasi SUNS GYM berhasil diperbarui.');
    } catch (err) {
      showToast('Gagal Menyimpan Pengaturan', err instanceof Error ? err.message : 'Kesalahan sistem.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleEditPackage = (pkg: MembershipPackage) => {
    setPkgEditing(pkg);
    setPkgName(pkg.name);
    setPkgDays(pkg.durationDays);
    setPkgPrice(pkg.price);
    setPkgDesc(pkg.description || '');
    setPkgActive(pkg.isActive);
  };

  const resetPackageForm = () => {
    setPkgEditing(null);
    setPkgName('');
    setPkgDays(30);
    setPkgPrice(250000);
    setPkgDesc('');
    setPkgActive(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) return;
    setSavingPkg(true);
    try {
      await savePackage({
        id: pkgEditing?.id,
        name: pkgName,
        durationDays: pkgDays,
        price: pkgPrice,
        description: pkgDesc,
        isActive: pkgActive,
      });
      showToast(
        pkgEditing ? 'Paket Diperbarui' : 'Paket Ditambahkan',
        `Paket "${pkgName}" (${pkgDays} hari) telah disimpan.`
      );
      resetPackageForm();
    } catch (err) {
      showToast('Gagal Menyimpan Paket', err instanceof Error ? err.message : 'Kesalahan sistem.', 'error');
    } finally {
      setSavingPkg(false);
    }
  };

  const handleBackupDatabase = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      gym: settings,
      packages,
      members,
      transactions,
      renewals,
      scanLogs,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SUNS-GYM-Backup-${todayISO()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Backup Database Berhasil', 'File cadangan JSON telah diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#111111]">Pengaturan Aplikasi & Paket</h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            Konfigurasi identitas gym, daftar paket membership, desain kartu, suara scan, printer, dan backup data.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBackupDatabase}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-bold hover:bg-zinc-900 cursor-pointer whitespace-nowrap"
        >
          <DatabaseBackup className="w-4 h-4" />
          Unduh Backup Database (JSON)
        </button>
      </div>

      {/* Package Management (Admin & Super Admin) */}
      {canManagePackages && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-zinc-200 pb-3">
            <Package className="w-4 h-4 text-[#B59024]" />
            <h2 className="font-display font-bold text-base text-[#111111]">
              Pengaturan Paket Membership ({packages.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Package Form */}
            <form onSubmit={handleSavePackage} className="lg:col-span-5 p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                {pkgEditing ? `Edit Paket: ${pkgEditing.name}` : 'Tambah Paket Baru'}
              </h3>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Nama Paket</label>
                <input
                  type="text"
                  required
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  placeholder="Misal: Bulanan VIP"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Durasi (Hari)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pkgDays}
                    onChange={(e) => setPkgDays(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pkgPrice}
                    onChange={(e) => setPkgPrice(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={pkgDesc}
                  onChange={(e) => setPkgDesc(e.target.value)}
                  placeholder="Keterangan fasilitas paket..."
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkgActive}
                  onChange={(e) => setPkgActive(e.target.checked)}
                  className="rounded border-zinc-300"
                />
                Paket aktif ditampilkan pada formulir pendaftaran
              </label>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingPkg}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer"
                >
                  {savingPkg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  {pkgEditing ? 'Simpan Perubahan' : 'Tambah Paket'}
                </button>
                {pkgEditing && (
                  <button
                    type="button"
                    onClick={resetPackageForm}
                    className="px-3 py-2 rounded-xl border border-zinc-300 bg-white text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            {/* Packages List */}
            <div className="lg:col-span-7 border border-zinc-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#111111] text-white">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Nama Paket</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Durasi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Harga</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {packages.map((p) => (
                    <tr key={p.id} className="hover:bg-zinc-50">
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-[#111111]">{p.name}</p>
                        {p.description && <p className="text-[11px] text-zinc-500">{p.description}</p>}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.durationDays} hr</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                        {formatRupiah(p.price)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`font-semibold ${p.isActive ? 'text-emerald-700' : 'text-zinc-400'}`}>
                          {p.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditPackage(p)}
                            className="p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 cursor-pointer"
                            title="Ubah paket"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePkg(p)}
                            className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Hapus paket"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Global Gym, Card, Sound, Notification, and Printer Settings */}
      <form onSubmit={handleSaveSettings} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Identitas Gym */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-display font-bold text-base text-[#111111] border-b border-zinc-200 pb-3">
            Identitas & Kontak Gym
          </h2>

          <div className="flex items-center gap-4">
            <img
              src={logoUrl || DEFAULT_LOGO_PATH}
              alt="Logo Gym"
              className="w-16 h-16 rounded-xl object-cover border border-[#D4AF37]/50 bg-black shrink-0"
            />
            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 text-xs font-semibold hover:bg-zinc-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Ganti Logo Gym
                <input type="file" accept="image/*" onChange={handleUploadLogo} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => setLogoUrl(DEFAULT_LOGO_PATH)}
                className="block text-[11px] text-zinc-500 hover:underline cursor-pointer"
              >
                Gunakan logo bawaan SUNS GYM
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Nama Gym</label>
            <input
              type="text"
              required
              disabled={!canManageSettings}
              value={gymName}
              onChange={(e) => setGymName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm disabled:bg-zinc-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Tagline</label>
            <input
              type="text"
              disabled={!canManageSettings}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm disabled:bg-zinc-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Alamat Lengkap Gym</label>
            <textarea
              rows={2}
              disabled={!canManageSettings}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm disabled:bg-zinc-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Nomor WhatsApp Resmi</label>
            <input
              type="text"
              disabled={!canManageSettings}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-zinc-300 text-sm font-mono disabled:bg-zinc-50"
            />
          </div>
        </div>

        {/* Kartu Member, Notifikasi, Suara & Printer */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-5">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-base text-[#111111] border-b border-zinc-200 pb-3 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#B59024]" />
              Pengaturan Kartu Member & Printer
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={showPhotoOnCard}
                  onChange={(e) => setShowPhotoOnCard(e.target.checked)}
                />
                Tampilkan Foto
              </label>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={showBarcodeOnCard}
                  onChange={(e) => setShowBarcodeOnCard(e.target.checked)}
                />
                Barcode Code 128
              </label>
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={showQrOnCard}
                  onChange={(e) => setShowQrOnCard(e.target.checked)}
                />
                QR Code
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Catatan Kaki Kartu Member</label>
              <input
                type="text"
                disabled={!canManageSettings}
                value={cardFooterNote}
                onChange={(e) => setCardFooterNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm disabled:bg-zinc-50"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 mb-1">
                <Printer className="w-3.5 h-3.5" />
                Ukuran Cetak Kartu Default
              </label>
              <select
                disabled={!canManageSettings}
                value={printerPaperSize}
                onChange={(e) => setPrinterPaperSize(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white disabled:bg-zinc-50"
              >
                <option value="ID-1 (85.60 x 53.98 mm)">Kartu Standar ID-1 (85,60 × 53,98 mm)</option>
                <option value="A4 Potong Manual">Kertas A4 (Potong Manual)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-zinc-200">
            <h2 className="font-display font-bold text-base text-[#111111] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#B59024]" />
              Notifikasi & Suara Scan
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Batas Peringatan Segera Habis (Hari)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  disabled={!canManageSettings}
                  value={expiringThresholdDays}
                  onChange={(e) => setExpiringThresholdDays(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono disabled:bg-zinc-50"
                />
              </div>

              <div className="space-y-2 pt-5 text-xs">
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageSettings}
                    checked={enableNotifications}
                    onChange={(e) => setEnableNotifications(e.target.checked)}
                  />
                  Aktifkan notifikasi sistem
                </label>
                <label className="flex items-center gap-2 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageSettings}
                    checked={enableScanSound}
                    onChange={(e) => setEnableScanSound(e.target.checked)}
                  />
                  Aktifkan suara hasil scan kartu
                </label>
              </div>
            </div>

            {/* Sound Tester */}
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
              <p className="text-[11px] font-semibold text-zinc-600 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#B59024]" />
                Uji Coba 4 Nada Notifikasi Scan:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Aktif (Sukses)', status: 'AKTIF' as const },
                  { label: 'Hampir Habis (Peringatan)', status: 'AKAN_HABIS' as const },
                  { label: 'Kedaluwarsa (Gagal)', status: 'KEDALUWARSA' as const },
                  { label: 'Tidak Ditemukan (Error)', status: 'TIDAK_DITEMUKAN' as const },
                ].map((s) => (
                  <button
                    key={s.status}
                    type="button"
                    onClick={() => playScanSound(s.status, true)}
                    className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-[11px] font-semibold hover:bg-zinc-100 cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {canManageSettings ? (
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] text-[#111111] font-bold text-sm hover:bg-[#E5C158] disabled:opacity-60 cursor-pointer"
            >
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Seluruh Pengaturan
            </button>
          ) : (
            <p className="text-xs text-zinc-500 text-center">
              Hanya Super Admin yang dapat menyimpan perubahan pengaturan global.
            </p>
          )}
        </div>
      </form>

      {/* Delete Package Confirmation */}
      {confirmDeletePkg && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display font-bold text-lg text-[#111111]">Hapus Paket Membership</h3>
            <p className="text-sm text-zinc-600">
              Yakin ingin menghapus paket <span className="font-bold text-[#111111]">{confirmDeletePkg.name}</span>? Member lama yang sudah menggunakan paket ini tidak akan terpengaruh.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeletePkg(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deletePackage(confirmDeletePkg);
                  showToast('Paket Dihapus', `Paket ${confirmDeletePkg.name} telah dihapus.`);
                  setConfirmDeletePkg(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Ya, Hapus Paket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
