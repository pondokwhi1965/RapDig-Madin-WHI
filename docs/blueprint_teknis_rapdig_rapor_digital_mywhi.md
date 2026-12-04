# TECHNICAL BLUEPRINT & SYSTEM ARCHITECTURE

## Rapdig (Rapor Digital) — Aplikasi Pengolahan Nilai & Portal Rapor Madrasah Diniyah (Madin)

### Pondok Pesantren Wahyu Hidayatul Islam (Ekosistem MyWHI)

## 1. Tujuan & Ruang Lingkup Blueprint

Dokumen **Technical Blueprint** ini merupakan pendamping teknis resmi dari `PRD_Rapor_Madin_MyWHI.md` untuk pengembangan **Rapdig (Rapor Digital)**. Dokumen ini merinci arsitektur perangkat lunak, struktur direktori, pemodelan basis data lintas-platform (*Standalone LocalStorage/IndexedDB* $\rightarrow$ *Firebase Firestore* $\rightarrow$ *MySQL*), algoritma perhitungan nilai & validasi, mekanisme QR Code penandatangan digital, arsitektur cetak PDF berbasis paket, serta rancangan *phased implementation* untuk pembangunan aplikasi.

## 2. Arsitektur Sistem & Evolusi Bertahap (3 Fase)

Untuk menjamin kemudahan pengujian mandiri di tahap awal sekaligus kesiapan skala produksi dan integrasi ekosistem **MyWHI**, **Rapdig (Rapor Digital)** dibangun menggunakan pola **Repository / Data Adapter Pattern**. Antarmuka pengguna (UI) dan logika bisnis tidak pernah berinteraksi langsung dengan API penyimpanan tertentu, melainkan melalui lapisan abstraksi `StorageAdapter`.

```
+-----------------------------------------------------------------------+
|                        PRESENTATION LAYER (UI)                        |
|  - Portal Publik (/) & Leger Kelas      - Validasi QR (/ttd/:slug)    |
|  - Login Admin (/login)                 - Panel Admin (/admin/*)      |
|  - Print Engine (Cover, Identitas, Lembar Nilai Semester 1+)          |
+-----------------------------------+-----------------------------------+
                                    |
+-----------------------------------v-----------------------------------+
|                     DOMAIN & BUSINESS LOGIC LAYER                     |
|  - Validation Engine (NIS 8d, NIK/KK 16d, WA 10+d, Auto-Uppercase)    |
|  - Grade Calculator (Rata-rata / Bobot % UH, Musyafahah, Kitabah)     |
|  - Predicate Mapper & Class Ranker (Leger Kelas & Highlight Santri)   |
|  - Excel/CSV Import-Export Parser (1 Mapel / Multi-Mapel)             |
|  - WhatsApp Deep-Link Generator & QR Signer Slug Resolver             |
+-----------------------------------+-----------------------------------+
                                    |
+-----------------------------------v-----------------------------------+
|                     DATA ACCESS LAYER (ADAPTERS)                      |
|  Interface: IDataRepository (CRUD, Batch Import, Backup/Restore)      |
+-----------------+---------------------------------+-------------------+
                  |                                 |
        [FASE 1: STANDALONE]              [FASE 2: CLOUD SYNC]
        LocalStorage + IndexedDB          Firebase Firestore SDK
        (Aset Kop/Logo/Footer)            (Multi-device Real-time)
                  |                                 |
                  +----------------+----------------+
                                   |
                         [FASE 3: PRODUCTION]
                    Vercel Hosting + REST/Prisma API
                            MySQL Database

```

### Rincian Fase Migrasi Infrastruktur

1. **Fase 1 — Standalone Mode (Tanpa Firebase Auth / Admin SDK):**

   * Seluruh data terstruktur disimpan di `localStorage` dengan skema JSON terversi (`rapdig_whi_db_v1`), sedangkan aset gambar berukuran besar (**Kop, Logo, Footer**) disimpan di `IndexedDB` (atau Base64 terkompresi) agar tidak melebihi kuota `localStorage`.

   * Autentikasi admin (`/login`) menggunakan kredensial akun admin yang tersimpan di tabel `users` lokal (dengan *hashing* SHA-256) dan sesi disimpan di `sessionStorage`.

2. **Fase 2 — Cloud Synchronization (Firebase Firestore):**

   * Mengaktifkan `FirestoreRepository` tanpa mengubah komponen UI. Koleksi Firestore dipetakan 1:1 dengan entitas pada Blueprint ini.

3. **Fase 3 — Deployment Vercel & Migrasi MySQL:**

   * *Frontend* **Rapdig** di-*deploy* ke **Vercel**. Untuk integrasi penuh ke database pusat pesantren berbasis **MySQL**, lapisan `MySQLApiRepository` terhubung ke endpoint API (Next.js Route Handlers / Node.js + Prisma/Drizzle ORM) menggunakan skema DDL MySQL yang telah disiapkan di **Bagian 4** dokumen ini.

## 3. Struktur Rute (Routing) & Peta Direktori Aplikasi

### 3.1 Struktur Rute URL

| Rute URL | Akses | Komponen / Halaman | Keterangan | 
| ----- | ----- | ----- | ----- | 
| `/` | Publik | `PublicPortalPage` | **Halaman Utama Rapdig.** Form Cek Rapor (`Pilih Kelas` $\rightarrow$ `Pilih Santri` $\rightarrow$ `Input NIS 8-digit`), mendukung query `?kelas=...&nis=...` dari link WA, tampilan rapor `TERBIT`, unduh PDF, tombol **Lihat Leger Satu Kelas**, dan kartu status kustom. | 
| `/ttd/:slug` | Publik | `QrVerificationPage` | Halaman validasi tanda tangan digital saat QR Code pada rapor dipindai (misal `/ttd/kepala-madin`, `/ttd/kepala-pondok`, `/ttd/sekretaris`). | 
| `/login` | Publik (Guest) | `AdminLoginPage` | Halaman login khusus **Super Admin** dan **Admin Kelas** untuk masuk ke panel kontrol Rapdig. | 
| `/admin` | Protected | `AdminDashboardPage` | Ringkasan statistik, grafik nilai, progres input per kelas, dan status terbit rapor. | 
| `/admin/master/lembaga` | Super Admin | `InstitutionMasterPage` | Profil Madin PP. Wahyu Hidayatul Islam & Yayasan (SK Kemenkumham). | 
| `/admin/master/periode` | Super Admin | `AcademicPeriodPage` | Manajemen Tahun Pelajaran & Semester (`Semester 1` / `Semester 2`) dalam satu menu. | 
| `/admin/master/guru` | Super Admin | `TeacherMasterPage` | CRUD Data Guru/Pengampu (Auto-Uppercase). | 
| `/admin/master/santri` | Super Admin | `StudentMasterPage` | CRUD Data Santri lengkap standar MyWHI + Impor/Ekspor Excel/CSV. | 
| `/admin/master/kelas` | Super Admin | `ClassMasterPage` | CRUD Data Kelas & Rombel + pratinjau anggota kelas. | 
| `/admin/master/mapel` | Super Admin | `SubjectMasterPage` | Pemetaan Kelas + Mapel + Kitab + Pengampu + Urutan Tampil. | 
| `/admin/master/wali-kelas` | Super Admin | `HomeroomMasterPage` | Pemetaan Wali Kelas dengan sakelar `Aktif / Nonaktif`. | 
| `/admin/akademik/ujian` | Super Admin | `ExamConfigPage` | Pengaturan komponen ujian (`UH1–UH3`, `Musyafahah`, `Kitabah`), rumus nilai akhir (rata-rata / bobot %), dan rentang predikat otomatis. | 
| `/admin/input-nilai/:classId` | Admin / Admin Kelas | `ClassGradeInputPage` | Submenu dinamis per kelas: Tab **Nilai Mapel & Ujian** (Manual + Impor/Ekspor 1/Multi-Mapel), **Aspek Target** (wajib semua kelas), **Catatan Wali Kelas**, dan **Kenaikan/Kelulusan** *(khusus Semester 2)*. | 
| `/admin/pengolahan/rekap` | Admin / Admin Kelas | `GradeRecapPage` | Matriks rekap nilai per kelas & mapel + indikator progres pengisian belum selesai. | 
| `/admin/pengolahan/validasi` | Admin / Admin Kelas | `ReportValidationPage` | Pemeriksaan kelayakan & validasi data rapor sebelum rilis. | 
| `/admin/rilis-cetak` | Admin / Admin Kelas | `ReleasePrintWaPage` | Pengaturan status tayang rapor (massal/individu), kirim WA link rapor, dan cetak/unduh PDF paket (**Cover**, **Identitas**, **Lembar Nilai Smt 1+**). | 
| `/admin/pengaturan/layout` | Super Admin | `LayoutSettingPage` | Upload Kop/Logo/Footer, Manajemen QR Signer & slug kustom, kustomisasi kolom Identitas Santri, dan susunan Aspek Nilai Target. | 
| `/admin/pengaturan/pengguna` | Super Admin | `UserManagementPage` | Manajemen akun Super Admin & Admin Kelas (penugasan kelas binaan) + Log Aktivitas. | 
| `/admin/pengaturan/backup` | Super Admin | `BackupRestorePage` | Ekspor & Restore JSON per kategori data. | 

### 3.2 Struktur Direktori Proyek (React + TypeScript + Tailwind CSS)

```
src/
├── types/                  # Definisi interface TypeScript (Student, ExamConfig, Grade, dll.)
├── constants/              # Data bawaan (Kelas bawaan, Status Rapor default, Identitas WHI & Rapdig)
├── utils/
│   ├── validators.ts       # Validasi NIS 8d, NIK/KK 16d, NISN 10d, WA 10+d, Auto-Uppercase
│   ├── gradeCalculator.ts  # Mesin hitung nilai akhir (Rata-rata / Bobot %), Predikat, Peringkat
│   ├── excelHelper.ts      # Parser Impor & Generator Ekspor XLSX/CSV (Santri & Nilai Multi-Mapel)
│   └── whatsappHelper.ts   # Pembentuk format pesan WA & Deep Link Rapdig santri
├── repositories/
│   ├── IDataRepository.ts  # Kontrak interface database
│   ├── LocalRepository.ts  # Implementasi Fase 1 (LocalStorage + IndexedDB)
│   └── CloudRepository.ts  # Stub/Implementasi siap pakai Fase 2 (Firebase) & Fase 3 (MySQL API)
├── context/
│   ├── AuthContext.tsx     # State sesi login Admin & RBAC (Super Admin vs Admin Kelas)
│   └── AppDataContext.tsx  # State global reaktif & auto-sync ke repository
├── components/
│   ├── layout/             # AdminSidebar (dengan submenu kelas dinamis), AdminHeader, PublicHeader
│   ├── print/
│   │   ├── PrintCover.tsx          # Template Halaman 1: Cover Rapor Resmi WHI
│   │   ├── PrintIdentity.tsx       # Template Halaman 2: Identitas Peserta Didik Dinamis
│   │   ├── PrintTranscript.tsx     # Template Halaman 3+: Lembar Nilai (Mulai Semester 1) + QR
│   │   └── QrSignerBlock.tsx       # Komponen render QR Code & identitas penandatangan
│   └── shared/             # Modal Leger Kelas, Badge Status Validasi, Upload Dropzone Gambar
└── pages/
    ├── public/             # PublicPortalPage, QrVerificationPage, AdminLoginPage
    └── admin/              # Seluruh halaman modul A–H

```

## 4. Pemodelan Basis Data (Skema Dual-Ready: Firestore & MySQL)

Seluruh tabel/koleksi menggunakan `id` unik (`UUID` / string) dan penanda waktu (`created_at`, `updated_at`) agar migrasi dari JSON/Firestore ke **MySQL** berjalan mulus tanpa perubahan struktur logika.

### 4.1 Skema Relasional MySQL (DDL Siap Migrasi)

```
-- 1. IDENTITAS LEMBAGA & YAYASAN
CREATE TABLE institutions (
    id VARCHAR(36) PRIMARY KEY,
    foundation_name VARCHAR(150) NOT NULL,
    foundation_sk VARCHAR(150) NOT NULL,
    school_name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    footer_signature_text VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. TAHUN PELAJARAN & SEMESTER (DIGABUNG)
CREATE TABLE academic_periods (
    id VARCHAR(36) PRIMARY KEY,
    academic_year VARCHAR(20) NOT NULL,          -- Contoh: '2025/2026'
    semester ENUM('1', '2') NOT NULL,            -- '1' atau '2'
    exam_title_label VARCHAR(100) NOT NULL,      -- Contoh: 'PENILAIAN AKHIR SEMESTER GANJIL'
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. PENGGUNA ADMIN & ADMIN KELAS
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,             -- Wajib KAPITAL
    role ENUM('SUPER_ADMIN', 'ADMIN_CLASS') NOT NULL,
    assigned_class_ids JSON NULL,                -- Array class_id untuk ADMIN_CLASS
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. DATA GURU / PENGAMPU
CREATE TABLE teachers (
    id VARCHAR(36) PRIMARY KEY,
    teacher_code VARCHAR(30) NULL,
    full_name VARCHAR(150) NOT NULL,             -- Wajib KAPITAL
    phone VARCHAR(20) NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. DATA KELAS (MENYATU DENGAN ROMBONGAN BELAJAR)
CREATE TABLE classes (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,                  -- Contoh: '1 Tsanawiyah Putri', '3 Aliyah A'
    level_group VARCHAR(50) NOT NULL,            -- 'TSANAWIYAH' / 'ALIYAH'
    grade_number INT NOT NULL,                   -- 1, 2, atau 3
    is_final_grade BOOLEAN DEFAULT FALSE,        -- TRUE untuk kelas 3 (untuk Kelulusan Smt 2)
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE
);

-- 6. DATA WALI KELAS (OPSIONAL AKTIF/NONAKTIF)
CREATE TABLE homeroom_teachers (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    teacher_id VARCHAR(36) NOT NULL,
    period_id VARCHAR(36) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
);

-- 7. DATA SISWA / SANTRI (STANDAR MYWHI + IDENTITAS LENGKAP)
CREATE TABLE students (
    id VARCHAR(36) PRIMARY KEY,
    e_id VARCHAR(50) NULL,
    nis VARCHAR(8) UNIQUE NOT NULL,              -- Wajib 8 digit
    nik VARCHAR(16) NULL,                        -- 16 digit
    kk_number VARCHAR(16) NULL,                  -- 16 digit
    nisn VARCHAR(10) NULL,                       -- 10 digit (kondisional)
    full_name VARCHAR(150) NOT NULL,             -- Wajib KAPITAL
    gender ENUM('L', 'P') NOT NULL,
    birth_place VARCHAR(100) NULL,
    birth_date DATE NULL,
    child_order INT NULL,
    siblings_count INT NULL,
    entry_date DATE NULL,
    previous_school VARCHAR(150) NULL,
    -- Alamat Terstruktur
    address_street VARCHAR(200) NULL,
    address_rt VARCHAR(5) NULL,
    address_rw VARCHAR(5) NULL,
    address_village VARCHAR(100) NULL,
    address_district VARCHAR(100) NULL,
    address_city VARCHAR(100) NULL,
    address_province VARCHAR(100) NULL,
    address_postal_code VARCHAR(10) NULL,
    -- Orang Tua & Wali
    father_name VARCHAR(150) NULL,               -- Wajib KAPITAL
    mother_name VARCHAR(150) NULL,               -- Wajib KAPITAL
    guardian_name VARCHAR(150) NULL,             -- Wajib KAPITAL (opsional)
    guardian_wa VARCHAR(20) NULL,                -- Opsional sementara; min 10 digit jika diisi
    -- Akademik & Status
    class_id VARCHAR(36) NOT NULL,
    active_status ENUM('AKTIF', 'MUTASI', 'LULUS') DEFAULT 'AKTIF',
    validation_status ENUM('VALID', 'RESIDU') DEFAULT 'RESIDU',
    document_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id)
);

-- 8. DATA MATA PELAJARAN & KITAB PER KELAS
CREATE TABLE subjects (
    id VARCHAR(36) PRIMARY KEY,
    class_id VARCHAR(36) NOT NULL,
    subject_name VARCHAR(120) NOT NULL,          -- Contoh: 'Akhlak', 'I''lal'
    kitab_name VARCHAR(120) NULL,                -- Contoh: 'Alala', 'Birul Walidain'
    teacher_id VARCHAR(36) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
);

-- 9. PENGATURAN KOMPONEN UJIAN & SKEMA PERHITUNGAN
CREATE TABLE exam_settings (
    id VARCHAR(36) PRIMARY KEY,
    period_id VARCHAR(36) NOT NULL,
    calculation_mode ENUM('AVERAGE', 'WEIGHTED') NOT NULL DEFAULT 'AVERAGE',
    components JSON NOT NULL,                    -- [{code:'MUSYAFAHAH', label:'Musyafahah', weight:50, active:true}, ...]
    predicate_rules JSON NOT NULL,               -- [{min:90, max:100, grade:'A', desc:'Sangat Baik'}, ...]
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 10. NILAI UJIAN & NILAI AKHIR MATA PELAJARAN
CREATE TABLE subject_grades (
    id VARCHAR(36) PRIMARY KEY,
    period_id VARCHAR(36) NOT NULL,
    class_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    subject_id VARCHAR(36) NOT NULL,
    component_scores JSON NOT NULL,              -- {"UH1": 85, "MUSYAFAHAH": 90, "KITABAH": 88}
    final_score DECIMAL(5,2) NULL,               -- Hasil olahan komponen ujian
    predicate VARCHAR(5) NULL,                   -- 'A', 'B', 'C', 'D'
    description VARCHAR(150) NULL,               -- Keterangan otomatis
    updated_by VARCHAR(36) NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_subject_period (period_id, student_id, subject_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- 11. ASPEK NILAI TARGET, CATATAN WALI KELAS, KEPUTUSAN & STATUS RAPOR
CREATE TABLE student_report_records (
    id VARCHAR(36) PRIMARY KEY,
    period_id VARCHAR(36) NOT NULL,
    class_id VARCHAR(36) NOT NULL,
    student_id VARCHAR(36) NOT NULL,
    -- Aspek Nilai Target (Wajib Semua Kelas)
    target_kitab_status VARCHAR(50) NULL,        -- Misal: 'LENGKAP' / 'BELUM LENGKAP'
    target_kitab_note TEXT NULL,                 -- Rincian kitab yang sudah/belum lengkap
    target_hafalan_progress VARCHAR(100) NULL,
    target_hafalan_note TEXT NULL,
    target_security_has_violation BOOLEAN DEFAULT FALSE,
    target_security_resolved BOOLEAN DEFAULT TRUE,
    target_security_note TEXT NULL,              -- Catatan pelanggaran & denda
    target_attendance_sakit INT DEFAULT 0,
    target_attendance_izin INT DEFAULT 0,
    target_attendance_alpa INT DEFAULT 0,
    target_discipline_note TEXT NULL,            -- Kedisiplinan & ketertiban
    -- Catatan & Keputusan Semester 2
    homeroom_note TEXT NULL,
    promotion_decision VARCHAR(100) NULL,        -- 'NAIK KE KELAS ...' / 'TINGGAL' / 'LULUS' / 'BELUM LULUS'
    -- Pengolahan & Publikasi
    is_validated BOOLEAN DEFAULT FALSE,
    release_status_code VARCHAR(50) DEFAULT 'TERBIT',
    wa_sent_at TIMESTAMP NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_report_student_period (period_id, student_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- 12. MASTER STATUS TAYANG RAPOR (KUSTOMISASI ADMIN)
CREATE TABLE report_status_masters (
    code VARCHAR(50) PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    message_body TEXT NOT NULL,
    action_instruction TEXT NULL,
    is_published BOOLEAN DEFAULT FALSE,          -- TRUE hanya untuk 'TERBIT'
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE
);

-- 13. PENANDATANGAN DIGITAL QR CODE (CUSTOM VALIDATION LINK)
CREATE TABLE qr_signers (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,             -- Wajib KAPITAL
    position_title VARCHAR(120) NOT NULL,        -- 'KEPALA MADRASAH DINIYAH', 'KEPALA PONDOK', 'SEKRETARIS'
    identity_number VARCHAR(50) NULL,            -- NIY / Kode Identitas
    custom_slug VARCHAR(80) UNIQUE NOT NULL,     -- Menghasilkan rute /ttd/{custom_slug}
    show_on_identity_page BOOLEAN DEFAULT FALSE,
    show_on_transcript_page BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE
);

-- 14. LAYOUT SETTING & ASET VISUAL
CREATE TABLE layout_settings (
    id VARCHAR(36) PRIMARY KEY,
    kop_image_ref VARCHAR(255) NULL,             -- Referensi IndexedDB / URL Storage
    logo_image_ref VARCHAR(255) NULL,
    footer_image_ref VARCHAR(255) NULL,
    footer_placement JSON NOT NULL,              -- {cover: true, identity: true, transcript: true, portal: true}
    paper_size ENUM('A4', 'F4') DEFAULT 'A4',
    show_class_ledger_in_portal BOOLEAN DEFAULT TRUE,
    identity_fields_config JSON NOT NULL,        -- Urutan & visibilitas field Data Santri di halaman Identitas
    target_aspects_config JSON NOT NULL          -- Urutan & label komponen Aspek Nilai Target
);

-- 15. LOG AKTIVITAS (AUDIT TRAIL)
CREATE TABLE activity_logs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NULL,
    actor_name VARCHAR(150) NOT NULL,
    action_type VARCHAR(50) NOT NULL,            -- 'LOGIN', 'UPDATE_GRADE', 'IMPORT_GRADE', 'RELEASE_STATUS', dll.
    description TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

```

### 4.2 Pemetaan Koleksi Firebase Firestore (Fase 2)

Pada Fase 2, setiap tabel di atas dipetakan langsung menjadi koleksi akar (*root collection*) di Firestore dengan nama identik (`institutions`, `academic_periods`, `users`, `teachers`, `classes`, `homeroom_teachers`, `students`, `subjects`, `exam_settings`, `subject_grades`, `student_report_records`, `report_status_masters`, `qr_signers`, `layout_settings`, `activity_logs`), dilengkapi indeks komposit pada `(period_id, class_id)` untuk mempercepat pemuatan halaman input nilai dan rekap kelas.

## 5. Algoritma Inti & Logika Bisnis

### 5.1 Algoritma Validasi Data Santri (`validators.ts`)

Setiap kali entri santri dibuat, diedit, atau diimpor:

1. **Normalisasi String:** Seluruh field nama (`full_name`, `father_name`, `mother_name`, `guardian_name`) otomatis diubah dengan `.trim().toUpperCase()`.

2. **Validasi Identitas Wajib & Format Digit:**

   * `nis`: Wajib ada, tepat 8 digit angka (`/^\d{8}$/`), dan unik di database.

   * `nik` & `kk_number`: Jika diisi, wajib tepat 16 digit angka (`/^\d{16}$/`).

   * `nisn`: Jika diisi, wajib tepat 10 digit angka (`/^\d{10}$/`).

   * `guardian_wa`: **Opsional sementara**. Jika kosong $\rightarrow$ lolos simpan (`null`). Jika diisi $\rightarrow$ bersihkan karakter non-digit, konversi awalan `08` menjadi `628`, dan validasi panjang `10–15` digit.

3. **Penentuan Otomatis `validation_status`:**

   * Jika `nis` valid (8 digit) **DAN** `full_name` tidak kosong **DAN** `nik` valid (16 digit) **DAN** `kk_number` valid (16 digit) **DAN** `birth_place`, `birth_date`, `father_name`, `mother_name` terisi $\rightarrow$ `VALID`.

   * Selain itu $\rightarrow$ `RESIDU` (tetap tersimpan, namun ditandai dengan lencana peringatan agar mudah dilengkapi admin).

### 5.2 Algoritma Pengolahan Nilai Ujian & Predikat (`gradeCalculator.ts`)

1. **Input Komponen Ujian:** Mengambil konfigurasi `exam_settings` aktif pada `period_id` berjalan (misal komponen aktif: `UH1`, `UH2`, `MUSYAFAHAH`, `KITABAH`).

2. **Perhitungan `final_score`:**

   * Filter komponen aktif yang memiliki nilai numerik valid (`0 <= score <= 100`).

   * **Jika `calculation_mode === 'AVERAGE'`:**
     

     $$
     \text{final\_score} = \text{round}\left(\frac{\sum \text{score}_i}{\text{jumlah komponen aktif}}, 2\right)
     $$

   * **Jika `calculation_mode === 'WEIGHTED'`:**
     

     $$
     \text{final\_score} = \text{round}\left(\sum \left(\text{score}_i \times \frac{\text{weight}_i}{100}\right), 2\right)
     $$

3. **Pemetaan `predicate` & `description`:**

   * Mencocokkan `final_score` terhadap `predicate_rules` (misal: `90–100` $\rightarrow$ `A` / *"Mumtaz (Sangat Baik)"*, `80–89` $\rightarrow$ `B` / *"Jayyid Jiddan (Baik Sekali)"*, `70–79` $\rightarrow$ `C` / *"Jayyid (Baik)"*, `0–69` $\rightarrow$ `D` / *"Maqbul (Perlu Bimbingan)"*).

4. **Kalkulasi Leger Kelas (`computeClassLedger`):**

   * Untuk seluruh santri `AKTIF` di dalam `class_id`, hitung `total_score` (jumlah seluruh `final_score` mapel kelas tersebut) dan `average_score` (rata-rata seluruh mapel).

   * Urutkan menurun berdasarkan `total_score` untuk menetapkan `rank` (`1, 2, 3, ...`). Nilai yang sama mendapatkan peringkat yang sama (*standard competition ranking*).

### 5.3 Algoritma Impor & Ekspor Nilai (1 Mapel atau Multi-Mapel)

* **Struktur Berkas Spreadsheet Ekspor:**

  * Kolom identitas tetap: `NO`, `NIS` (8 digit, kunci pencocokan), `NAMA SANTRI`.

  * Untuk setiap mata pelajaran yang dicentang saat ekspor (bisa 1 mapel maupun $N$ mapel sekaligus), sistem membangkitkan kelompok kolom dinamis sesuai komponen ujian aktif:

    * Contoh jika 2 mapel dipilih (`Fiqih` & `Nahwu`) dengan komponen `Musyafahah` & `Kitabah`:
      `FIQIH - MUSYAFAHAH` | `FIQIH - KITABAH` | `NAHWU - MUSYAFAHAH` | `NAHWU - KITABAH`
      *(Header menyertakan metadata kode/ID mapel tersembunyi atau format standar `{KODE_MAPEL}::{KODE_KOMPONEN}` agar anti-salah kolom saat diimpor kembali).*

* **Proses Impor:**

  1. Baca baris spreadsheet, cocokan `NIS` dengan santri aktif di kelas tersebut.

  2. Validasi setiap sel nilai berada pada rentang `0–100`.

  3. Hitung ulang otomatis `final_score`, `predicate`, dan `description` per mapel.

  4. Tampilkan tabel pratinjau perubahan kepada Admin sebelum melakukan *commit* penyimpanan massal dan mencatatnya di `activity_logs`.

### 5.4 Mekanisme QR Code Penandatangan Digital

* Setiap entri aktif pada `qr_signers` memiliki `custom_slug` unik (contoh: `kepala-madin`).

* Saat render rapor di layar atau cetak PDF, komponen `QrSignerBlock` membentuk URL penuh:
  `const verifyUrl = `${window.location.origin}/ttd/${signer.custom_slug}`;`

* Pustaka QR Generator (misal `qrcode.react` / `qrcode`) merender matriks QR beresolusi tinggi (level koreksi kesalahan `M` atau `H`) agar tetap tajam saat dicetak di kertas maupun diunduh sebagai PDF.

* Ketika dipindai kamera ponsel, browser membuka rute publik `/ttd/:slug`, mengambil data penandatangan yang cocok, dan menampilkan kartu pengesahan digital resmi **Rapdig (Rapor Digital) — Madrasah Diniyah Pondok Pesantren Wahyu Hidayatul Islam**.

### 5.5 Mekanisme Cetak Berbasis Paket & Print-Ready CSS

Untuk mencegah terpotongnya tabel atau tanda tangan QR saat mencetak massal satu kelas:

* Gunakan aturan CSS `@media print` dengan ukuran halaman dinamis (`@page { size: A4 portrait; margin: 12mm; }` atau F4).

* Setiap dokumen santri dalam cetakan massal dibungkus kontainer `.print-page-sheet` dengan properti `page-break-after: always; break-after: page;`.

* Blok **Aspek Nilai Target**, **Catatan Wali Kelas**, **Keputusan Kenaikan/Kelulusan (Semester 2)**, dan **Blok QR Code Penandatangan** diberikan properti `break-inside: avoid;` agar tidak pernah terbelah di antara dua halaman.

* **Urutan Paket Cetak:**

  * *Paket Pembuka:* Render `PrintCover` (Halaman 1) + `PrintIdentity` (Halaman 2, memuat field santri sesuai `identity_fields_config`).

  * *Paket Nilai Semester:* Render `PrintTranscript` secara berurutan dimulai dari **Semester 1** (`semester = '1'`) lalu dilanjutkan ke **Semester 2** (`semester = '2'`) apabila dicetak kumulatif.

## 6. Rencana Implementasi Bertahap (Phased Roadmap)

Pembangunan **Rapdig (Rapor Digital)** dipecah menjadi **5 tahap terukur** agar setiap modul dapat diuji kualitas dan alurnya secara bertahap:

| Tahap | Fokus Pengembangan | Keluaran (Deliverables) | 
| ----- | ----- | ----- | 
| **Tahap 1** | **Pondasi, Autentikasi & Master Data** | Setup proyek React + TypeScript + Tailwind (tema hijau tua/muda MyWHI), `LocalRepository` (LocalStorage + IndexedDB), Halaman `/login` & RBAC (`Super Admin` vs `Admin Kelas`), Dashboard, dan seluruh modul **Master Data** (termasuk impor/ekspor santri & validasi ketat MyWHI). | 
| **Tahap 2** | **Pengaturan Ujian & Input Nilai per Kelas** | Modul **Manajemen Akademik & Pengaturan Ujian** (komponen ujian dinamis, rumus rata-rata/bobot %, rentang predikat), submenu dinamis kelas, **Input Nilai Mapel & Ujian** (manual + impor/ekspor 1 atau multi-mapel), **Aspek Nilai Target** wajib semua kelas, **Catatan Wali Kelas**, dan **Keputusan Kenaikan/Kelulusan** *(khusus Semester 2)*. | 
| **Tahap 3** | **Pengolahan Rapor, Validasi & Layout Setting** | Matriks **Rekap Nilai & Pemantauan Progres**, modul **Validasi Rapor**, serta **Layout Setting** lengkap (upload Kop/Logo/Footer, manajemen **QR Code Penandatangan Digital** & rute validasi `/ttd/:slug`, kustomisasi kolom Identitas Santri, dan susunan Aspek Target). | 
| **Tahap 4** | **Rilis, Kirim WA, Cetak Paket & Portal Wali Santri** | Manajemen **Kustomisasi Status Rapor**, generator **Kirim WA Link Rapor** (individu & massal), mesin **Cetak & Unduh PDF** (**Cover**, **Identitas**, **Lembar Nilai mulai Semester 1**), **Halaman Utama Portal Wali Santri (`/`)**, dan fitur **Lihat Leger Satu Kelas** dengan *highlight* otomatis baris santri. | 
| **Tahap 5** | **Log Aktivitas, Backup/Restore & Kesiapan Cloud** | Audit trail **Log Aktivitas**, fitur **Backup & Restore JSON per kategori**, serta aktivasi adapter untuk sinkronisasi **Firebase Firestore** dan deployment **Vercel** / migrasi **MySQL**. | 