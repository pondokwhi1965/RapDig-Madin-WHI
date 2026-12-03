# Panduan Migrasi Cloud (Fase 2) & Produksi Vercel + MySQL (Fase 3)

Aplikasi **Rapdig (Rapor Digital)** dibangun dengan pola **Repository / Data Adapter Pattern** (`IDataRepository`). Seluruh komponen UI dan logika bisnis tidak bergantung pada mekanisme penyimpanan tertentu.

## Fase 1 — Standalone Mode (Aktif Saat Ini)
- **Adapter:** `src/repositories/LocalRepository.ts` (`VITE_DATA_ADAPTER=local`).
- **Penyimpanan:** `localStorage` (kunci `rapdig_whi_db_v1`) + `IndexedDB` (`rapdig_whi_assets_v1` untuk aset gambar Kop, Logo, Footer).

## Fase 2 — Sinkronisasi Cloud (Firebase Firestore)
1. Pasang `firebase` SDK dan siapkan project Firebase.
2. Buat 15 *root collection* yang dipetakan 1:1 dengan entitas Blueprint §4.2:
   - `institutions`, `academic_periods`, `users`, `teachers`, `classes`, `homeroom_teachers`, `students`, `subjects`, `exam_settings`, `subject_grades`, `student_report_records`, `report_status_masters`, `qr_signers`, `layout_settings`, `activity_logs`.
3. Buat indeks komposit `(period_id, class_id)` pada `subject_grades`, `student_report_records`, dan `homeroom_teachers`.
4. Implementasikan metode `IDataRepository` di `src/repositories/CloudRepository.ts` dan aktifkan `VITE_DATA_ADAPTER=cloud`.

## Fase 3 — Deployment Vercel & Migrasi MySQL
1. **Deploy Frontend ke Vercel:**
   - File `vercel.json` sudah disiapkan agar seluruh rute SPA (`/ttd/:slug`, `/login`, `/admin/*`) diarahkan ke `index.html`.
   - Build command: `npm run build`, Output directory: `dist`.
2. **Migrasi Database MySQL:**
   - Jalankan skema DDL siap pakai pada `database/schema.sql` ke server MySQL ekosistem **MyWHI**.
   - Hubungkan `MySQLApiRepository` (implementasi `IDataRepository`) ke API backend (Next.js Route Handlers / Express + Prisma/Drizzle ORM) yang membaca 15 tabel tersebut.
