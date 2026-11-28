# Spesifikasi Keamanan Firestore — SUNS GYM

## 1. Invarian Data
1. Seluruh dokumen hanya dapat diakses oleh staf terverifikasi (`email_verified == true`) yang terdaftar aktif di `/admins/{uid}` atau merupakan Super Admin awal (`susigymmagelang@gmail.com`).
2. Tidak ada pengguna luar yang dapat mempromosikan dirinya sendiri menjadi `super_admin`, `admin`, atau `kasir`. Klaim akun dari `/adminInvites/{email}` wajib cocok persis dengan `request.auth.token.email` dan peran yang ditetapkan oleh Super Admin.
3. NIK lengkap (16 digit) dan foto KTP diisolasi di subkoleksi `/members/{memberId}/private/ktp` dan hanya dapat dibaca/diubah oleh `admin` atau `super_admin`, sementara dokumen publik internal `/members/{memberId}` hanya menyimpan `nikMasked`.
4. Field imutabel (`createdAt`, `createdBy`, `processedBy`, `scannedBy`, `actorUid`) tidak pernah boleh diubah setelah pembuatan, dan seluruh timestamp sistem wajib sama dengan `request.time`.
5. Setiap koleksi menolak field bayangan (ghost fields) melalui `keys().hasAll(...) && keys().hasOnly(...)` pada `create` serta `affectedKeys().hasOnly(...)` pada `update`.

## 2. The "Dirty Dozen" Payloads (12 Uji Penolakan)
1. **Unauthenticated Member Read**: Klien tanpa sesi auth mencoba membaca `/members`. -> `PERMISSION_DENIED`
2. **Unverified Email Staff Spoof**: Token dengan `email_verified: false` mencoba menulis `/members`. -> `PERMISSION_DENIED`
3. **Self-Role Escalation**: Kasir mencoba memperbarui `/admins/{uid}` untuk mengubah `role` menjadi `'super_admin'`. -> `PERMISSION_DENIED`
4. **Unauthorized Invite Claim**: Pengguna biasa mencoba membuat `/admins/{uid}` tanpa dokumen `/adminInvites/{email}`. -> `PERMISSION_DENIED`
5. **Ghost Field Injection (Member)**: Pengirim menambahkan field `isBypassed: true` pada `create` `/members/{id}`. -> `PERMISSION_DENIED`
6. **ID Poisoning**: Penyerang mengirim ID dokumen sepanjang 300 karakter dengan karakter ilegal (`../../etc`). -> `PERMISSION_DENIED`
7. **Timestamp Forgery**: Penyerang mengirim `createdAt` mundur 1 tahun alih-alih `request.time`. -> `PERMISSION_DENIED`
8. **Invalid NIK Format**: Penyerang mengirim `nik: "12345"` (<16 digit) pada `/members/{id}/private/ktp`. -> `PERMISSION_DENIED`
9. **Kasir Reading Private KTP**: Pengguna berperan `kasir` mencoba melakukan `get` pada `/members/{id}/private/ktp`. -> `PERMISSION_DENIED`
10. **Kasir Deleting Member**: Pengguna berperan `kasir` mencoba melakukan `delete` pada `/members/{id}`. -> `PERMISSION_DENIED`
11. **Transaction Author Spoofing**: Staf mengirim `processedBy` dengan UID staf lain pada `/transactions/{id}`. -> `PERMISSION_DENIED`
12. **Immortal Field Mutation**: Admin mencoba mengubah `createdAt` atau `createdBy` saat `update` `/members/{id}`. -> `PERMISSION_DENIED`
