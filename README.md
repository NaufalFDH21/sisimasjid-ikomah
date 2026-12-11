# SisiMasjid (Sistem Informasi Masjid) — Masjid Ikomah — UIN Sunan Gunung Djati Bandung

Aplikasi **SisiMasjid (Sistem Informasi Masjid)** untuk Masjid Ikomah — UIN Sunan Gunung Djati Bandung yang menerapkan prinsip **Maqashid Syariah** dan **Digital Amanah**: minimalisasi data pribadi (*Data Minimization*), pemisahan kewenangan antar-pengurus (*Anti-Tajassus* RBAC), enkripsi *End-to-End* (E2EE) sisi klien (*Zero-Knowledge*), serta catatan akses berantai hash SHA-256.

---

## Arsitektur & Fitur Utama

1. **Gerbang Autentikasi Terpisah (`/login` & `/pengurus/login`):**
   - **Portal Jamaah (`/login`):** Khusus peran `JAMAAH` dengan tab **Masuk Akun** dan **Daftar Baru** (hanya alias & password minimal 8 karakter kombinasi huruf dan angka, tanpa NIK/NIM/HP/alamat).
   - **Portal Pengurus & Ustadz (`/pengurus/login`):** Khusus peran internal (`USTADZ`, `SOSIAL_DKM`, `TAKMIR`, `ADMIN_IT`) tanpa registrasi publik, dengan kebijakan password minimal 10 karakter (huruf besar, huruf kecil, dan angka/simbol).
2. **Pembuatan Akun Pengurus *Zero-Knowledge* (`/admin/pengurus`):**
   - Admin IT membuat akun pengurus baru (`USTADZ`, `SOSIAL_DKM`, atau `TAKMIR`) dengan status `PENDING_ACTIVATION` dan password sementara sekali pakai tanpa kunci E2EE.
   - Saat pengurus login pertama kali di `/pengurus/login`, sistem mengarahkan ke layar **Aktivasi Akun & Buat Password Pribadi**, lalu browser membangkitkan pasangan kunci E2EE lokal untuk `USTADZ` dan `SOSIAL_DKM` sehingga Admin IT tidak pernah memiliki kunci dekripsi maupun password aktif mereka.
3. **Layanan Jamaah & Pengurus:**
   - **Beranda Berbasis Peran (`/`):** Jadwal salat harian, agenda kajian + daftar hadir anonim, laporan kas transparan (donatur disamarkan `Muzakki-#XXXX`), serta kartu aksi sesuai peran.
   - **Tanya Ustadz (`/konsultasi`):** Konsultasi syariah/pribadi terenkripsi AES-256-GCM + RSA-OAEP 2048-bit.
   - **Ajukan / Verifikasi Bantuan (`/bantuan-sosial`):** Pengajuan bantuan terenkripsi; setiap pembukaan berkas oleh `SOSIAL_DKM` tercatat otomatis sebagai `READ_ASSISTANCE_FILE` pada Audit Log.
   - **Privasi & Data Saya (`/kedaulatan`):** Riwayat akses data, unduhan salinan JSON, dan hapus akun permanen (*Crypto-Shredding*).
   - **Monitor Enkripsi & Integritas Log (`/admin/inspector`):** Pemantauan *ciphertext* dan keutuhan rantai hash SHA-256 Audit Log khusus `ADMIN_IT`.

---

## Instalasi & Menjalankan Secara Lokal

```powershell
npm.cmd install
npm.cmd run db:setup
npm.cmd run build
npm.cmd run start
```

Atau jalankan server mode pengembangan:

```powershell
npm.cmd run dev
```

Buka `http://localhost:3000` di browser.

---

## Akun Awal Hasil Seeder (`npm run seed`)

Untuk mengisi ulang data awal yang realistis ke PostgreSQL (Neon sesuai `DATABASE_URL`), jalankan:

```powershell
npm.cmd run seed
```

Daftar akun awal yang tersedia untuk pengujian dosen/pengembang (hanya dibuat melalui CLI seeder):

| Portal Login | Username / Alias | Peran (`role`) | Password Awal | Kunci E2EE |
| :--- | :--- | :--- | :--- | :--- |
| `/login` (Jamaah) | `mhs_naufal` | `JAMAAH` | `JamaahIqomah2026` | Aktif |
| `/login` (Jamaah) | `mhs_aisyah` | `JAMAAH` | `JamaahIqomah2026` | Aktif |
| `/pengurus/login` | `ustadz_farhan` | `USTADZ` | `PengurusIqomah#2026` | Aktif |
| `/pengurus/login` | `ustadz_ridwan` | `USTADZ` | `PengurusIqomah#2026` | Aktif |
| `/pengurus/login` | `dkm_sosial` | `SOSIAL_DKM` | `PengurusIqomah#2026` | Aktif |
| `/pengurus/login` | `takmir_iqomah` | `TAKMIR` | `PengurusIqomah#2026` | Non-E2EE |
| `/pengurus/login` | `admin_iqomah` | `ADMIN_IT` | `PengurusIqomah#2026` | Non-E2EE (*Zero-Knowledge*) |

---

## Skrip Pengujian Keamanan & Benchmark IEEE (CLI)

Seluruh pengujian keamanan otomatis dan pengukuran performa kriptografi dijalankan melalui terminal:

1. **Uji Keamanan Backend, RBAC, Validasi Ketat, & Aktivasi Zero-Knowledge:**
   ```powershell
   npm.cmd run test:security
   ```
   *(Pastikan `npm.cmd run build` sudah pernah dijalankan; skrip akan menyalakan server lokal sementara secara otomatis, menguji seluruh skenario pelanggaran RBAC `403`, pemisahan portal `403`, penolakan field `nik`/`nim`/`no_hp`/`alamat` `400`, alur aktivasi pengurus baru, dan integritas rantai SHA-256 Audit Log.)*

2. **Benchmark Kriptografi Web Crypto API (Laporan Ilmiah / IEEE):**
   ```powershell
   npm.cmd run benchmark:crypto
   ```
   *(Mengukur waktu pembangkitan kunci RSA-OAEP 2048-bit, waktu rata-rata enkripsi/dekripsi hibrida AES-256-GCM + RSA-OAEP, serta persentase overhead ukuran payload pada teks 1 KB, 10 KB, dan 100 KB.)*
