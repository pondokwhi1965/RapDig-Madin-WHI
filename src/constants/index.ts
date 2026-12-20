import type {
  ClassRoom,
  ExamComponentConfig,
  IdentityFieldConfig,
  Institution,
  PredicateRule,
  ReportStatusMaster,
  TargetAspectConfig,
} from '../types';

export const DB_STORAGE_KEY = 'rapdig_whi_db_v1';
export const DB_SCHEMA_VERSION = 7;
export const IDB_NAME = 'rapdig_whi_assets_v1';
export const IDB_STORE_NAME = 'images';
export const SESSION_STORAGE_KEY = 'rapdig_whi_session_v1';

export const DEFAULT_INSTITUTION: Omit<Institution, 'id' | 'created_at' | 'updated_at'> = {
  foundation_name: 'YAYASAN WAHYU HIDAYATUL ISLAM',
  foundation_sk: 'SK KEMENKUMHAM NOMOR AHU-0014475.AH.01.04.TAHUN 2015',
  school_name: 'MADRASAH DINIYAH PONDOK PESANTREN WAHYU HIDAYATUL ISLAM',
  address:
    'Jl. Raya Kloposawit Krajan, RT005/RW003, Desa Kloposawit, Kec. Candipuro, Kab. Lumajang, Jawa Timur, Kode Pos 67373',
  footer_signature_text:
    'Dibuat oleh Rapdig (Rapor Digital) Madrasah Diniyah - Sekretariat Pondok Pesantren Wahyu Hidayatul Islam',
};

export const DEFAULT_CLASSES: Array<Omit<ClassRoom, 'id' | 'created_at' | 'updated_at'> & { id: string }> = [
  {
    id: 'cls-1-tsanawiyah-pa',
    name: '1 TSANAWIYAH (PA)',
    level_group: 'TSANAWIYAH',
    grade_number: 1,
    gender_category: 'PUTRA',
    is_final_grade: false,
    sort_order: 1,
    is_active: true,
  },
  {
    id: 'cls-2-tsanawiyah-pa',
    name: '2 TSANAWIYAH (PA)',
    level_group: 'TSANAWIYAH',
    grade_number: 2,
    gender_category: 'PUTRA',
    is_final_grade: false,
    sort_order: 2,
    is_active: true,
  },
  {
    id: 'cls-3-tsanawiyah-pa',
    name: '3 TSANAWIYAH (PA)',
    level_group: 'TSANAWIYAH',
    grade_number: 3,
    gender_category: 'PUTRA',
    is_final_grade: true,
    sort_order: 3,
    is_active: true,
  },
  {
    id: 'cls-1-tsanawiyah-pi',
    name: '1 TSANAWIYAH (PI)',
    level_group: 'TSANAWIYAH',
    grade_number: 1,
    gender_category: 'PUTRI',
    is_final_grade: false,
    sort_order: 4,
    is_active: true,
  },
  {
    id: 'cls-2-tsanawiyah-pi',
    name: '2 TSANAWIYAH (PI)',
    level_group: 'TSANAWIYAH',
    grade_number: 2,
    gender_category: 'PUTRI',
    is_final_grade: false,
    sort_order: 5,
    is_active: true,
  },
  {
    id: 'cls-3-tsanawiyah-pi',
    name: '3 TSANAWIYAH (PI)',
    level_group: 'TSANAWIYAH',
    grade_number: 3,
    gender_category: 'PUTRI',
    is_final_grade: true,
    sort_order: 6,
    is_active: true,
  },
  {
    id: 'cls-1-aliyah',
    name: '1 ALIYAH',
    level_group: 'ALIYAH',
    grade_number: 1,
    gender_category: 'CAMPUR',
    is_final_grade: false,
    sort_order: 7,
    is_active: true,
  },
  {
    id: 'cls-2-aliyah',
    name: '2 ALIYAH',
    level_group: 'ALIYAH',
    grade_number: 2,
    gender_category: 'CAMPUR',
    is_final_grade: false,
    sort_order: 8,
    is_active: true,
  },
  {
    id: 'cls-3-aliyah-a',
    name: '3 ALIYAH - A',
    level_group: 'ALIYAH',
    grade_number: 3,
    gender_category: 'CAMPUR',
    is_final_grade: true,
    sort_order: 9,
    is_active: true,
  },
  {
    id: 'cls-3-aliyah-b',
    name: '3 ALIYAH - B',
    level_group: 'ALIYAH',
    grade_number: 3,
    gender_category: 'CAMPUR',
    is_final_grade: true,
    sort_order: 10,
    is_active: true,
  },
];

export const DEFAULT_REPORT_STATUSES: Array<
  Omit<ReportStatusMaster, 'id' | 'created_at' | 'updated_at'>
> = [
  {
    code: 'TERBIT',
    title: 'Rapor Telah Terbit',
    message_body: 'Rapor Digital (Rapdig) hasil belajar santri telah resmi diterbitkan dan dapat dilihat serta diunduh.',
    action_instruction: 'Silakan periksa rincian nilai atau unduh dokumen PDF rapor di bawah ini.',
    is_published: true,
    sort_order: 1,
    is_active: true,
  },
  {
    code: 'TAHAP_MUSYAFAHAH',
    title: 'Masih Tahap Ujian Musyafahah',
    message_body: 'Santri yang bersangkutan masih dalam proses penyelesaian ujian lisan (Musyafahah).',
    action_instruction: 'Mohon menunggu hingga seluruh rangkaian ujian Musyafahah selesai dan nilai divalidasi oleh Madin.',
    is_published: false,
    sort_order: 2,
    is_active: true,
  },
  {
    code: 'TAHAP_KATABAH',
    title: 'Masih Tahap Ujian Katabah',
    message_body: 'Santri yang bersangkutan masih dalam proses penyelesaian ujian tulis (Katabah).',
    action_instruction: 'Mohon menunggu hingga ujian Katabah selesai dan nilai direkap oleh pengurus Madin.',
    is_published: false,
    sort_order: 3,
    is_active: true,
  },
  {
    code: 'BELUM_BLANKO',
    title: 'Belum Menyelesaikan Blanko Persyaratan Ujian',
    message_body: 'Penerbitan rapor ditahan sementara karena santri belum menyelesaikan blanko persyaratan ujian.',
    action_instruction: 'Silakan menghubungi pengurus Madrasah Diniyah atau wali kelas untuk melengkapi blanko persyaratan.',
    is_published: false,
    sort_order: 4,
    is_active: true,
  },
  {
    code: 'BELUM_ADMINISTRASI',
    title: 'Belum Menyelesaikan Administrasi',
    message_body: 'Penerbitan rapor ditahan sementara karena terdapat kewajiban administrasi/pembayaran yang belum diselesaikan.',
    action_instruction: 'Silakan menghubungi Sekretariat / Bendahara Pondok Pesantren Wahyu Hidayatul Islam untuk informasi penyelesaian.',
    is_published: false,
    sort_order: 5,
    is_active: true,
  },
  {
    code: 'TIDAK_IKUT_UJIAN',
    title: 'Tidak Mengikuti Ujian',
    message_body: 'Data rapor belum dapat diterbitkan karena santri tercatat tidak mengikuti ujian pada periode ini.',
    action_instruction: 'Silakan menghubungi pengurus Madrasah Diniyah untuk informasi ujian susulan atau pembinaan.',
    is_published: false,
    sort_order: 6,
    is_active: true,
  },
];

export const DEFAULT_PREDICATE_RULES: PredicateRule[] = [
  { min: 90, max: 100, grade: 'A', desc: 'Mumtaz (Sangat Baik)' },
  { min: 80, max: 89, grade: 'B', desc: 'Jayyid Jiddan (Baik Sekali)' },
  { min: 70, max: 79, grade: 'C', desc: 'Jayyid (Baik)' },
  { min: 0, max: 69, grade: 'D', desc: 'Maqbul (Perlu Bimbingan)' },
];

export const DEFAULT_EXAM_COMPONENTS: ExamComponentConfig[] = [
  { code: 'MUSYAFAHAH', label: 'Musyafahah', weight: 50, active: true, sort_order: 1 },
  { code: 'KATABAH', label: 'Katabah', weight: 50, active: true, sort_order: 2 },
  { code: 'UH1', label: 'Ulangan Harian 1', weight: 0, active: false, sort_order: 3 },
  { code: 'UH2', label: 'Ulangan Harian 2', weight: 0, active: false, sort_order: 4 },
  { code: 'UH3', label: 'Ulangan Harian 3', weight: 0, active: false, sort_order: 5 },
  { code: 'UJIAN_TULIS', label: 'Ujian Tulis', weight: 0, active: false, sort_order: 6 },
];

export const DEFAULT_TARGET_ASPECTS_CONFIG: TargetAspectConfig[] = [
  { key: 'tashihul_qur_an', label: "Tashihul Qur'an", visible: true, sort_order: 1 },
  { key: 'kitab', label: 'Kelengkapan Kitab', visible: true, sort_order: 2 },
  { key: 'hafalan', label: 'Setoran Hafalan', visible: true, sort_order: 3 },
  { key: 'keamanan', label: 'Catatan Keamanan / Denda Pelanggaran', visible: true, sort_order: 4 },
  { key: 'kehadiran', label: 'Kehadiran', visible: true, sort_order: 5 },
];

export const DEFAULT_IDENTITY_FIELDS_CONFIG: IdentityFieldConfig[] = [
  { key: 'full_name', label: 'Nama Lengkap', visible: true, sort_order: 1 },
  { key: 'nis', label: 'Nomor Induk Santri (NIS)', visible: true, sort_order: 2 },
  { key: 'birth_info', label: 'Tempat & Tanggal Lahir', visible: true, sort_order: 3 },
  { key: 'child_order', label: 'Anak Ke', visible: true, sort_order: 4 },
  { key: 'siblings_count', label: 'Jumlah Saudara', visible: true, sort_order: 5 },
  { key: 'gender', label: 'Jenis Kelamin', visible: true, sort_order: 6 },
  { key: 'address_full', label: 'Alamat Lengkap', visible: true, sort_order: 7 },
  { key: 'entry_date', label: 'Tanggal Masuk', visible: true, sort_order: 8 },
  { key: 'father_name', label: 'Nama Ayah', visible: true, sort_order: 9 },
  { key: 'mother_name', label: 'Nama Ibu', visible: true, sort_order: 10 },
  { key: 'e_id', label: 'E-ID Santri', visible: false, sort_order: 11 },
  { key: 'nik', label: 'NIK', visible: false, sort_order: 12 },
  { key: 'kk_number', label: 'Nomor KK', visible: false, sort_order: 13 },
  { key: 'nisn', label: 'NISN', visible: false, sort_order: 14 },
  { key: 'previous_school', label: 'Asal Sekolah', visible: false, sort_order: 15 },
  { key: 'asrama', label: 'Asrama', visible: false, sort_order: 16 },
  { key: 'formal_education_level', label: 'Jenjang Pendidikan Formal', visible: false, sort_order: 17 },
  { key: 'formal_class', label: 'Kelas Formal', visible: false, sort_order: 18 },
  { key: 'guardian_name', label: 'Nama Wali Santri', visible: false, sort_order: 19 },
  { key: 'guardian_wa', label: 'No. WA Wali', visible: false, sort_order: 20 },
  { key: 'email', label: 'Email', visible: false, sort_order: 21 },
];

export const INDIVIDUAL_RELEASE_STATUSES: Array<{
  id: string;
  code: 'TERBIT' | 'TIDAK_IKUT_UJIAN' | 'BELUM_BLANKO' | 'BELUM_ADMIN';
  title: string;
  is_published: boolean;
  message_body: string;
  action_instruction: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}> = [
  {
    id: 'TERBIT',
    code: 'TERBIT',
    title: 'Terbit',
    is_published: true,
    message_body: 'Rapor hasil capaian belajar santri telah diterbitkan.',
    action_instruction: null,
    sort_order: 1,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'TIDAK_IKUT_UJIAN',
    code: 'TIDAK_IKUT_UJIAN',
    title: 'Tidak Mengikuti Ujian',
    is_published: false,
    message_body: 'Santri yang bersangkutan tidak mengikuti ujian pada periode ini.',
    action_instruction:
      'Silakan hubungi wali kelas atau pengurus Madin untuk informasi lebih lanjut.',
    sort_order: 2,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'BELUM_BLANKO',
    code: 'BELUM_BLANKO',
    title: 'Belum Menyelesaikan Blanko Persyaratan',
    is_published: false,
    message_body:
      'Santri yang bersangkutan belum menyelesaikan blanko persyaratan ujian/rapor.',
    action_instruction:
      'Mohon segera menyelesaikan blanko persyaratan di sekretariat Madin.',
    sort_order: 3,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'BELUM_ADMIN',
    code: 'BELUM_ADMIN',
    title: 'Belum Menyelesaikan Administrasi',
    is_published: false,
    message_body: 'Santri yang bersangkutan belum menyelesaikan administrasi madrasah.',
    action_instruction:
      'Mohon segera menyelesaikan administrasi di bagian keuangan / sekretariat Madin.',
    sort_order: 4,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
];

export const DEFAULT_PORTAL_UNPUBLISHED_STATUSES = [
  {
    code: 'BELUM_DIBUKA',
    shortLabel: 'Belum Dibuka',
    title: 'Cek Rapor Belum Dibuka',
    message:
      'Akses pengecekan rapor digital untuk periode ini belum dibuka oleh Madrasah. Mohon menunggu informasi resmi selanjutnya.',
  },
  {
    code: 'MASIH_UJIAN',
    shortLabel: 'Masih Ujian',
    title: 'Masih Dalam Masa Ujian',
    message:
      'Santri saat ini masih dalam masa pelaksanaan ujian. Pengecekan rapor digital akan dibuka setelah seluruh rangkaian ujian selesai.',
  },
  {
    code: 'MASIH_PROSES_INPUT',
    shortLabel: 'Masih dalam Proses Input',
    title: 'Masih Dalam Proses Input Nilai',
    message:
      'Nilai ujian dan kelengkapan rapor sedang dalam proses penginputan serta verifikasi oleh pengampu dan wali kelas.',
  },
];

export const PORTAL_UNPUBLISHED_PRESETS: Record<
  'BELUM_DIBUKA' | 'MASIH_UJIAN' | 'MASIH_PROSES_INPUT' | 'CUSTOM',
  { shortLabel: string; title: string; message: string }
> = {
  BELUM_DIBUKA: {
    shortLabel: 'Belum Dibuka',
    title: 'Cek Rapor Belum Dibuka',
    message:
      'Akses pengecekan rapor digital untuk periode ini belum dibuka oleh Madrasah. Mohon menunggu informasi resmi selanjutnya.',
  },
  MASIH_UJIAN: {
    shortLabel: 'Masih Ujian',
    title: 'Masih Dalam Masa Ujian',
    message:
      'Santri saat ini masih dalam masa pelaksanaan ujian. Pengecekan rapor digital akan dibuka setelah seluruh rangkaian ujian selesai.',
  },
  MASIH_PROSES_INPUT: {
    shortLabel: 'Masih dalam Proses Input',
    title: 'Masih Dalam Proses Input Nilai',
    message:
      'Nilai ujian dan kelengkapan rapor sedang dalam proses penginputan serta verifikasi oleh pengampu dan wali kelas.',
  },
  CUSTOM: {
    shortLabel: 'Custom / Manual',
    title: 'Rapor Belum Ditayangkan',
    message:
      'Informasi pengecekan rapor digital saat ini belum tersedia. Silakan hubungi sekretariat madrasah untuk informasi lebih lanjut.',
  },
};
