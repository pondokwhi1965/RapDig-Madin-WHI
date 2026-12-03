# Catatan Keputusan Teknis — Rapdig (Rapor Digital) MyWHI

1. **Field `print_margin_mm` pada `LayoutSettings`:** Ditambahkan untuk memenuhi kebutuhan pengaturan margin cetak pada PRD H.1 (1), dengan nilai default `12` mm.
2. **Field `id` pada `ReportStatusMaster`:** Selain `code` sebagai kunci bisnis unik, entitas `ReportStatusMaster` menyertakan `id` (= `code`) dan `created_at`/`updated_at` agar seragam dengan kontrak `IDataRepository`.
3. **Kredensial Seed Super Admin Awal (Fase 1):** Username `admin`, password awal `admin123` (di-hash SHA-256 saat seed), didokumentasikan di `README.md` untuk segera diganti setelah login pertama.
4. **Placeholder Tahap 2–5:** Rute yang berada di luar cakupan Tahap 1 (Input Nilai, Pengolahan, Rilis & Cetak, Layout Setting, Backup/Restore, Portal Publik lengkap, Validasi QR) disiapkan sebagai halaman placeholder rapi agar navigasi dan proteksi rute dapat diuji penuh pada Tahap 1.
