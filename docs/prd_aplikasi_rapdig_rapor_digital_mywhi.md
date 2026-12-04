# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Rapdig (Rapor Digital) — Aplikasi Pengolahan Nilai & Portal Rapor Madrasah Diniyah (Madin)

### Pondok Pesantren Wahyu Hidayatul Islam (Ekosistem MyWHI)

## 1. Informasi Dokumen & Gambaran Umum Produk

| Atribut | Keterangan | 
| ----- | ----- | 
| **Nama Produk** | **Rapdig (Rapor Digital)** — Aplikasi Pengolahan Nilai & Portal Rapor Madrasah Diniyah (Madin) | 
| **Jenis Dokumen** | Product Requirements Document (PRD) — Spesifikasi Kebutuhan Produk | 
| **Lembaga** | Madrasah Diniyah Pondok Pesantren Wahyu Hidayatul Islam | 
| **Alamat Lembaga** | Jl. Raya Kloposawit Krajan, RT005/RW003, Desa Kloposawit, Kec. Candipuro, Kab. Lumajang, Jawa Timur, Kode Pos 67373 | 
| **Yayasan Menaungi** | Yayasan Wahyu Hidayatul Islam — SK Kemenkumham Nomor AHU-0014475.AH.01.04.TAHUN 2015 | 
| **Ekosistem Terkait** | Terintegrasi standar data & identitas dengan **MyWHI** | 
| **Target Pengguna** | Super Admin / Admin Madin, Admin Kelas *(via Login Page khusus Admin)*, Wali Kelas *(data master opsional aktif/nonaktif)*, Guru/Pengampu *(data master)*, Wali Santri & Santri *(via Halaman Utama Portal Publik / Link WA)*, serta Pemindai QR *(Validasi Tanda Tangan Digital)* | 
| **Tahapan Implementasi** | **Fase 1:** *Standalone Web App* (tanpa Firebase Auth/Admin SDK) $\rightarrow$ **Fase 2:** Sinkronisasi *Cloud* (**Firebase Firestore**) $\rightarrow$ **Fase 3:** *Deployment* **Vercel** & Kesiapan Migrasi **MySQL** | 
| **Bahasa & Antarmuka** | Bahasa Indonesia penuh, tampilan bersih (*light-mode*), nuansa identitas hijau tua & hijau muda khas MyWHI | 

## 2. Latar Belakang, Masalah & Tujuan Produk

### 2.1 Latar Belakang & Batasan Ruang Lingkup

**Rapdig (Rapor Digital)** dirancang khusus untuk memenuhi kebutuhan pengelolaan nilai dan penerbitan rapor **Madrasah Diniyah (Madin)** di Pondok Pesantren Wahyu Hidayatul Islam. Sistem disaring secara ketat agar sesuai kultur pesantren dan **tidak menyertakan** modul sekolah formal umum yang tidak relevan:

* **Tidak ada** modul Struktur Kurikulum formal maupun Data Kurikulum terpisah.

* **Tidak ada** modul Tenaga Kependidikan terpisah maupun Kepala Sekolah terpisah di Master Data.

* **Tidak ada** modul Manajemen Jadwal Pelajaran maupun Jam Pelajaran harian.

* **Tidak ada** modul Ekstrakurikuler maupun Perkembangan Siswa terpisah (sudah diringkas ke dalam Aspek Nilai Target & Catatan Wali Kelas).

* **Tidak ada** modul pembukuan/akuntansi pembayaran atau kas denda (catatan pelanggaran/denda dan status administrasi hanya bersifat status penanda informasi pada rapor/portal).

### 2.2 Tujuan Utama Produk

1. **Halaman Utama Publik untuk Wali Santri & Halaman Login Terpisah untuk Admin:** Halaman awal aplikasi (`/`) langsung berfungsi sebagai **Portal Cek Rapdig (Rapor Digital)** bagi wali santri dan santri, dilengkapi tombol/rute **Login Admin (`/login`)** khusus untuk *Super Admin* dan *Admin Kelas* masuk ke panel kontrol.

2. **Input Nilai Terpusat & Efisien:** Penginputan nilai dilakukan oleh **Admin** atau **Admin per Kelas** (yang dapat mengampu satu maupun beberapa kelas sekaligus) baik secara manual maupun melalui **impor/ekspor massal** (1 mata pelajaran atau beberapa mata pelajaran sekaligus).

3. **Dapur Pengolahan Ujian Dinamis** $\rightarrow$ **Tabel Nilai Rapor Ringkas:** Komponen penilaian seperti `UH1`, `UH2`, `UH3`, **Musyafahah**, dan **Kitabah/Katabah** diolah secara otomatis (menggunakan rumus **rata-rata semua ujian** atau **persentase bobot kustom**) untuk menghasilkan **1 Nilai Akhir** per mata pelajaran/kitab beserta **Predikat** dan **Keterangan** otomatis (serta **Total Jumlah Nilai** dan **Rata-Rata Nilai**) pada lembar rapor.

4. **Standarisasi Aspek Nilai Target di Seluruh Kelas:** Mewajibkan pencatatan aspek non-mapel secara seragam di semua kelas: **Kelengkapan / Progres Kitab**, **Setoran Hafalan**, **Catatan Keamanan / Pelanggaran** (status penyelesaian & catatan denda), serta **Kehadiran, Kedisiplinan & Ketertiban** (dengan susunan tampilan yang dapat diatur via **Layout Setting**).

5. **Kendali Publikasi Rapor, Kirim WA & Leger Kelas:** Memberikan kendali penuh kepada Admin untuk mengkustomisasi status penahanan/tahapan rapor di portal santri, mengirimkan **tautan langsung (deep link) rapor anak via WhatsApp**, serta menyediakan tombol **Lihat Leger Satu Kelas** bagi wali santri agar dapat membandingkan nilai anaknya dengan teman sekelas.

6. **Pengesahan Digital Berbasis QR Code & Tautan Validasi Kustom:** Menggantikan tanda tangan basah/manual dengan **QR Code Penandatangan Digital** yang dapat diatur sendiri (*Kepala Madrasah*, *Kepala Pondok*, *Sekretaris*, dll.) dengan **link validasi kustom** yang mudah dikenali saat dipindai.

7. **Fleksibilitas Tata Letak & Cetak Berbasis Paket:** Mendukung **upload kop, logo, dan footer**, kustomisasi kolom halaman **Identitas Peserta Didik** dari Master Data Santri, serta pencetakan rapi dalam paket **Cover Rapor**, **Identitas Peserta Didik**, dan **Lembar Nilai Rapor mulai Semester 1 dan seterusnya**.

## 3. Peran Pengguna & Matriks Hak Akses (RBAC)

### 3.1 Definisi Peran Pengguna

1. **Super Admin / Admin Madin:** Pengelola utama **Rapdig (Rapor Digital)** yang masuk melalui halaman `/login`. Memiliki akses penuh ke seluruh modul, pengaturan sistem, seluruh kelas, layout setting, manajemen QR penandatangan, manajemen pengguna, log aktivitas, serta backup/restore data.

2. **Admin Kelas:** Operator/pengurus kelas yang masuk melalui halaman `/login`. Hanya dapat mengakses dan mengelola data penilaian pada kelas-kelas yang ditugaskan kepadanya (bisa 1 kelas maupun beberapa kelas sekaligus).

3. **Wali Kelas *(Data Master Opsional)*:** Tercatat di Master Data Wali Kelas dengan sakelar **Aktif / Nonaktif**. Tidak memerlukan akun login mandiri apabila penginputan dipegang oleh Admin/Admin Kelas.

4. **Guru / Pengampu *(Data Master)*:** Tercatat di Master Data Guru sebagai pengampu mata pelajaran/kitab di berbagai kelas. Tidak diwajibkan memiliki akun login terpisah untuk input nilai.

5. **Wali Santri / Santri *(Publik Terverifikasi)*:** Mengakses **Halaman Utama (`/`)** tanpa login akun admin, cukup dengan verifikasi 3 langkah (`Pilih Kelas` $\rightarrow$ `Pilih Nama Santri` $\rightarrow$ `Input 8-digit NIS`) atau melalui **tautan langsung WhatsApp**. Dapat melihat rapor, mengunduh PDF, dan membuka **Leger Satu Kelas** apabila status rapor santri berstatus `TERBIT`.

6. **Publik / Pemindai QR *(Verifikator Tanda Tangan)*:** Mengakses halaman validasi publik (`/ttd/{custom-slug}`) saat memindai QR Code pada rapor untuk memverifikasi keabsahan identitas penandatangan.

### 3.2 Matriks Hak Akses per Modul

| Modul / Fitur | Super Admin | Admin Kelas | Wali Santri / Publik | 
| ----- | ----- | ----- | ----- | 
| Halaman Utama Portal Cek Rapdig (`/`) | Akses | Akses | Akses (Verifikasi NIS / Link WA) | 
| Lihat Leger Satu Kelas (di Portal) | Akses | Akses | Akses *(Jika Rapor `TERBIT` & Aktif)* | 
| Halaman Validasi QR Tanda Tangan (`/ttd/{slug}`) | Akses | Akses | Akses (Publik via Scan QR) | 
| Halaman Login Khusus Admin (`/login`) | Login | Login | Tidak Punya Akun | 
| Dashboard Admin | Penuh | Ringkasan Kelas Binaan | Tidak Ada | 
| Master Data (Lembaga, Periode, Guru, Santri, Kelas, Mapel, Wali Kelas) | Penuh (CRUD + Impor/Ekspor) | Lihat Data Kelas Binaan | Tidak Ada | 
| Manajemen Akademik & Pengaturan Ujian / Predikat | Penuh | Lihat Aturan | Tidak Ada | 
| Input Nilai Mapel & Ujian (Manual + Impor/Ekspor) | Semua Kelas | Khusus Kelas Binaan | Tidak Ada | 
| Input Aspek Nilai Target & Catatan Wali Kelas | Semua Kelas | Khusus Kelas Binaan | Tidak Ada | 
| Input Kenaikan Kelas & Kelulusan *(Khusus Semester 2)* | Semua Kelas | Khusus Kelas Binaan | Tidak Ada | 
| Pengolahan Rapor (Rekap Progres & Validasi) | Semua Kelas | Khusus Kelas Binaan | Tidak Ada | 
| Manajemen Status Tayang Rapor & Kirim WA Link Rapor | Penuh | Khusus Kelas Binaan *(Opsional)* | Tidak Ada | 
| Cetak & Unduh PDF Paket Rapor (Cover, Identitas, Nilai Smt 1+) | Semua Kelas | Khusus Kelas Binaan | Unduh Rapor Anak Sendiri | 
| Layout Setting (Kop, Logo, Footer, QR Signer, Identitas, Aspek Target) | Penuh | Tidak Ada | Tidak Ada | 
| Manajemen Pengguna, Log Aktivitas & Backup/Restore JSON | Penuh | Tidak Ada | Tidak Ada | 

## 4. Standar Data & Aturan Validasi Ketat (Selaras MyWHI)

1. **Aturan Kapitalisasi Nama (Auto-Uppercase):**

   * Seluruh nama **Santri**, **Guru/Pengampu**, **Wali Kelas**, **Penandatangan QR**, dan **Orang Tua/Wali** wajib disimpan dan ditampilkan dalam **HURUF KAPITAL SEMUA**. Sistem otomatis mengonversi input huruf kecil menjadi kapital baik saat input manual di form maupun saat proses impor spreadsheet.

2. **Standar Digit & Format Identitas Santri:**

   * **E-ID Santri:** Kode identitas elektronik internal ekosistem MyWHI (opsional/terintegrasi bila tersedia).

   * **NIS (Nomor Induk Santri):** Wajib tepat **8 digit angka** (`^\d{8}$`), bersifat unik di seluruh sistem, dan berfungsi sebagai kunci verifikasi di Portal Wali Santri.

   * **NIK (Nomor Induk Kependudukan):** Tepat **16 digit angka** (`^\d{16}$`).

   * **Nomor KK (Kartu Keluarga):** Tepat **16 digit angka** (`^\d{16}$`).

   * **NISN:** Tepat **10 digit angka** (`^\d{10}$`) khusus untuk santri yang terdaftar pada jenjang pendidikan formal terkait (kondisional/opsional).

3. **Aturan Data Wali Santri & Nomor WhatsApp (Opsional Sementara di Tahap Awal):**

   * Field **Nama Wali Santri** dan **Nomor WA** tersedia pada profil santri untuk kebutuhan fitur **Kirim WA Link Rapor**.

   * Pada tahap awal penggunaan **Rapdig**, **Nomor WA bersifat opsional (boleh dikosongkan sementara)** saat input manual maupun impor data santri agar tidak menghambat proses pendataan awal.

   * Apabila kolom Nomor WA diisi, sistem wajib memvalidasi panjangnya **minimal 10 digit angka** (`^\d{10,15}$`) dan menormalisasinya ke format standar (`628...`).

   * Apabila kolom Nomor WA masih kosong, penyimpanan/impor tetap diizinkan, dan pada modul **Kirim WA Link Rapor** santri tersebut ditandai secara aman sebagai *"Nomor WA belum diisi"* tanpa menimbulkan error.

4. **Biodata Lengkap & Alamat Terstruktur (Untuk Halaman Identitas Peserta Didik):**

   * Wajib mendukung field lengkap sesuai dokumen Identitas Peserta Didik Madin: **Tempat Lahir**, **Tanggal Lahir**, **Anak Ke**, **Jumlah Saudara**, **Jenis Kelamin** (`Laki-laki` / `Perempuan`), **Tanggal Masuk**, **Nama Ayah**, **Nama Ibu**, **Asal Sekolah**, serta **Alamat Terstruktur** (`Jalan/Dusun`, `RT`, `RW`, `Kelurahan/Desa`, `Kecamatan`, `Kabupaten/Kota`, `Provinsi`, `Kode Pos`).

5. **Status Keaktifan, Validasi & Verifikasi Santri:**

   * **Status Keaktifan:** `AKTIF`, `MUTASI`, `LULUS`. Hanya santri berstatus `AKTIF` yang muncul pada daftar penilaian kelas aktif dan portal cek rapor.

   * **Status Validasi Biodata:** `VALID` (identitas inti terpenuhi & sesuai format digit) atau `RESIDU` (terdapat kolom identitas yang belum lengkap atau salah format digit).

   * **Status Verifikasi Berkas:** Penanda status kelengkapan dokumen administrasi santri.

6. **Struktur Kelas / Rombongan Belajar Bawaan:**

   * Kelas dan rombongan belajar disatukan menjadi satu entitas (`Data Kelas`), mencakup daftar rombel bawaan:

     * `1 Tsanawiyah Putri` (`1 MTS Putri`)

     * `2 Tsanawiyah Putri` (`2 MTS Putri`)

     * `3 Tsanawiyah Putri` (`3 MTS Putri`)

     * `1 Aliyah`

     * `2 Aliyah`

     * `3 Aliyah A`

     * `3 Aliyah B`

     * *(Dapat ditambah, diubah, atau diurutkan secara dinamis oleh Super Admin).*

7. **Relasi Kelas, Mata Pelajaran, Kitab & Pengampu:**

   * Setiap kelas memiliki daftar mata pelajaran/kitab dengan **nomor urut tampil tetap**.

   * Satu mata pelajaran dalam kelas yang sama dapat memiliki lebih dari satu kitab sebagai baris penilaian terpisah (contoh: *Akhlak — Kitab Alala* dan *Akhlak — Kitab Birul Walidain* di `1 MTS`, atau *I'lal — Kitab Maufud* dan *I'lal — Kitab I'lal Lusorfi* di `3 MTS`).

   * Satu guru dapat mengampu beberapa mata pelajaran/kitab lintas kelas.

## 5. Alur Pengguna Utama (End-to-End User Journeys)

### 5.1 Alur Wali Santri / Santri (Portal Publik & Leger Kelas)

1. Wali santri membuka alamat utama **Rapdig** (`/`) $\rightarrow$ langsung disambut **Portal Cek Rapdig (Rapor Digital)** (dengan tombol *"Login Admin"* di pojok header/footer).

2. Wali santri memilih **Kelas** $\rightarrow$ memilih **Nama Santri** $\rightarrow$ memasukkan **8-digit NIS** dan menekan tombol **Cek Rapor** *(atau langsung mengklik tautan rapor khusus anak yang dikirim oleh admin lewat WhatsApp)*.

3. Sistem mengecek status publikasi rapor santri tersebut:

   * **Jika Status = `TERBIT`:**

     * Rapor digital santri tampil lengkap (Kop lembaga, biodata ringkas, tabel nilai akhir mata pelajaran/kitab beserta predikat & keterangan, total & rata-rata, Aspek Nilai Target, Catatan Wali Kelas, Keputusan Kenaikan/Kelulusan khusus Semester 2, serta QR Code pengesahan digital).

     * Wali santri dapat menekan **Unduh / Cetak PDF** untuk menyimpan rapor.

     * Wali santri dapat menekan tombol **"Lihat Leger Satu Kelas"** untuk membuka tabel perbandingan nilai seluruh santri di kelas tersebut, di mana **baris anaknya otomatis disorot (*highlighted*)** beserta peringkat dan rata-rata kelas.

   * **Jika Status** $\neq$ **`TERBIT`:**

     * Nilai rapor, tombol unduh PDF, dan leger kelas dikunci sepenuhnya.

     * Muncul kartu informasi status sesuai pengaturan Admin (misal: *"Masih Tahap Ujian Musyafahah"*, *"Belum Menyelesaikan Blanko Persyaratan Ujian"*, dll.) beserta arahan tindak lanjut.

### 5.2 Alur Admin & Admin Kelas (Dari Pengolahan hingga Cetak & Kirim WA)

1. Pengelola membuka `/login`, memasukkan username dan password, lalu masuk ke **Panel Kontrol Admin Rapdig (`/admin`)**.

2. **Persiapan Master & Akademik:** Super Admin memastikan **Tahun Pelajaran & Semester Aktif**, **Data Santri**, **Data Kelas**, **Data Mapel/Kitab**, **Pengaturan Ujian & Predikat**, **QR Penandatangan Digital**, serta **Layout Setting** sudah siap.

3. **Input Nilai per Kelas:** Admin / Admin Kelas memilih kelas binaan pada submenu dinamis **Input Nilai**:

   * Mengisi komponen pengolahan ujian (`UH1`, `UH2`, `UH3`, `Musyafahah`, `Kitabah`) secara manual maupun via **Ekspor & Impor (1 mapel atau beberapa mapel sekaligus)** $\rightarrow$ sistem otomatis menghitung **Nilai Akhir**, **Predikat**, dan **Keterangan**.

   * Mengisi **Aspek Nilai Target** (wajib untuk semua kelas: Kelengkapan Kitab, Setoran Hafalan, Catatan Keamanan/Pelanggaran/Denda, Kehadiran/Kedisiplinan/Ketertiban).

   * Mengisi **Catatan Wali Kelas**, dan khusus **Semester 2** mengisi **Keputusan Kenaikan Kelas / Kelulusan**.

4. **Pengolahan & Validasi:** Admin mengecek **Rekap Nilai per Kelas & per Mapel** untuk memantau progres pengisian mana yang masih kosong, lalu menandai data santri/kelas sebagai **`TERVALIDASI`**.

5. **Rilis, Kirim WA & Cetak Paket Rapor:**

   * Admin mengatur status rapor (`TERBIT` secara massal per kelas atau status penahan kustom per santri tertentu) dan mengirimkan **Link WA Rapor** ke orang tua/wali.

   * Admin mencetak atau mengunduh PDF rapor dalam paket **Cover**, **Identitas Peserta Didik**, dan **Lembar Nilai mulai Semester 1** (lengkap dengan **QR Code** pengesahan digital).

## 6. Spesifikasi Fungsional Rinci per Modul

### Modul A: Halaman Utama Publik (`/`), Leger Kelas, Validasi QR (`/ttd/{slug}`) & Login Admin (`/login`)

#### A.1 Halaman Utama Publik (`/`) — Portal Cek Rapdig (Rapor Digital)

* **Tampilan Awal:** Langsung menampilkan kartu pencarian rapor resmi **Rapdig (Rapor Digital) — Madrasah Diniyah Pondok Pesantren Wahyu Hidayatul Islam** dengan logo lembaga dan tombol navigasi **"Login Admin"** menuju `/login`.

* **Form Verifikasi 3 Langkah:**

  1. Dropdown **Pilih Kelas** (menampilkan seluruh kelas aktif).

  2. Dropdown **Pilih Nama Santri** (aktif setelah kelas dipilih, menampilkan daftar santri berstatus `AKTIF` di kelas tersebut dalam huruf kapital).

  3. Input **NIS (8 Digit)** (validasi tepat 8 digit angka sebelum tombol *"Tampilkan Rapor"* diproses).

* **Dukungan Deep Link dari WhatsApp:**

  * Mendukung parameter URL langsung per santri (contoh: `/?kelas={classId}&nis={nis}`). Ketika diklik dari WhatsApp, sistem otomatis mencocokkan santri dan langsung menampilkan hasil verifikasi rapornya.

* **Tampilan Hasil Saat Status = `TERBIT`:**

  * Menampilkan **Header/Kop Lembaga**, **Biodata Ringkas Santri** (`Nama Santri`, `NIS`, `Jenis Kelamin`, `Kelas`, `Semester`, `Tahun Pelajaran`), **Tabel Nilai Mata Pelajaran / Kitab** (`No`, `Mata Pelajaran`, `Nilai`, `Predikat`, `Keterangan`, baris `Total Jumlah Nilai` & `Rata-Rata Nilai`), **Blok Aspek Nilai Target**, **Catatan Wali Kelas**, **Keputusan Kenaikan/Kelulusan** *(khusus Semester 2)*, **Blok QR Code Pengesahan Digital**, dan **Footer Resmi**.

  * **Tombol Aksi Utama:**

    * **Unduh / Cetak PDF Rapor:** Menghasilkan file PDF rapi sesuai pengaturan cetak.

    * **Lihat Leger Satu Kelas:** *(Muncul apabila sakelar tampil leger kelas diaktifkan Admin)*. Membuka tampilan/modal **Leger Nilai Satu Kelas** yang berisi tabel seluruh santri aktif di kelas tersebut, nilai per mata pelajaran/kitab, **Total Jumlah Nilai**, **Rata-Rata Nilai**, dan **Peringkat Kelas**, dengan **baris milik santri yang bersangkutan diberi sorotan warna (*highlight*) khusus** agar wali santri mudah membandingkan capaian anaknya dengan teman sekelas.

* **Tampilan Hasil Saat Status** $\neq$ **`TERBIT`:**

  * Seluruh nilai, tombol unduh PDF, dan tombol leger kelas disembunyikan sepenuhnya.

  * Menampilkan kartu pemberitahuan yang memuat **Judul Status**, **Penjelasan Detail**, dan **Arahan Tindak Lanjut** sesuai status yang ditetapkan Admin pada santri tersebut.

#### A.2 Halaman Validasi QR Tanda Tangan (`/ttd/{custom-slug}`)

* Merupakan halaman publik yang terbuka otomatis saat seseorang memindai **QR Code** yang tercetak pada rapor digital maupun hasil cetak PDF.

* Menggunakan **slug tautan kustom** yang diatur oleh Admin (misal: `/ttd/kepala-madin`, `/ttd/kepala-pondok`, `/ttd/sekretaris`).

* Menampilkan kartu verifikasi keabsahan dokumen yang berisi:

  * Logo & Nama Resmi **Rapdig (Rapor Digital) — Madrasah Diniyah Pondok Pesantren Wahyu Hidayatul Islam**.

  * Lencana/Status **"TANDA TANGAN DIGITAL TERVERIFIKASI / SAH"**.

  * **Nama Lengkap Penandatangan** (HURUF KAPITAL).

  * **Jabatan** (misal: *KEPALA MADRASAH DINIYAH*, *KEPALA PONDOK PESANTREN*, *SEKRETARIS*).

  * **Nomor Identitas / NIY** (bila diisi).

  * Keterangan resmi bahwa tanda tangan digital tersebut valid untuk pengesahan dokumen Rapor Digital (Rapdig) Madrasah Diniyah PP. Wahyu Hidayatul Islam.

* Jika diakses dengan slug yang tidak terdaftar atau sudah dinonaktifkan, halaman menampilkan pemberitahuan *"Tautan Verifikasi Tanda Tangan Tidak Ditemukan / Tidak Aktif"*.

#### A.3 Halaman Login Khusus Admin (`/login`)

* Halaman autentikasi khusus pengelola (**Super Admin** dan **Admin Kelas**) untuk masuk ke **Panel Kontrol Admin Rapdig (`/admin`)**.

* **Komponen Halaman:**

  * Logo lembaga & judul *"Login Pengelola Rapdig (Rapor Digital) — PP. Wahyu Hidayatul Islam"*.

  * Input **Username** dan **Password** (dengan tombol intip/sembunyikan kata sandi).

  * Validasi kredensial dan status keaktifan akun, disertai pencatatan login ke **Log Aktivitas**.

  * Tautan **"**$\leftarrow$ **Kembali ke Portal Wali Santri"** menuju `/`.

* **Proteksi Rute:** Seluruh rute di bawah `/admin/*` wajib memeriksa sesi login Admin; apabila belum terautentikasi, pengguna otomatis dialihkan ke `/login`.

### Modul B: Dashboard Admin (`/admin`)

Menampilkan ringkasan kondisi operasional dan akademik pada **Tahun Pelajaran & Semester Aktif**:

* **Kartu Statistik Utama:** Jumlah Santri Aktif (rincian `VALID` vs `RESIDU`), Jumlah Guru/Pengampu, Jumlah Kelas/Rombel, dan Status Penerbitan Rapor (`TERBIT` vs `DITAHAN`).

* **Grafik & Ringkasan Akademik:** Rata-rata nilai keseluruhan Madin, perbandingan rata-rata nilai antar kelas, serta ringkasan capaian Aspek Nilai Target.

* **Progres Input Nilai per Kelas:** Daftar kelas beserta persentase kelengkapan input nilai mapel, aspek target, dan status validasi.

* **Pintasan Cepat:** Tombol buka **Portal Wali Santri** di tab baru dan tombol **Logout**.

### Modul C: Master Data (`/admin/master/*`)

#### C.1 Identitas Lembaga & Yayasan

* Mengelola data profil lembaga yang menjadi acuan kop dan footer seluruh cetakan rapor:

  * Nama Yayasan: `YAYASAN WAHYU HIDAYATUL ISLAM`

  * Nomor SK Kemenkumham: `SK KEMENKUMHAM NOMOR AHU-0014475.AH.01.04.TAHUN 2015`

  * Nama Lembaga: `MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM`

  * Alamat Lengkap: `Jl. Raya Kloposawit Krajan, RT005/RW003, Desa Kloposawit, Kec. Candipuro, Kab. Lumajang, Jawa Timur, Kode Pos 67373`

  * Teks Footer Rapor Digital: `Dibuat oleh Rapdig (Rapor Digital) Madrasah Diniyah - Sekretariat Pondok Pesantren Wahyu Hidayatul Islam`

#### C.2 Tahun Pelajaran & Semester *(Digabung)*

* Dikelola dalam satu menu terpadu untuk menambah, mengedit, dan menetapkan **1 Tahun Pelajaran & Semester Aktif** (`Semester 1` atau `Semester 2`) beserta label judul ujian/penilaian pada kop rapor.

* Mengaktifkan `Semester 2` secara otomatis membuka fitur **Keputusan Kenaikan Kelas & Kelulusan** pada modul Input Nilai dan Cetak Rapor.

#### C.3 Data Guru / Pengampu

* Menyimpan data ustadz/ustadzah pengampu: **Nama Lengkap (KAPITAL)**, Kode Guru (opsional), Nomor Kontak (opsional), dan Status Aktif.

* Tanpa sub-modul tenaga kependidikan dan tanpa kewajiban akun login terpisah untuk input nilai.

#### C.4 Data Siswa / Santri *(Lengkap + Impor & Ekspor)*

* **Struktur Form Biodata Santri:**

  * *Identitas Pokok:* E-ID (opsional), **NIS (8 digit, wajib & unik)**, NIK (16 digit), Nomor KK (16 digit), NISN (10 digit, kondisional), **Nama Lengkap (KAPITAL, wajib)**, Jenis Kelamin (`Laki-laki` / `Perempuan`), Tempat Lahir, Tanggal Lahir, Anak Ke, Jumlah Saudara, Tanggal Masuk, Asal Sekolah.

  * *Alamat Terstruktur:* Jalan/Dusun, RT, RW, Kelurahan/Desa, Kecamatan, Kabupaten/Kota, Provinsi, Kode Pos.

  * *Data Orang Tua & Wali:* Nama Ayah (KAPITAL), Nama Ibu (KAPITAL), Nama Wali Santri (KAPITAL, opsional), **Nomor WA Orang Tua/Wali (opsional sementara di tahap awal; bila diisi wajib minimal 10 digit angka)**.

  * *Akademik & Validasi:* Pilihan Kelas/Rombel, Status Keaktifan (`AKTIF`, `MUTASI`, `LULUS`), Status Verifikasi Berkas, serta kalkulasi otomatis status `VALID` / `RESIDU`.

* **Impor & Ekspor Data Santri:**

  * Unduh template spreadsheet (`.xlsx`/`.csv`) atau ekspor data santri seluruhnya / per kelas.

  * Impor massal dengan pratinjau validasi: otomatis mengkapitalkan nama, mengizinkan kolom Nomor WA kosong pada tahap awal, dan memvalidasi panjang digit NIS/NIK/KK/NISN/WA.

#### C.5 Data Kelas *(Menyatu dengan Rombongan Belajar)*

* Mengelola daftar kelas/rombel Madin (`1–3 Tsanawiyah Putri`, `1–2 Aliyah`, `3 Aliyah A`, `3 Aliyah B`, dst.) beserta urutan tampil dan penempatan santri di dalamnya.

* Klik detail pada kelas langsung menampilkan **Daftar Santri Aktif di Kelas Tersebut** dan daftar mata pelajaran/kitab yang diajarkan.

#### C.6 Data Mata Pelajaran & Kitab

* Memetakan daftar mata pelajaran/kitab pada masing-masing kelas: **Kelas**, **Nama Mata Pelajaran**, **Nama Kitab** *(opsional/spesifik bila satu mapel terdiri dari beberapa kitab dalam satu kelas)*, **Guru Pengampu**, dan **Nomor Urut Tampil** pada rapor.

#### C.7 Data Wali Kelas

* Pemetaan guru ke kelas sebagai wali kelas dilengkapi **sakelar Aktif / Nonaktif** agar mudah dinonaktifkan bila tidak digunakan.

### Modul D: Manajemen Akademik & Pengaturan Ujian (`/admin/akademik/*`)

Modul ini mengatur **dapur pengolahan nilai** sebelum menjadi **Nilai Akhir Rapor**:

#### D.1 Pengaturan Komponen Ujian & Skema Rumus Nilai Akhir

* **Daftar Komponen Pengolahan Ujian:**

  * Tersedia **Default Set** bawaan Madin: **Musyafahah** dan **Kitabah** (Katabah).

  * Admin dapat menambah komponen ujian lain sesuai kebutuhan (seperti `UH1`, `UH2`, `UH3`, `Ujian Tulis`, `Musyafahah`, `Kitabah`), mengatur urutan, maupun mengaktifkan/menonaktifkannya.

* **Pilihan Skema Rumus Nilai Akhir Mapel:**

  1. **Mode Rata-Rata Semua Komponen Aktif:**
     

     $$
     \text{Nilai Akhir Mapel} = \frac{\sum_{i=1}^{n} \text{Nilai Komponen}_i}{n}
     $$

     
     *(Untuk default set Musyafahah & Kitabah, otomatis menjadi* $\frac{\text{Musyafahah} + \text{Katabah}}{2}$*).*

  2. **Mode Persentase / Bobot Kustom (*Custom Weight*):**
     Admin menentukan persentase bobot ($w_i$) tiap komponen ujian aktif dengan validasi total bobot wajib sama dengan **`100%`**:
     

     $$
     \text{Nilai Akhir Mapel} = \sum_{i=1}^{n} \left(\text{Nilai Komponen}_i \times \frac{w_i}{100}\right)
     $$

#### D.2 Pengaturan Rentang Predikat & Keterangan Otomatis

* Admin dapat mengonfigurasi rentang nilai (misal `90–100`, `80–89`, `70–79`, `<70`) untuk menghasilkan **Predikat** (`A`, `B`, `C`, `D`) dan **Keterangan** deskriptif secara otomatis pada tabel mata pelajaran rapor.

### Modul E: Input Nilai — Submenu Dinamis per Kelas (`/admin/input-nilai/{classId}`)

Saat menu **Input Nilai** dibuka, muncul **submenu dinamis daftar kelas** yang disesuaikan dengan hak akses pengguna (**Super Admin** melihat semua kelas; **Admin Kelas** hanya melihat kelas yang ditugaskan kepadanya).

Di dalam halaman kelas terpilih tersedia **4 tab/bagian kerja berurutan**:

#### E.1 Tab 1: Input Nilai Mata Pelajaran & Ujian (Proses Pengolahan $\rightarrow$ Nilai Rapor)

* **Urutan Mapel Konsisten:** Daftar mata pelajaran/kitab di kelas tersebut ditampilkan berurutan sesuai pengaturan pada Master Data.

* **Input Langsung di Tabel Kelas:**

  * Menampilkan daftar santri aktif di kelas tersebut dengan kolom input untuk setiap komponen ujian aktif (`UH1`, `UH2`, `UH3`, `Musyafahah`, `Kitabah`), validasi angka `0–100`, serta kolom **Nilai Akhir Rapor**, **Predikat**, dan **Keterangan** yang terhitung otomatis secara *real-time*.

* **Ekspor & Impor Nilai (1 Mapel atau Beberapa Mapel Sekaligus):**

  * **Ekspor Template / Nilai:** Admin dapat memilih mengekspor **1 mata pelajaran/kitab** saja atau mencentang **beberapa mata pelajaran/kitab sekaligus** (hingga seluruh mapel di kelas tersebut) ke dalam file spreadsheet (`.xlsx`/`.csv`).

  * **Impor Nilai Massal:** Mengunggah kembali file yang sudah diisi; sistem mencocokkan data berdasarkan **8-digit NIS**, otomatis menghitung ulang **Nilai Akhir**, **Predikat**, dan **Keterangan**, menampilkan pratinjau hasil impor, lalu menyimpannya sekaligus.

#### E.2 Tab 2: Input Aspek Nilai Target *(Wajib di Semua Kelas — Sesuai Acuan Inti PRD)*

Berlaku wajib dan seragam untuk **seluruh kelas** di Madin, dengan urutan tampilan mengikuti **Layout Setting**:

1. **Kelengkapan / Progres Kitab:** Pencatatan ringkas kitab mana yang sudah lengkap dan mana yang belum lengkap pada kelas tersebut.

2. **Setoran Hafalan:** Pencatatan capaian/progres setoran hafalan santri pada semester berjalan.

3. **Catatan Keamanan / Pelanggaran:** Penanda ada/tidaknya pelanggaran keamanan/ketertiban, status penyelesaian (*sudah diselesaikan* / *belum diselesaikan*), serta catatan denda yang relevan.

4. **Kehadiran, Kedisiplinan & Ketertiban:** Rekap kehadiran (`Sakit`, `Izin`, `Alpa`) serta catatan kedisiplinan dan ketertiban santri.

#### E.3 Tab 3: Catatan Wali Kelas

* Form input catatan pembinaan, motivasi, dan evaluasi sikap/belajar untuk masing-masing santri di kelas tersebut.

#### E.4 Tab 4: Keputusan Kenaikan Kelas & Kelulusan *(Hanya Aktif di Semester 2)*

* **Aturan Ketat:** Tab ini **hanya muncul dan dapat diisi saat periode aktif adalah `Semester 2`**. Pada `Semester 1`, fitur ini tidak tampil dan tidak aktif.

* **Opsi Keputusan:**

  * Kelas non-akhir (`1–2 Tsanawiyah Putri`, `1–2 Aliyah`): **Naik ke Kelas ...** atau **Tinggal di Kelas ...**.

  * Kelas akhir (`3 Tsanawiyah Putri`, `3 Aliyah A`, `3 Aliyah B`): **Lulus** atau **Belum Lulus**.

### Modul F: Pengolahan Rapor (`/admin/pengolahan/*`)

#### F.1 Rekap Nilai per Kelas & per Mata Pelajaran (Pemantauan Progres)

* Menampilkan **matriks rekap nilai akhir** seluruh santri pada kelas terpilih di semua mata pelajaran/kitab, lengkap dengan **Total Jumlah Nilai**, **Rata-Rata Nilai**, dan **Peringkat Kelas**.

* **Pemantauan Progres Pengisian:**

  * Menampilkan indikator progres per mata pelajaran/kitab maupun per kelas (misal: `27/30 Santri Terisi — 90%`).

  * Menyediakan filter cepat **"Tampilkan yang Belum Lengkap / Kosong"** agar operator langsung mendeteksi mapel atau santri mana yang nilainya belum selesai diinput.

#### F.2 Validasi Data & Kelayakan Rapor

* Tahap pemeriksaan kelengkapan (*checkpoint*) sebelum rapor diterbitkan atau dicetak.

* Memeriksa secara otomatis kelengkapan seluruh nilai mapel, **Aspek Nilai Target**, **Catatan Wali Kelas**, serta **Keputusan Kenaikan/Kelulusan** (khusus Semester 2).

* Operator dapat menandai status data santri/kelas menjadi **`TERVALIDASI`** setelah pemeriksaan selesai.

### Modul G: Rilis, WhatsApp & Cetak Rapdig (`/admin/rilis-cetak/*`)

#### G.1 Manajemen Status Tayang Rapor & Kustomisasi Status

* **CRUD Master Status Rapor:** Admin dapat menambah status baru, mengubah judul/label, mengedit redaksi pesan & arahan tindak lanjut, mengatur urutan, serta mengaktifkan/menonaktifkan status.

* **Kontrol Tampil Leger Kelas:** Sakelar untuk mengaktifkan/menonaktifkan tombol **"Lihat Leger Satu Kelas"** di Portal Wali Santri.

* **Status Bawaan Sistem (Dapat Dikustomisasi):**

  * `TERBIT` *(Rapor terbit, dapat dilihat/diunduh wali santri)*

  * `TAHAP_MUSYAFAHAH` *(Masih tahap ujian Musyafahah)*

  * `TAHAP_KITABAH` *(Masih tahap ujian Kitabah)*

  * `BELUM_BLANKO` *(Belum menyelesaikan blanko persyaratan ujian)*

  * `BELUM_ADMINISTRASI` *(Belum menyelesaikan administrasi/pembayaran)*

  * `TIDAK_IKUT_UJIAN` *(Tidak mengikuti ujian)*

* **Penerapan Status:** Dapat diterapkan **massal satu kelas**, lalu diberikan **pengecualian individu per santri** untuk santri tertentu yang masih ditahan.

#### G.2 Kirim WA Link Rapor ke Orang Tua / Wali

* Mengambil nomor WA dari Master Data Santri. Jika santri belum memiliki nomor WA (karena opsional sementara di tahap awal), sistem menandainya sebagai *"Nomor WA belum diisi"* dan melewatinya dengan aman.

* Menyusun pesan WhatsApp siap kirim berisi sapaan wali santri, nama santri (KAPITAL), kelas, informasi status rapor, serta **tautan langsung (deep link) ke halaman utama Rapdig anak tersebut** (`/?kelas={classId}&nis={nis}`).

* Mendukung pengiriman **per santri** (1 klik membuka WhatsApp dengan pesan terisi otomatis) maupun **antrean kirim massal per kelas** dengan penanda status pengiriman.

#### G.3 Pusat Cetak & Unduh PDF Rapdig *(Dengan QR Code Pengesahan)*

Mendukung cetak langsung dan **Unduh PDF** baik **per siswa**, **per kelas**, maupun **cetak massal** dengan **3 pilihan paket cetak**:

1. **Paket Pembuka — Cetak Cover & Identitas Peserta Didik:**

   * **Halaman Cover Rapor:**

     * Judul: **R A P O R — LAPORAN HASIL BELAJAR PESERTA DIDIK**

     * Lembaga: **MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM** + alamat lengkap lembaga & logo/kop sesuai **Layout Setting**.

     * Kotak Identitas Cover: **Nama Santri (KAPITAL)** dan **NIS (8 digit)**.

     * Footer Cover: **YAYASAN WAHYU HIDAYATUL ISLAM — SK KEMENKUMHAM NOMOR AHU-0014475.AH.01.04.TAHUN 2015** (atau gambar footer dari **Layout Setting**).

   * **Halaman Identitas Peserta Didik:**

     * Menampilkan biodata peserta didik secara terstruktur (Nama Lengkap, NIS, Tempat & Tanggal Lahir, Anak Ke, Jumlah Saudara, Jenis Kelamin, Alamat Jalan/Dusun, RT/RW, Kelurahan/Desa, Kecamatan, Kabupaten/Kota, Provinsi, Kode Pos, Tanggal Masuk, Nama Ayah, Nama Ibu, serta **kolom tambahan dinamis** seperti Nomor KK/NIK/Wali Santri yang dipilih Admin di **Layout Setting**).

     * Bagian bawah menampilkan **QR Code Penandatangan Digital** (jika diaktifkan pada Layout Setting untuk halaman Identitas).

   * *(Bisa dicetak Cover saja, Identitas saja, atau keduanya sekaligus).*

2. **Paket Lembar Nilai — Cetak / Unduh PDF Lembar Nilai (Mulai Semester 1):**

   * Disusun berurutan **mulai dari Semester 1** sebagai pembuka riwayat nilai, dan berlanjut ke semester berikutnya (`Semester 2`, dst.):

     * **Header & Biodata Santri:** Kop lembaga, judul laporan hasil belajar, identitas santri (`Nama Santri`, `NIS`, `Jenis Kelamin`, `Kelas`, `Semester`, `Tahun Pelajaran`).

     * **Tabel Nilai Mata Pelajaran / Kitab *(Fokus Tabel Penilaian Ujian)*:** Kolom `No` | `Mata Pelajaran / Kitab` | `Nilai` *(hasil olahan komponen ujian)* | `Predikat` | `Keterangan`, diikuti baris **Total Jumlah Nilai** dan **Rata-Rata Nilai**.

     * **Blok Aspek Nilai Target *(Sesuai Acuan Inti PRD & Layout Setting)*:** Menampilkan **Kelengkapan / Progres Kitab**, **Setoran Hafalan**, **Catatan Keamanan / Pelanggaran** (status penyelesaian & catatan denda), serta **Kehadiran, Kedisiplinan & Ketertiban**.

     * **Blok Catatan & Keputusan:** Kotak **Catatan Wali Kelas**, serta kotak **Keputusan Kenaikan Kelas / Kelulusan** yang **hanya muncul pada Semester 2**.

     * **Blok Pengesahan QR Code Digital & Footer:** Menampilkan **QR Code** masing-masing penandatangan yang aktif (misalnya *Kepala Madrasah*, *Kepala Pondok*, *Sekretaris*, dll.) beserta nama & jabatannya, diikuti keterangan resmi *"Dibuat oleh Rapdig (Rapor Digital) Madrasah Diniyah - Sekretariat Pondok Pesantren Wahyu Hidayatul Islam"* dan gambar footer kustom bila diunggah di **Layout Setting**.

3. **Paket Buku Rapor Lengkap:**

   * Menggabungkan **Cover Rapor + Identitas Peserta Didik + Lembar Nilai Semester** dalam satu paket cetak / unduh PDF utuh.

### Modul H: Layout Setting, Pengguna & Pengaturan Sistem (`/admin/pengaturan/*`)

#### H.1 Layout Setting (Kop, Logo, Footer, QR Penandatangan, Identitas & Aspek Target)

1. **Upload Aset Visual (Kop, Logo & Footer):**

   * **Upload Kop Rapor:** Unggah gambar kop/header resmi Madin (PNG/JPG/WebP) dengan *live preview*.

   * **Upload Logo Lembaga:** Unggah logo Pondok Pesantren Wahyu Hidayatul Islam untuk Cover Rapor, Portal Wali Santri, Halaman Validasi QR, Halaman Login Admin, dan Panel Admin.

   * **Upload Footer Rapor:** Unggah gambar footer (banner kaki halaman) atau atur teks footer serta sakelar penempatannya pada **Cover**, **Identitas Peserta Didik**, **Lembar Nilai Rapor**, dan **Portal Cek Rapor**.

   * **Pengaturan Kertas & Margin:** Pilihan ukuran kertas (`A4` / `F4`) dan margin cetak.

2. **Manajemen QR Code Penandatangan Digital (Tautan Validasi Kustom):**

   * Admin dapat menambah, mengedit, mengurutkan, dan mengaktifkan/menonaktifkan daftar **Penandatangan Digital** (contoh: *Kepala Madrasah*, *Kepala Pondok*, *Sekretaris*, dll.).

   * **Atribut Penandatangan:**

     * **Nama Lengkap Penandatangan** (**HURUF KAPITAL**)

     * **Jabatan** (misal: `KEPALA MADRASAH DINIYAH`, `KEPALA PONDOK PESANTREN`, `SEKRETARIS`)

     * **Nomor Identitas / NIY** (opsional)

     * **Slug / Link Validasi Kustom** (Admin mengisi *slug* tautan pendek sesuai keinginan, misal: `kepala-madin`, `kepala-pondok`, `sekretaris` $\rightarrow$ menghasilkan URL `{domain}/ttd/kepala-madin`, dengan validasi agar tidak ada slug duplikat).

     * **Penempatan Tampil:** Sakelar untuk memilih apakah QR Code penandatangan tersebut tampil pada **Lembar Nilai Rapor** dan/atau **Halaman Identitas Peserta Didik**.

   * Sistem membangkitkan **QR Code** otomatis secara *real-time* untuk setiap penandatangan aktif, lengkap dengan tombol pratinjau halaman validasi.

3. **Kustomisasi Kolom Halaman Identitas Peserta Didik:**

   * Admin dapat memilih, menambah, menyembunyikan, mengubah label tampilan, dan mengurutkan **field biodata mana saja dari Master Data Santri** yang ditampilkan pada halaman **Identitas Peserta Didik** (misalnya menambahkan **Nomor KK**, **NIK**, **NISN**, **Nama Wali Santri**, **No. WA Wali**, dll.).

4. **Pengaturan Susunan Aspek Nilai Target:**

   * Mengatur urutan tampil dan label komponen **Aspek Nilai Target** (`Kelengkapan Kitab`, `Setoran Hafalan`, `Catatan Keamanan/Pelanggaran`, `Kehadiran/Kedisiplinan/Ketertiban`) agar seragam antara form input dan cetakan rapor.

#### H.2 Manajemen Pengguna, Hak Akses & Log Aktivitas

* **Manajemen Akun Admin:** Membuat akun **Super Admin** dan **Admin Kelas** (username, password login, nama lengkap KAPITAL, dan penugasan satu atau beberapa kelas bagi Admin Kelas), dilengkapi fitur ubah/reset password.

* **Log Aktivitas (Audit Trail):** Mencatat seluruh aktivitas penting secara otomatis (waktu, aktor/pengguna, jenis aksi seperti login admin, ubah nilai, impor massal, ubah status rapor, ubah penandatangan QR, atau perubahan master data).

#### H.3 Backup & Restore Data

* **Ekspor & Pemulihan JSON per Kategori:** Admin dapat mengunduh cadangan data dalam format `.json` yang dikelompokkan berdasarkan kategori (**Master Data**, **Data Nilai & Aspek Target**, **Pengaturan Sistem, QR Signer & Layout Setting**) serta memulihkannya (*restore*) kapan saja.

## 7. Kebutuhan Non-Fungsional

1. **Kinerja & Responsivitas:** Antarmuka responsif (nyaman diakses melalui laptop/PC oleh admin maupun ponsel pintar oleh wali santri saat membuka Portal Cek Rapdig dan halaman validasi QR).

2. **Keamanan Sesi & Proteksi Rute:** Seluruh rute `/admin/*` tertutup bagi pengguna publik dan hanya dapat diakses setelah autentikasi valid pada `/login`.

3. **Konsistensi Cetak (Print-Ready CSS):** Tata letak Cover, Identitas Peserta Didik, dan Lembar Nilai Rapor dirancang presisi dengan aturan *page-break* bersih agar tidak terpotong saat dicetak atau diekspor ke PDF.

4. **Portabilitas Data Bertahap:** Struktur data disiapkan agar berjalan penuh dalam mode *standalone* terlebih dahulu, kemudian mudah disinkronkan ke **Firebase Firestore**, dan siap untuk *deployment* di **Vercel** maupun migrasi ke **MySQL**.

## 8. Kriteria Keberhasilan Produk (Acceptance Criteria)

* \[ \] Membuka alamat utama **Rapdig** (`/`) langsung menampilkan **Portal Wali Santri (Cek Rapdig)** dengan tombol **"Login Admin"** menuju halaman `/login`.

* \[ \] Wali santri dapat mengecek rapor melalui verifikasi 3 langkah (`Kelas` $\rightarrow$ `Nama Santri` $\rightarrow$ `NIS 8 digit`) maupun melalui **tautan langsung WhatsApp**, dan sistem konsisten mengunci nilai apabila status santri bukan `TERBIT`.

* \[ \] Saat rapor berstatus `TERBIT`, wali santri dapat mengunduh PDF rapor serta menekan tombol **"Lihat Leger Satu Kelas"** untuk melihat perbandingan nilai dan peringkat seluruh santri di kelas tersebut dengan **baris anaknya otomatis disorot (*highlighted*)**.

* \[ \] Pengelola hanya dapat masuk ke **Panel Kontrol Admin Rapdig (`/admin/*`)** setelah berhasil login melalui halaman `/login`, dan **Admin Kelas** hanya melihat kelas yang ditugaskan kepadanya.

* \[ \] Pemindaian **QR Code** pengesahan digital pada rapor mengarah ke **link validasi kustom** (`/ttd/{custom-slug}`) dan menampilkan halaman verifikasi identitas resmi (*Kepala Madrasah*, *Kepala Pondok*, *Sekretaris*, dll.).

* \[ \] Data santri dapat disimpan dan diimpor meskipun **Nomor WA** masih kosong pada tahap awal, dan saat diisi tetap tervalidasi minimal 10 digit serta otomatis menghasilkan tautan WA rapor.

* \[ \] Pengaturan Ujian dapat mengolah komponen ujian (`UH1`, `UH2`, `UH3`, `Musyafahah`, `Kitabah`) dengan rumus **rata-rata** maupun **persentase bobot**, dan menghasilkan **1 Nilai Akhir**, **Predikat**, dan **Keterangan** pada tabel nilai rapor.

* \[ \] **Impor & Ekspor Nilai** berfungsi baik untuk **1 mata pelajaran** maupun **beberapa mata pelajaran sekaligus**.

* \[ \] **Aspek Nilai Target** (`Kelengkapan Kitab`, `Setoran Hafalan`, `Catatan Keamanan/Pelanggaran`, `Kehadiran/Kedisiplinan/Ketertiban`) berjalan seragam di semua kelas, dan **Keputusan Kenaikan Kelas / Kelulusan** hanya aktif pada **Semester 2**.

* \[ \] Admin dapat mengunggah **Kop, Logo, dan Footer**, mengelola **QR Code Penandatangan Digital**, mengatur kolom dinamis **Identitas Peserta Didik**, serta mencetak paket **Cover**, **Identitas Peserta Didik**, dan **Lembar Nilai mulai Semester 1**.