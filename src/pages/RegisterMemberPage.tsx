import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Loader2,
  Save,
  ScanLine,
  Upload,
  User,
  X,
} from 'lucide-react';
import type {
  AppPage,
  GenderType,
  KtpOcrResult,
  Member,
  MembershipStatus,
  PaymentMethod,
  PaymentStatus,
} from '../types';
import { useGymData } from '../context/GymDataContext';
import {
  addDaysISO,
  compressImageToDataUrl,
  fileToDataUrl,
  formatDateID,
  formatRupiah,
  generateMemberCode,
  isValidNik16,
  todayISO,
} from '../lib/utils';
import { useAndroidBackModal } from '../context/BackNavigationContext';
import { KtpScannerModal } from '../components/KtpScannerModal';
import { MemberCardGraphic } from '../components/MemberCardGraphic';
import { useToast } from '../components/Toast';

interface RegisterMemberPageProps {
  editingMember?: Member | null;
  onCancelEdit?: () => void;
  onNavigate: (page: AppPage) => void;
}

export function RegisterMemberPage({
  editingMember,
  onCancelEdit,
  onNavigate,
}: RegisterMemberPageProps) {
  const { members, packages, settings, registerMember, updateMember, getMemberPrivateIdentity, logActivity } =
    useGymData();
  const { showToast } = useToast();

  const activePackages = packages.filter((p) => p.isActive);
  const isEditing = Boolean(editingMember);

  const [scanKtpOpen, setScanKtpOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [createdMember, setCreatedMember] = useState<Member | null>(null);

  useAndroidBackModal(Boolean(createdMember), 'modal_created_card', () => setCreatedMember(null));

  // Form State A: Personal Data
  const [fullName, setFullName] = useState('');
  const [nik, setNik] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<GenderType>('Laki-laki');
  const [address, setAddress] = useState('');
  const [rtRw, setRtRw] = useState('');
  const [kelurahan, setKelurahan] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState('');

  // Form State B: Membership Data
  const [registrationDate, setRegistrationDate] = useState(todayISO());
  const [packageId, setPackageId] = useState('');
  const [packageName, setPackageName] = useState('');
  const [durationDays, setDurationDays] = useState(30);
  const [packagePrice, setPackagePrice] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [startDate, setStartDate] = useState(todayISO());
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Lunas');
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus>('active');

  const previewMemberCode = editingMember ? editingMember.memberCode : generateMemberCode(members);
  const totalPaid = Math.max(0, packagePrice - discount);
  const endDate = addDaysISO(startDate, durationDays);

  // Populate when editing or selecting default package
  useEffect(() => {
    if (editingMember) {
      setFullName(editingMember.fullName);
      setBirthPlace(editingMember.birthPlace || '');
      setBirthDate(editingMember.birthDate || '');
      setGender(editingMember.gender);
      setAddress(editingMember.address || '');
      setRtRw(editingMember.rtRw || '');
      setKelurahan(editingMember.kelurahan || '');
      setKecamatan(editingMember.kecamatan || '');
      setCity(editingMember.city || '');
      setProvince(editingMember.province || '');
      setPhone(editingMember.phone);
      setEmail(editingMember.email || '');
      setPhotoUrl(editingMember.photoUrl || '');
      setRegistrationDate(editingMember.registrationDate);
      setPackageId(editingMember.packageId);
      setPackageName(editingMember.packageName);
      setDurationDays(editingMember.durationDays);
      setPackagePrice(editingMember.packagePrice);
      setDiscount(editingMember.discount);
      setPaymentMethod(editingMember.paymentMethod);
      setStartDate(editingMember.startDate);
      setPaymentStatus(editingMember.paymentStatus);
      setMembershipStatus(editingMember.membershipStatus);

      getMemberPrivateIdentity(editingMember.id)
        .then((priv) => {
          if (priv) {
            setNik(priv.nik || '');
            setKtpPhotoUrl(priv.ktpPhotoUrl || '');
          }
        })
        .catch(() => {});
    } else if (!packageId && activePackages.length > 0) {
      const def = activePackages.find((p) => p.name.toLowerCase().includes('bulanan')) || activePackages[0];
      setPackageId(def.id);
      setPackageName(def.name);
      setDurationDays(def.durationDays);
      setPackagePrice(def.price);
    }
  }, [editingMember, activePackages.length]);

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await fileToDataUrl(file);
      const compressed = await compressImageToDataUrl(raw, 360, 360, 0.8);
      setPhotoUrl(compressed);
    } catch {
      showToast('Gagal mengunggah foto', 'Format gambar tidak didukung.', 'error');
    }
  };

  const handlePackageSelect = (id: string) => {
    const found = packages.find((p) => p.id === id);
    if (!found) return;
    setPackageId(found.id);
    setPackageName(found.name);
    setDurationDays(found.durationDays);
    setPackagePrice(found.price);
  };

  const handleApplyKtpOcr = (res: KtpOcrResult, croppedKtp: string, portraitDataUrl?: string) => {
    const cleanNik = res.nik ? res.nik.replace(/\D/g, '').slice(0, 16) : '';
    if (cleanNik) setNik(cleanNik);
    if (res.fullName) setFullName(res.fullName);
    if (res.birthPlace) setBirthPlace(res.birthPlace);
    if (res.birthDate) setBirthDate(res.birthDate);
    if (res.gender) setGender(res.gender);
    if (res.address) setAddress(res.address);
    if (res.rtRw) setRtRw(res.rtRw);
    if (res.kelurahan) setKelurahan(res.kelurahan);
    if (res.kecamatan) setKecamatan(res.kecamatan);
    if (res.city) setCity(res.city);
    if (res.province) setProvince(res.province);
    if (croppedKtp) setKtpPhotoUrl(croppedKtp);
    if (portraitDataUrl && !photoUrl) setPhotoUrl(portraitDataUrl);

    if (cleanNik && cleanNik.length !== 16) {
      showToast(
        'Data KTP Diekstrak (Cek NIK)',
        `Data berhasil masuk ke formulir, namun NIK terbaca ${cleanNik.length} digit. Mohon lengkapi menjadi 16 digit.`,
        'warning'
      );
    } else {
      showToast('Data KTP Berhasil Diekstrak', 'Isi dokumen KTP otomatis dimasukkan ke Data Pribadi Anggota.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (fullName.trim().length < 2) {
      showToast('Validasi Gagal', 'Nama lengkap member wajib diisi minimal 2 huruf.', 'error');
      return;
    }
    if (!isEditing && !isValidNik16(nik)) {
      showToast('NIK Tidak Valid', 'NIK wajib terdiri dari tepat 16 digit angka.', 'error');
      return;
    }
    if (nik && !isValidNik16(nik)) {
      showToast('NIK Tidak Valid', 'Jika diisi, NIK harus tepat 16 digit angka.', 'error');
      return;
    }
    if (phone.trim().length < 6) {
      showToast('Nomor HP Tidak Valid', 'Masukkan nomor HP / WhatsApp yang aktif.', 'error');
      return;
    }
    if (!packageId) {
      showToast('Paket Belum Dipilih', 'Pilih paket membership terlebih dahulu.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingMember) {
        await updateMember(editingMember.id, {
          fullName,
          nik: nik || undefined,
          ktpPhotoUrl: ktpPhotoUrl || undefined,
          birthPlace,
          birthDate,
          gender,
          address,
          rtRw,
          kelurahan,
          kecamatan,
          city,
          province,
          phone,
          email,
          photoUrl,
          packageId,
          packageName,
          durationDays,
          packagePrice,
          discount,
          totalPaid,
          paymentMethod,
          startDate,
          endDate,
          paymentStatus,
          membershipStatus,
        });
        showToast('Perubahan Disimpan', `Data member ${fullName} berhasil diperbarui.`);
        if (onCancelEdit) onCancelEdit();
        onNavigate('members');
      } else {
        const newMember = await registerMember({
          fullName,
          nik,
          birthPlace,
          birthDate,
          gender,
          address,
          rtRw,
          kelurahan,
          kecamatan,
          city,
          province,
          phone,
          email,
          photoUrl,
          ktpPhotoUrl,
          registrationDate,
          packageId,
          packageName,
          durationDays,
          packagePrice,
          discount,
          totalPaid,
          paymentMethod,
          startDate,
          endDate,
          paymentStatus,
          membershipStatus,
        });
        setCreatedMember(newMember);
        showToast('Pendaftaran Berhasil', `Kartu member ${newMember.memberCode} telah dibuat otomatis.`);
      }
    } catch (err) {
      showToast('Gagal Menyimpan Data', err instanceof Error ? err.message : 'Terjadi kesalahan sistem.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetFormForNext = () => {
    setCreatedMember(null);
    setFullName('');
    setNik('');
    setBirthPlace('');
    setBirthDate('');
    setAddress('');
    setRtRw('');
    setKelurahan('');
    setKecamatan('');
    setCity('');
    setProvince('');
    setPhone('');
    setEmail('');
    setPhotoUrl('');
    setKtpPhotoUrl('');
    setDiscount(0);
    setRegistrationDate(todayISO());
    setStartDate(todayISO());
  };

  return (
    <div className="space-y-6">
      {/* Header + Prominent SCAN KTP Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#111111]">
            {isEditing ? `Edit Data Member · ${editingMember?.memberCode}` : 'Pendaftaran Member Baru'}
          </h1>
          <p className="text-sm text-zinc-600 mt-0.5">
            Gunakan Scan KTP otomatis untuk mengisi data identitas lebih cepat dan akurat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEditing && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-4 py-2.5 rounded-xl border border-zinc-300 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Batal Edit
            </button>
          )}
          <button
            type="button"
            onClick={() => setScanKtpOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-sm font-bold hover:bg-zinc-900 shadow-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <ScanLine className="w-4 h-4" />
            Scan KTP Kamera
          </button>
        </div>
      </div>

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left & Center: Data Pribadi */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
            <h2 className="font-display font-bold text-base text-[#111111]">Data Pribadi Anggota</h2>
            <span className="font-mono text-xs font-bold text-[#9B7A16] tabular-nums">
              {previewMemberCode}
            </span>
          </div>

          {/* Photo Member Upload / Camera */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-zinc-50 border border-zinc-200">
            <div className="w-20 h-20 rounded-xl overflow-hidden border border-zinc-300 bg-white flex items-center justify-center shrink-0">
              {photoUrl ? (
                <img src={photoUrl} alt="Foto Member" className="w-full h-full object-cover" />
              ) : (
                <User className="w-8 h-8 text-zinc-400" />
              )}
            </div>
            <div className="space-y-2 flex-1">
              <p className="text-xs font-semibold text-[#111111]">Foto Member</p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScanKtpOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#D4AF37]" />
                  Ambil Foto & Ekstrak KTP
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Unggah Foto
                  <input type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
                </label>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="px-2.5 py-1.5 text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Hapus Foto
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Nama Lengkap <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Sesuai e-KTP"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                NIK (16 Digit) {!isEditing && <span className="text-red-500">*</span>}
              </label>
              <input
                type="text"
                maxLength={16}
                required={!isEditing}
                value={nik}
                onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
                placeholder="3371xxxxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
              <p className="text-[11px] text-zinc-500 mt-1">{nik.length}/16 digit</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Nomor HP / WhatsApp <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Tempat Lahir</label>
              <input
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                placeholder="Kota Magelang"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Tanggal Lahir</label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Jenis Kelamin <span className="text-red-500">*</span>
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Email (Opsional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@contoh.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Alamat Lengkap</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jalan, Nomor Rumah, Dusun/Perumahan"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">RT / RW</label>
              <input
                type="text"
                value={rtRw}
                onChange={(e) => setRtRw(e.target.value)}
                placeholder="001/002"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm font-mono focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Kelurahan / Desa</label>
              <input
                type="text"
                value={kelurahan}
                onChange={(e) => setKelurahan(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Kecamatan</label>
              <input
                type="text"
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Kota / Kabupaten</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Provinsi</label>
              <input
                type="text"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {ktpPhotoUrl && (
              <div className="sm:col-span-2 p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center gap-3">
                <img src={ktpPhotoUrl} alt="Foto KTP" className="w-24 h-14 object-cover rounded-lg border" />
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-[#111111]">Lampiran Foto KTP</p>
                </div>
                <button
                  type="button"
                  onClick={() => setKtpPhotoUrl('')}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Data Keanggotaan & Pembayaran */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-4">
          <div className="border-b border-zinc-200 pb-3">
            <h2 className="font-display font-bold text-base text-[#111111]">Data Keanggotaan</h2>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Tanggal Pendaftaran</label>
              <input
                type="date"
                value={registrationDate}
                onChange={(e) => setRegistrationDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-sm focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Paket Membership <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={packageId}
                onChange={(e) => handlePackageSelect(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="">Pilih Paket...</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.durationDays} hari) — {formatRupiah(p.price)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Durasi (Hari)</label>
                <input
                  type="number"
                  min={1}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Harga Paket (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={packagePrice}
                  onChange={(e) => setPackagePrice(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Diskon (Rp, Opsional)</label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-[#111111] text-white flex items-center justify-between">
              <span className="text-xs text-zinc-300 font-medium">Total Pembayaran</span>
              <span className="font-mono font-bold text-lg text-[#D4AF37] tabular-nums">
                {formatRupiah(totalPaid)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Metode Bayar</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                >
                  <option value="Tunai">Tunai</option>
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Kartu Debit/Kredit">Kartu Debit/Kredit</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Status Bayar</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
                >
                  <option value="Lunas">Lunas</option>
                  <option value="DP">DP</option>
                  <option value="Belum Lunas">Belum Lunas</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Tanggal Mulai Aktif</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Tanggal Berakhir</label>
                <input
                  type="text"
                  readOnly
                  value={formatDateID(endDate)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-sm font-semibold text-[#111111] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Status Keanggotaan</label>
              <select
                value={membershipStatus}
                onChange={(e) => setMembershipStatus(e.target.value as MembershipStatus)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm bg-white"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Tidak Aktif / Beku</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#D4AF37] text-[#111111] font-bold text-sm hover:bg-[#E5C158] transition-colors disabled:opacity-60 cursor-pointer shadow-sm"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menyimpan ke Database...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isEditing ? 'Simpan Perubahan Member' : 'Simpan & Buat Kartu Member'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* KTP OCR Scanner Modal */}
      <KtpScannerModal
        isOpen={scanKtpOpen}
        onClose={() => setScanKtpOpen(false)}
        onApplyOcr={handleApplyKtpOcr}
      />

      {/* Automatic Generated Membership Card Modal after Save */}
      {createdMember && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl my-auto">
            <div className="bg-[#111111] text-white px-6 py-4 flex items-center justify-between border-b border-[#D4AF37]/30 no-print">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#D4AF37]" />
                <div>
                  <h2 className="font-display font-bold text-lg">Pendaftaran Berhasil & Kartu Dibuat!</h2>
                  <p className="text-xs text-zinc-400">
                    {createdMember.fullName} · ID {createdMember.memberCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedMember(null)}
                className="p-2 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <MemberCardGraphic
                member={createdMember}
                settings={settings}
                onReprintLogged={async (m) => {
                  await logActivity('Cetak Ulang Kartu Member', 'member', `Mencetak kartu ${m.memberCode}`, m.id);
                }}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-200 no-print">
                <button
                  type="button"
                  onClick={() => onNavigate('members')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-300 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  Lihat Daftar Member
                </button>
                <button
                  type="button"
                  onClick={resetFormForNext}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#111111] text-xs font-bold hover:bg-[#E5C158] cursor-pointer"
                >
                  Daftarkan Member Berikutnya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
