# Rapdig (Rapor Digital) — Madin PP. Wahyu Hidayatul Islam (MyWHI)

Aplikasi Pengolahan Nilai & Portal Rapor Madrasah Diniyah (Madin) Pondok Pesantren Wahyu Hidayatul Islam.

## Status Pengembangan

- **Tahap 1 (Selesai):** Pondasi proyek (React + TypeScript + Tailwind CSS), `LocalRepository` (LocalStorage + IndexedDB), autentikasi `/login` & RBAC (`SUPER_ADMIN` vs `ADMIN_CLASS`), Dashboard Admin, Manajemen Pengguna, dan seluruh modul **Master Data** (Lembaga, Periode, Guru, Kelas/Rombel, Mapel/Kitab, Wali Kelas, serta Master Santri + validasi ketat MyWHI + Impor/Ekspor Excel/CSV).
- **Tahap 2 (Selesai):** Manajemen Akademik & Pengaturan Ujian (komponen ujian dinamis, rumus rata-rata/bobot %, rentang predikat), Input Nilai per Kelas (manual + ekspor/impor 1 mapel & multi-mapel), Aspek Nilai Target seragam semua kelas, Catatan Wali Kelas, dan Keputusan Kenaikan Kelas/Kelulusan (khusus Semester 2).
- **Tahap 3 (Selesai):** Pengolahan Rapor (Matriks Rekap Nilai, Progres Pengisian & Filter Belum Lengkap, Validasi Kelayakan Rapor), Layout Setting lengkap (Upload Kop/Logo/Footer di IndexedDB, Kertas A4/F4 & Margin, Penandatangan QR kustom + halaman validasi `/ttd/:slug`, Kustomisasi Kolom Identitas Santri & Susunan Aspek Nilai Target).
- **Tahap 4 (Selesai):** Manajemen Status Tayang Rapor (CRUD status kustom, penerapan massal & individu, kontrol tampil Leger), Kirim WA Link Rapor (individu & antrean massal), Mesin Cetak & PDF Paket (`Cover`, `Identitas`, `Lembar Nilai mulai Semester 1`, `Buku Rapor Lengkap`), serta Portal Publik Wali Santri (`/`) + deep link WA + **Lihat Leger Satu Kelas** dengan sorotan baris santri.
- **Tahap 5 (Selesai):** Log Aktivitas (Audit Trail) pada menu Pengguna & Log, Backup & Restore JSON per kategori (`MASTER_DATA`, `GRADES_AND_TARGETS`, `SYSTEM_SETTINGS`) maupun lengkap, serta kesiapan migrasi Cloud (Fase 2 Firebase Firestore & Fase 3 Vercel `vercel.json` + MySQL DDL `database/schema.sql`).
- **Tahap 6 (Selesai):** Verifikasi akhir Acceptance Criteria PRD §8 melalui uji integrasi otomatis (`src/__tests__/acceptanceCriteria.test.ts`, total 16 unit/integration test lulus) serta build produksi TypeScript & Vite.

## Cara Menjalankan di Mac

1. Instal dependensi (jika belum):
   ```bash
   npm install
   ```
2. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
3. Buka browser dan akses URL lokal yang tampil (umumnya `http://localhost:5173`).

## Kredensial Login Admin Awal (Fase 1)

- **URL Login:** `/login`
- **Username:** `admin`
- **Password:** `admin123`

> **Penting:** Segera ubah atau reset password akun `admin` melalui menu **Pengaturan Sistem → Pengguna & Log** setelah login pertama.

## Pengujian Unit

```bash
npm test
```
