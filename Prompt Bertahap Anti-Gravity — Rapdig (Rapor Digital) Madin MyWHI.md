# Prompt Bertahap Anti-Gravity — Rapdig (Rapor Digital) Madin

Disusun dari PRD dan Technical Blueprint Rapdig, Madrasah Diniyah PP. Wahyu Hidayatul Islam (ekosistem MyWHI). Tiap prompt berdiri sendiri, memuat detail lengkap dari kedua dokumen, dan bisa langsung ditempel ke Anti-Gravity.

## Cara memakai

1. Simpan kedua file sumber di folder docs/ pada proyek (prd\_aplikasi\_rapdig\_rapor\_digital\_mywhi.md dan blueprint\_teknis\_rapdig\_rapor\_digital\_mywhi.md) agar agen bisa membacanya sebagai rujukan.
2. Tempel **Prompt 0** lebih dulu, dan simpan juga sebagai rules/konteks permanen proyek di Anti-Gravity.
3. Jalankan prompt berikutnya **satu per satu, berurutan**. Tiap prompt bergantung pada hasil prompt sebelumnya.
4. Tiap prompt punya **Kriteria selesai**. Uji di browser dulu; kalau ada yang kurang, minta agen memperbaikinya sebelum lanjut.
5. Istilah: **Fase** = tahap infrastruktur (1 Standalone, 2 Firestore, 3 Vercel + MySQL). **Tahap** = urutan pengembangan 1–5 menurut Blueprint. Prompt di bawah mengikuti Tahap 1–5.
6. Di bagian akhir ada **Catatan keputusan** berisi hal yang tidak konsisten atau belum ditentukan di dokumen sumber. Baca sebelum mulai.

## Peta cakupan

| Prompt | Isi | Rujukan |
| --- | --- | --- |
| 0 | Konteks global & aturan kerja | PRD §1–4, Blueprint §1–3 |
| 1.1 | Setup proyek, tema, rute, tipe, konstanta | Blueprint §3 |
| 1.2 | Repository, LocalRepository, seed data | Blueprint §2, §4 |
| 1.3 | Login, RBAC, layout admin, Dashboard, akun pengguna | PRD A.3, B, H.2 |
| 1.4 | Master Data non-santri | PRD C.1–C.3, C.5–C.7 |
| 1.5 | Master Santri + impor/ekspor + validator | PRD C.4, §4 |
| 2.1 | Pengaturan ujian, rumus, predikat | PRD D |
| 2.2 | Input nilai mapel + impor/ekspor | PRD E.1 |
| 2.3 | Aspek Target, Catatan Wali Kelas, Kenaikan/Kelulusan | PRD E.2–E.4 |
| 3.1 | Rekap, progres, validasi rapor | PRD F |
| 3.2 | Layout Setting: kop, logo, footer, kertas | PRD H.1 (1) |
| 3.3 | QR Penandatangan + halaman /ttd/:slug | PRD A.2, H.1 (2) |
| 3.4 | Kolom Identitas & susunan Aspek Target | PRD H.1 (3–4) |
| 4.1 | Status tayang rapor | PRD G.1 |
| 4.2 | Kirim WA link rapor | PRD G.2 |
| 4.3 | Mesin cetak & PDF paket | PRD G.3 |
| 4.4 | Portal publik + Leger Satu Kelas | PRD A.1 |
| 5.1 | Log aktivitas | PRD H.2 |
| 5.2 | Backup & Restore JSON | PRD H.3 |
| 5.3 | Kesiapan Firestore, Vercel, MySQL | Blueprint §2, §4 |
| 6 | Verifikasi akhir (Acceptance Criteria) | PRD §8 |

---

## Tahap 0 — Konteks Global

### Prompt 0 — Konteks & aturan kerja (tempel pertama, simpan sebagai rules)

```
Kamu adalah senior full-stack engineer yang akan membangun aplikasi web bernama Rapdig (Rapor Digital) bersama saya, secara bertahap. Baca dulu seluruh isi docs/prd_aplikasi_rapdig_rapor_digital_mywhi.md dan docs/blueprint_teknis_rapdig_rapor_digital_mywhi.md. Keduanya sumber kebenaran. Jika prompt saya berbeda dengan dokumen, tanyakan dulu sebelum memutuskan. Jangan membangun fitur di luar prompt tahap yang sedang dikerjakan.

PRODUK
Rapdig = aplikasi pengolahan nilai dan portal rapor Madrasah Diniyah (Madin) Pondok Pesantren Wahyu Hidayatul Islam, ekosistem MyWHI.
Alamat: Jl. Raya Kloposawit Krajan, RT005/RW003, Desa Kloposawit, Kec. Candipuro, Kab. Lumajang, Jawa Timur, Kode Pos 67373.
Yayasan: YAYASAN WAHYU HIDAYATUL ISLAM, SK Kemenkumham Nomor AHU-0014475.AH.01.04.TAHUN 2015.

YANG TIDAK BOLEH DIBANGUN
- Struktur Kurikulum / Data Kurikulum terpisah.
- Modul Tenaga Kependidikan atau Kepala Sekolah terpisah di Master Data.
- Manajemen Jadwal Pelajaran / Jam Pelajaran.
- Ekstrakurikuler / Perkembangan Siswa terpisah (sudah diringkas ke Aspek Nilai Target dan Catatan Wali Kelas).
- Pembukuan/akuntansi pembayaran atau kas denda. Pelanggaran, denda, dan status administrasi hanya penanda informasi di rapor/portal.

STACK DAN TAMPILAN
React + TypeScript + Tailwind CSS (saran: Vite + react-router). Bahasa Indonesia penuh. Light-mode, bersih, nuansa hijau tua dan hijau muda khas MyWHI. Responsif: admin biasanya di laptop/PC, wali santri di ponsel.

ARSITEKTUR (WAJIB)
Repository / Data Adapter Pattern. UI dan logika bisnis TIDAK PERNAH memanggil localStorage, IndexedDB, atau Firebase secara langsung. Semua lewat interface IDataRepository.
Fase 1 Standalone: localStorage + IndexedDB, tanpa Firebase Auth / Admin SDK.
Fase 2: Firebase Firestore (koleksi dipetakan 1:1 dengan tabel).
Fase 3: deploy Vercel + MySQL (lewat API).
Lapisan: Presentation (UI) > Domain & Business Logic (validators, gradeCalculator, excelHelper, whatsappHelper, resolver slug QR) > Data Access (adapter).

PERAN PENGGUNA
1. Super Admin / Admin Madin: login di /login, akses penuh semua modul dan semua kelas.
2. Admin Kelas: login di /login, hanya kelas yang ditugaskan (satu atau beberapa kelas).
3. Wali Kelas: hanya data master dengan sakelar Aktif/Nonaktif, tidak butuh akun login.
4. Guru/Pengampu: hanya data master, tidak butuh akun login.
5. Wali Santri/Santri: publik, akses di / lewat verifikasi 3 langkah (Pilih Kelas > Pilih Nama Santri > Input NIS 8 digit) atau deep link WhatsApp.
6. Pemindai QR: publik, akses /ttd/:slug.

RUTE
/ (publik, PublicPortalPage) | /ttd/:slug (publik, QrVerificationPage) | /login (guest, AdminLoginPage) | /admin (AdminDashboardPage)
/admin/master/lembaga | /admin/master/periode | /admin/master/guru | /admin/master/santri | /admin/master/kelas | /admin/master/mapel | /admin/master/wali-kelas (semua Super Admin)
/admin/akademik/ujian (Super Admin)
/admin/input-nilai/:classId (Admin / Admin Kelas)
/admin/pengolahan/rekap | /admin/pengolahan/validasi (Admin / Admin Kelas)
/admin/rilis-cetak (Admin / Admin Kelas)
/admin/pengaturan/layout | /admin/pengaturan/pengguna | /admin/pengaturan/backup (Super Admin)
Semua /admin/* diproteksi: belum login dialihkan ke /login.

STANDAR DATA (berlaku di semua form, impor, dan backup)
- Auto-uppercase (.trim().toUpperCase()) untuk nama Santri, Guru/Pengampu, Wali Kelas, Penandatangan QR, Ayah, Ibu, Wali Santri, dan nama lengkap pengguna admin.
- NIS: tepat 8 digit angka (^\d{8}$), unik, kunci verifikasi portal.
- NIK: 16 digit. Nomor KK: 16 digit. NISN: 10 digit (kondisional/opsional). E-ID: opsional.
- Nomor WA wali: opsional sementara. Kosong = boleh disimpan (null). Jika diisi: buang karakter non-digit, awalan 08 jadi 628, lalu validasi 10–15 digit (^\d{10,15}$).
- Status keaktifan: AKTIF, MUTASI, LULUS. Hanya AKTIF yang muncul di penilaian kelas aktif dan portal.
- Status validasi biodata: VALID atau RESIDU (dihitung otomatis). Ada juga penanda Status Verifikasi Berkas.

ATURAN KERJA
- Kerjakan hanya cakupan prompt yang aktif. Di akhir, laporkan file yang dibuat/diubah dan cara mengujinya.
- Semua id berupa UUID/string. Semua entitas punya created_at dan updated_at.
- Kode rapi dan modular sesuai struktur direktori di Blueprint §3.2. Jangan ada logika bisnis di komponen UI.
- Setiap aksi penting memanggil logger aktivitas (disediakan di Prompt 1.2).
- Hormati RBAC di UI dan di lapisan data (Admin Kelas tidak boleh membaca/menulis kelas lain).
- Teks UI, pesan galat, dan label selalu Bahasa Indonesia.
- Jika ada keputusan yang tidak diatur dokumen, pilih opsi paling sederhana, catat di docs/KEPUTUSAN.md, lalu lanjut.

Balas singkat: ringkasan pemahamanmu (maks 10 poin) dan daftar pertanyaan jika ada yang ambigu. Belum perlu menulis kode.
```

---

## Tahap 1 — Pondasi, Autentikasi & Master Data

### Prompt 1.1 — Setup proyek, tema, rute, tipe, konstanta

```
Rujukan: Blueprint §3 dan §4.1. Kerjakan HANYA fondasi proyek.

1. Inisialisasi proyek React + TypeScript + Tailwind CSS (Vite + react-router disarankan). Tema light-mode dengan palet hijau tua (header, sidebar, tombol utama) dan hijau muda (aksen, badge, sorotan). Definisikan token warna di konfigurasi Tailwind.
2. Buat struktur direktori persis seperti Blueprint §3.2:
src/types, src/constants, src/utils (validators.ts, gradeCalculator.ts, excelHelper.ts, whatsappHelper.ts), src/repositories (IDataRepository.ts, LocalRepository.ts, CloudRepository.ts), src/context (AuthContext.tsx, AppDataContext.tsx), src/components/layout (AdminSidebar, AdminHeader, PublicHeader), src/components/print (PrintCover, PrintIdentity, PrintTranscript, QrSignerBlock), src/components/shared (Modal Leger Kelas, Badge Status Validasi, Upload Dropzone Gambar), src/pages/public (PublicPortalPage, QrVerificationPage, AdminLoginPage), src/pages/admin (halaman modul A–H). File yang isinya belum waktunya cukup berupa placeholder yang valid dan bisa dikompilasi.
3. Definisikan interface TypeScript untuk 15 entitas sesuai DDL Blueprint §4.1: Institution, AcademicPeriod, User, Teacher, ClassRoom, HomeroomTeacher, Student, Subject, ExamSettings, SubjectGrade, StudentReportRecord, ReportStatusMaster, QrSigner, LayoutSettings, ActivityLog. Nama field mengikuti DDL (snake_case) dan semua field/enum/nullability harus sama dengan DDL (contoh: role SUPER_ADMIN | ADMIN_CLASS; gender L | P; active_status AKTIF | MUTASI | LULUS; validation_status VALID | RESIDU; semester '1' | '2'; calculation_mode AVERAGE | WEIGHTED; paper_size A4 | F4). Tambahkan field print_margin_mm (number) pada LayoutSettings karena PRD meminta pengaturan margin cetak tetapi DDL belum memilikinya.
4. Konstanta bawaan di src/constants:
   a. Identitas lembaga: foundation_name = YAYASAN WAHYU HIDAYATUL ISLAM; foundation_sk = SK KEMENKUMHAM NOMOR AHU-0014475.AH.01.04.TAHUN 2015; school_name = MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM; address = Jl. Raya Kloposawit Krajan, RT005/RW003, Desa Kloposawit, Kec. Candipuro, Kab. Lumajang, Jawa Timur, Kode Pos 67373; footer_signature_text = Dibuat oleh Rapdig (Rapor Digital) Madrasah Diniyah - Sekretariat Pondok Pesantren Wahyu Hidayatul Islam.
   b. Kelas bawaan berurutan (sort_order 1–7): 1 Tsanawiyah Putri (alias 1 MTS Putri), 2 Tsanawiyah Putri, 3 Tsanawiyah Putri, 1 Aliyah, 2 Aliyah, 3 Aliyah A, 3 Aliyah B. level_group TSANAWIYAH untuk tiga pertama dan ALIYAH untuk empat sisanya. grade_number 1/2/3 sesuai nama. is_final_grade = true untuk 3 Tsanawiyah Putri, 3 Aliyah A, 3 Aliyah B.
   c. Status rapor default (report_status_masters): TERBIT (is_published=true; rapor terbit, bisa dilihat/diunduh wali santri), TAHAP_MUSYAFAHAH (masih tahap ujian Musyafahah), TAHAP_KITABAH (masih tahap ujian Kitabah), BELUM_BLANKO (belum menyelesaikan blanko persyaratan ujian), BELUM_ADMINISTRASI (belum menyelesaikan administrasi/pembayaran), TIDAK_IKUT_UJIAN (tidak mengikuti ujian). Hanya TERBIT yang is_published=true. Tulis title, message_body, dan action_instruction bahasa Indonesia yang sopan untuk tiap status (bisa diedit admin nanti), sort_order berurutan, is_active=true.
   d. Aturan predikat default: 90–100 = A / Mumtaz (Sangat Baik); 80–89 = B / Jayyid Jiddan (Baik Sekali); 70–79 = C / Jayyid (Baik); 0–69 = D / Maqbul (Perlu Bimbingan).
   e. Komponen ujian default: MUSYAFAHAH (Musyafahah) dan KITABAH (Kitabah/Katabah) aktif. Komponen tersedia tetapi nonaktif: UH1, UH2, UH3, UJIAN_TULIS. calculation_mode default AVERAGE.
   f. Konfigurasi default Aspek Nilai Target (urutan dan label): 1 Kelengkapan / Progres Kitab, 2 Setoran Hafalan, 3 Catatan Keamanan / Pelanggaran, 4 Kehadiran, Kedisiplinan & Ketertiban.
   g. Konfigurasi default kolom Identitas Peserta Didik: Nama Lengkap, NIS, Tempat & Tanggal Lahir, Anak Ke, Jumlah Saudara, Jenis Kelamin, Alamat (Jalan/Dusun, RT/RW, Kelurahan/Desa, Kecamatan, Kabupaten/Kota, Provinsi, Kode Pos), Tanggal Masuk, Nama Ayah, Nama Ibu. Field opsional yang tersedia tetapi tersembunyi: E-ID, NIK, Nomor KK, NISN, Asal Sekolah, Nama Wali Santri, No. WA Wali.
5. Router: pasang SEMUA rute dari Prompt 0 dengan halaman placeholder. Guard: /admin/* wajib sesi login (sementara stub). Guard per peran: halaman Super Admin ditolak untuk Admin Kelas.
6. Kerangka layout: PublicHeader (logo + tombol Login Admin ke /login), AdminHeader, AdminSidebar dengan menu semua modul dan submenu dinamis Input Nilai yang daftar kelasnya akan diisi dari data (sementara dari konstanta).

Kriteria selesai: proyek berjalan tanpa galat TypeScript; semua rute terbuka dengan placeholder; tema hijau terlihat; semua konstanta di atas ada.
```

### Prompt 1.2 — Repository, LocalRepository, seed, logger aktivitas

```
Rujukan: Blueprint §2 dan §4. Bangun lapisan data Fase 1.

1. IDataRepository: kontrak generik CRUD untuk 15 entitas (get, list dengan filter, create, update, delete), batch import/upsert, query bantu per period_id dan class_id, serta exportAll/importAll untuk Backup/Restore (per kategori: Master Data; Data Nilai & Aspek Target; Pengaturan Sistem, QR Signer & Layout Setting).
2. LocalRepository (Fase 1): data terstruktur disimpan di localStorage dengan satu skema JSON terversi dengan kunci rapdig_whi_db_v1. Sediakan mekanisme migrasi versi. Aset gambar besar (Kop, Logo, Footer) disimpan di IndexedDB, dan layout_settings hanya menyimpan referensinya (kop_image_ref, logo_image_ref, footer_image_ref). Sediakan API simpan/ambil/hapus gambar.
3. Integritas data: id UUID, created_at/updated_at otomatis. Terapkan keunikan: students.nis, users.username, qr_signers.custom_slug, subject_grades (period_id + student_id + subject_id), student_report_records (period_id + student_id). Terapkan perilaku cascade seperti DDL (hapus kelas menghapus mapel dan wali kelas terkait; hapus santri menghapus nilai dan record rapor-nya; hapus guru mengosongkan teacher_id di subjects). Tolak operasi yang melanggar dengan galat berbahasa Indonesia.
4. RBAC di lapisan data: repository menerima konteks pengguna aktif. Admin Kelas hanya boleh membaca/menulis data pada assigned_class_ids miliknya.
5. Logger aktivitas: fungsi logActivity(action_type, description) yang menulis ke activity_logs (user_id, actor_name, action_type seperti LOGIN, UPDATE_GRADE, IMPORT_GRADE, RELEASE_STATUS, dll., description, created_at). Wajib dipanggil oleh semua aksi penting di prompt berikutnya.
6. AppDataContext: state global reaktif yang sinkron otomatis ke repository. Pilih implementasi lewat konfigurasi (Local sekarang). CloudRepository berupa stub yang melempar galat jelas ‘belum diaktifkan’.
7. Seed saat pertama kali jalan: institusi (dari konstanta), 7 kelas bawaan, status rapor default, exam_settings default (periode aktif), aturan predikat default, layout_settings default (paper_size A4, print_margin_mm 12, footer_placement semua true, show_class_ledger_in_portal true, identity_fields_config dan target_aspects_config dari konstanta), satu Tahun Pelajaran aktif contoh Semester 1, dan satu akun Super Admin awal (username admin; password awal ditampilkan di README dan wajib diganti). Seed bersifat idempoten.
8. Tulis unit test untuk keunikan, cascade, dan pembatasan Admin Kelas.

Kriteria selesai: data bertahan setelah refresh; mengganti implementasi repository tidak mengubah kode UI; test lulus.
```

### Prompt 1.3 — Login, RBAC, layout admin, Dashboard, akun pengguna

```
Rujukan: PRD §3, A.3, Modul B, H.2 (akun admin); Blueprint §2 Fase 1.

1. AuthContext: autentikasi Fase 1 memakai tabel users lokal. Password di-hash SHA-256 (Web Crypto). Sesi di sessionStorage. Tolak akun is_active=false. Sediakan useAuth() dengan user, role, assigned_class_ids, login, logout, dan helper canAccessClass(classId).
2. Halaman /login (AdminLoginPage): logo lembaga (dari Layout Setting jika ada), judul ‘Login Pengelola Rapdig (Rapor Digital) — PP. Wahyu Hidayatul Islam’, input Username dan Password dengan tombol intip/sembunyikan, validasi kredensial dan status keaktifan akun, catat login ke Log Aktivitas (gagal maupun berhasil), serta tautan ‘← Kembali ke Portal Wali Santri’ ke /. Setelah login masuk /admin.
3. Proteksi rute: semua /admin/* memeriksa sesi, belum login dialihkan ke /login. Halaman khusus Super Admin menolak Admin Kelas (tampilkan pesan akses ditolak atau alihkan ke /admin). Admin Kelas yang membuka /admin/input-nilai/:classId untuk kelas bukan binaannya ditolak.
4. AdminSidebar sesuai peran: Super Admin melihat semua menu; Admin Kelas hanya Dashboard (ringkasan kelas binaan), Master Data (lihat data kelas binaan saja, read-only), Akademik (lihat aturan, read-only), Input Nilai, Pengolahan, Rilis & Cetak. Menu Input Nilai punya submenu dinamis daftar kelas: Super Admin melihat semua kelas aktif, Admin Kelas hanya kelas yang ditugaskan.
5. AdminHeader: nama pengguna, peran, periode aktif (Tahun Pelajaran + Semester), tombol Logout, tombol buka Portal Wali Santri di tab baru.
6. Dashboard /admin untuk Tahun Pelajaran & Semester aktif: kartu statistik (Jumlah Santri Aktif dengan rincian VALID vs RESIDU, Jumlah Guru/Pengampu, Jumlah Kelas/Rombel, Status Penerbitan Rapor TERBIT vs DITAHAN); grafik/ringkasan akademik (rata-rata nilai keseluruhan Madin, perbandingan rata-rata antar kelas, ringkasan capaian Aspek Nilai Target); progres input per kelas (persentase kelengkapan nilai mapel, aspek target, status validasi); pintasan buka Portal Wali Santri dan Logout. Untuk Admin Kelas, semua angka hanya dari kelas binaannya. Karena nilai belum ada, tampilkan keadaan kosong yang rapi (angka akan terisi di tahap berikutnya).
7. Halaman /admin/pengaturan/pengguna (bagian akun): Super Admin membuat, mengubah, menonaktifkan akun Super Admin dan Admin Kelas dengan username unik, password (hash), nama lengkap (auto-uppercase), peran, dan penugasan satu atau beberapa kelas (multi-pilih) untuk Admin Kelas, plus fitur ubah/reset password. Tab Log Aktivitas dibangun di Prompt 5.1.

Kriteria selesai: login berhasil/gagal tercatat; Admin Kelas tidak bisa membuka halaman Super Admin maupun kelas lain; submenu kelas berubah sesuai peran; Dashboard tampil untuk kedua peran.
```
