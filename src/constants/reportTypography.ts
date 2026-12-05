import type React from 'react';
import type { ReportTypographyConfig, TextStyleConfig } from '../types';

export const DEFAULT_REPORT_TYPOGRAPHY: ReportTypographyConfig = {
  cover_title: { font_size_px: 44, bold: true, italic: false },
  cover_subtitle: { font_size_px: 19, bold: true, italic: false },
  cover_institution_main: { font_size_px: 28, bold: true, italic: false },
  cover_institution_sub: { font_size_px: 17, bold: true, italic: false },
  cover_address: { font_size_px: 12, bold: false, italic: false },
  cover_student_name: { font_size_px: 18, bold: true, italic: false },
  cover_foundation_name: { font_size_px: 15, bold: true, italic: false },
  cover_foundation_sk: { font_size_px: 13, bold: true, italic: false },
  kop_foundation: { font_size_px: 15, bold: true, italic: false },
  kop_school: { font_size_px: 14, bold: true, italic: false },
  kop_address: { font_size_px: 11, bold: false, italic: false },
  identity_title: { font_size_px: 18, bold: true, italic: false },
  identity_body: { font_size_px: 13, bold: false, italic: false },
  transcript_title: { font_size_px: 26, bold: true, italic: false },
  transcript_subtitle: { font_size_px: 17, bold: true, italic: false },
  transcript_biodata: { font_size_px: 12, bold: false, italic: false },
  transcript_section_title: { font_size_px: 12, bold: true, italic: false },
  transcript_table_header: { font_size_px: 12, bold: true, italic: false },
  transcript_table_body: { font_size_px: 12, bold: false, italic: false },
  signature_position: { font_size_px: 11, bold: true, italic: false },
  signature_name: { font_size_px: 12, bold: true, italic: false },
  signature_niy: { font_size_px: 10, bold: false, italic: false },
};

export interface TypographyFieldMeta {
  key: keyof ReportTypographyConfig;
  label: string;
  sample: string;
  minPx?: number;
  maxPx?: number;
}

export interface TypographyGroupMeta {
  title: string;
  description: string;
  fields: TypographyFieldMeta[];
}

export const TYPOGRAPHY_GROUPS: TypographyGroupMeta[] = [
  {
    title: 'A. Halaman Cover Rapor',
    description: 'Mengatur ukuran huruf, tebal (bold), dan miring (italic) seluruh teks pada sampul depan rapor.',
    fields: [
      { key: 'cover_title', label: 'Judul Utama Cover', sample: 'RAPOR', minPx: 20, maxPx: 72 },
      { key: 'cover_subtitle', label: 'Subjudul Cover', sample: 'LAPORAN HASIL BELAJAR PESERTA DIDIK', minPx: 10, maxPx: 36 },
      { key: 'cover_institution_main', label: 'Nama Lembaga Utama', sample: 'MADRASAH DINIYAH', minPx: 12, maxPx: 48 },
      { key: 'cover_institution_sub', label: 'Sub-Nama Lembaga', sample: 'PONDOK PESANTREN WAHYU HIDAYATUL ISLAM', minPx: 10, maxPx: 32 },
      { key: 'cover_address', label: 'Alamat Lembaga di Cover', sample: 'Jl. Raya Kloposawit Krajan...', minPx: 8, maxPx: 22 },
      { key: 'cover_student_name', label: 'Nama Santri di Kotak Cover', sample: 'AHMAD FAUZI', minPx: 12, maxPx: 32 },
      { key: 'cover_foundation_name', label: 'Nama Yayasan di Cover', sample: 'YAYASAN WAHYU HIDAYATUL ISLAM', minPx: 10, maxPx: 28 },
      { key: 'cover_foundation_sk', label: 'Nomor SK Yayasan di Cover', sample: 'SK KEMENKUMHAM NOMOR ...', minPx: 8, maxPx: 24 },
    ],
  },
  {
    title: 'B. Kop Lembaga & Halaman Identitas',
    description: 'Mengatur teks Kop (jika tanpa gambar kop) serta judul dan isian biodata pada Halaman Identitas Santri.',
    fields: [
      { key: 'kop_foundation', label: 'Nama Yayasan pada Kop', sample: 'YAYASAN WAHYU HIDAYATUL ISLAM', minPx: 10, maxPx: 28 },
      { key: 'kop_school', label: 'Nama Lembaga pada Kop', sample: 'MADRASAH DINIYAH PP. WHI', minPx: 10, maxPx: 28 },
      { key: 'kop_address', label: 'Alamat Lembaga pada Kop', sample: 'Jl. Raya Kloposawit...', minPx: 8, maxPx: 20 },
      { key: 'identity_title', label: 'Judul Halaman Identitas', sample: 'IDENTITAS PESERTA DIDIK', minPx: 12, maxPx: 32 },
      { key: 'identity_body', label: 'Isian Tabel Biodata Santri', sample: 'Nama Lengkap : Ahmad Fauzi', minPx: 9, maxPx: 22 },
    ],
  },
  {
    title: 'C. Halaman Transkrip Nilai',
    description: 'Mengatur judul transkrip, biodata ringkas, judul seksi (A/B/C/D), header tabel, dan isian nilai/target.',
    fields: [
      { key: 'transcript_title', label: 'Judul Utama Transkrip', sample: 'TRANSKRIP NILAI', minPx: 14, maxPx: 44 },
      { key: 'transcript_subtitle', label: 'Subjudul Transkrip', sample: 'LAPORAN HASIL CAPAIAN BELAJAR', minPx: 10, maxPx: 30 },
      { key: 'transcript_biodata', label: 'Biodata Ringkas Santri', sample: 'Nama Santri : Ahmad Fauzi', minPx: 9, maxPx: 20 },
      { key: 'transcript_section_title', label: 'Judul Seksi (A, B, C, D)', sample: 'A. Nilai Hasil Ujian', minPx: 9, maxPx: 22 },
      { key: 'transcript_table_header', label: 'Header Tabel Nilai', sample: 'No | Mata Pelajaran | Nilai', minPx: 8, maxPx: 20 },
      { key: 'transcript_table_body', label: 'Isian Tabel Nilai & Target', sample: 'Fathul Qorib | 92 | Mumtaz', minPx: 8, maxPx: 20 },
    ],
  },
  {
    title: 'D. Tanda Tangan (TTD)',
    description: 'Mengatur ukuran huruf, tebal (bold), dan miring (italic) pada blok tanda tangan & QR Signer.',
    fields: [
      { key: 'signature_position', label: 'Jabatan / Keterangan TTD', sample: 'Kepala Madrasah Diniyah', minPx: 8, maxPx: 22 },
      { key: 'signature_name', label: 'Nama Penandatangan', sample: 'Ust. Ahmad Fauzi', minPx: 8, maxPx: 24 },
      { key: 'signature_niy', label: 'Nomor Identitas (NIY)', sample: 'NIY. 19650101', minPx: 8, maxPx: 18 },
    ],
  },
];

export function mergeReportTypography(
  partial?: Partial<ReportTypographyConfig>
): ReportTypographyConfig {
  const merged = { ...DEFAULT_REPORT_TYPOGRAPHY };
  if (!partial) return merged;
  for (const key of Object.keys(DEFAULT_REPORT_TYPOGRAPHY) as Array<keyof ReportTypographyConfig>) {
    if (partial[key]) {
      merged[key] = {
        ...DEFAULT_REPORT_TYPOGRAPHY[key],
        ...partial[key],
      };
    }
  }
  return merged;
}

export function resolveTextStyle(
  partial: Partial<ReportTypographyConfig> | undefined,
  key: keyof ReportTypographyConfig
): TextStyleConfig {
  return partial?.[key]
    ? { ...DEFAULT_REPORT_TYPOGRAPHY[key], ...partial[key] }
    : DEFAULT_REPORT_TYPOGRAPHY[key];
}

export function toCssTextStyle(style: TextStyleConfig): React.CSSProperties {
  return {
    fontSize: `${style.font_size_px}px`,
    fontWeight: style.bold ? 700 : 400,
    fontStyle: style.italic ? 'italic' : 'normal',
  };
}
