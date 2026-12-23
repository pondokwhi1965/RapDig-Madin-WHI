import * as XLSX from 'xlsx';
import type {
  ClassRoom,
  ExamComponentConfig,
  ExamSettings,
  Student,
  Subject,
  SubjectGrade,
} from '../types';
import {
  calculateFinalScore,
  formatSubjectDisplayName,
  resolvePredicate,
} from './gradeCalculator';
import { validateAndNormalizeStudent } from './validators';

export { formatSubjectDisplayName };

/**
 * 54 Kolom Header Standar Data Santri MyWHI (sesuai format CSV resmi)
 */
export const STUDENT_EXCEL_HEADERS = [
  'NIS',
  'Nama Lengkap',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Jenis Kelamin',
  'Anak Ke',
  'Jumlah Saudara',
  'NIK',
  'No. KK',
  'Tanggal Registrasi',
  'Kelas Diniyah',
  'Asrama',
  'Asal Sekolah',
  'NPSN Asal',
  'Alamat Sekolah Asal',
  'NISN',
  'Jenjang Pendidikan',
  'Kelas Formal',
  'Alamat',
  'RT',
  'RW',
  'Desa',
  'Kecamatan',
  'Kabupaten/Kota',
  'Provinsi',
  'Kode Pos',
  'Nama Ayah',
  'NIK Ayah',
  'Status Ayah',
  'Tempat Lahir Ayah',
  'Tanggal Lahir Ayah',
  'Pendidikan Ayah',
  'Pekerjaan Ayah',
  'Rata-Rata Penghasilan Ayah',
  'No. HP Ayah',
  'Nama Ibu',
  'NIK Ibu',
  'Status Ibu',
  'Tempat Lahir Ibu',
  'Tanggal Lahir Ibu',
  'Pendidikan Ibu',
  'Pekerjaan Ibu',
  'Rata-Rata Penghasilan Ibu',
  'No. HP Ibu',
  'Nama Wali',
  'NIK Wali',
  'Tempat Lahir Wali',
  'Tanggal Lahir Wali',
  'Pendidikan Wali',
  'Pekerjaan Wali',
  'Rata-Rata Penghasilan Wali',
  'No. HP Wali',
  'Nomor WhatsApp Aktif',
  'Email',
];

export function downloadStudentTemplate(
  classes: ClassRoom[],
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const sampleClass = classes[0]?.name ?? '1 TSANAWIYAH (PA)';
  const sampleRow = [
    '20250001',
    'AHMAD FAUZI',
    'LUMAJANG',
    '2011-05-14',
    'L',
    1,
    2,
    '3508123456780001',
    '3508123456780002',
    '2025-07-15',
    sampleClass,
    'PP. PUTRA',
    'SDN KLOPOSAWIT 01',
    '20520733',
    'CANDIPURO, LUMAJANG',
    '0111234567',
    'SMP AL HIDAYAH',
    'VII (1 SMP)',
    'JL. RAYA KLOPOSAWIT',
    '005',
    '003',
    'KLOPOSAWIT',
    'CANDIPURO',
    'LUMAJANG',
    'JAWA TIMUR',
    '67373',
    'ABDUL RAHMAN',
    '3508123456780003',
    'HIDUP',
    'LUMAJANG',
    '1980-01-01',
    'SMA / MA / SMK',
    'PETANI / PETERNAK',
    'TIDAK ADA',
    '',
    'SITI AMINAH',
    '3508123456780004',
    'HIDUP',
    'LUMAJANG',
    '1984-05-05',
    'SD / MI',
    'IBU RUMAH TANGGA',
    'TIDAK ADA',
    '',
    '',
    '',
    'LUMAJANG',
    '-',
    'LAINNYA',
    'LAINNYA',
    'TIDAK ADA',
    '',
    '+62 812-3456-7890',
    '',
  ];

  const ws = XLSX.utils.aoa_to_sheet([STUDENT_EXCEL_HEADERS, sampleRow]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Santri');

  if (format === 'csv') {
    XLSX.writeFile(wb, 'Template_Impor_Data_Santri.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'Template_Impor_Data_Santri.xlsx');
  }
}

export function exportStudentsToSpreadsheet(
  students: Student[],
  classes: ClassRoom[],
  filenamePrefix = 'data_santri_rapdig',
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const rows = students.map((s) => [
    s.nis,
    s.full_name,
    s.birth_place ?? '',
    s.birth_date ?? '',
    s.gender,
    s.child_order ?? '',
    s.siblings_count ?? '',
    s.nik ?? '',
    s.kk_number ?? '',
    s.entry_date ?? '',
    classMap.get(s.class_id) ?? '',
    s.asrama ?? '',
    s.previous_school ?? '',
    s.previous_school_npsn ?? '',
    s.previous_school_address ?? '',
    s.nisn ?? '',
    s.formal_education_level ?? '',
    s.formal_class ?? '',
    s.address_street ?? '',
    s.address_rt ?? '',
    s.address_rw ?? '',
    s.address_village ?? '',
    s.address_district ?? '',
    s.address_city ?? '',
    s.address_province ?? '',
    s.address_postal_code ?? '',
    s.father_name ?? '',
    s.father_nik ?? '',
    s.father_status ?? '',
    s.father_birth_place ?? '',
    s.father_birth_date ?? '',
    s.father_education ?? '',
    s.father_occupation ?? '',
    s.father_income ?? '',
    s.father_phone ?? '',
    s.mother_name ?? '',
    s.mother_nik ?? '',
    s.mother_status ?? '',
    s.mother_birth_place ?? '',
    s.mother_birth_date ?? '',
    s.mother_education ?? '',
    s.mother_occupation ?? '',
    s.mother_income ?? '',
    s.mother_phone ?? '',
    s.guardian_name ?? '',
    s.guardian_nik ?? '',
    s.guardian_birth_place ?? '',
    s.guardian_birth_date ?? '',
    s.guardian_education ?? '',
    s.guardian_occupation ?? '',
    s.guardian_income ?? '',
    s.guardian_phone ?? '',
    s.guardian_wa ?? '',
    s.email ?? '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([STUDENT_EXCEL_HEADERS, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Santri');

  if (format === 'csv') {
    XLSX.writeFile(wb, `${filenamePrefix}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${filenamePrefix}.xlsx`);
  }
}

export interface StudentImportPreviewRow {
  rowNumber: number;
  rawNis: string;
  rawName: string;
  className: string;
  validToImport: boolean;
  errors: string[];
  normalizedStudent?: Partial<Student>;
}

function normalizeClassKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').replace(/[–—]/g, '-').toUpperCase();
}

function normalizeLooseClassKey(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function parseStudentRowsFromAoa(
  rows: unknown[][],
  classes: ClassRoom[]
): StudentImportPreviewRow[] {
  if (rows.length <= 1) return [];

  const headerRow = rows[0].map((c) => String(c ?? '').trim().toLowerCase());
  const colIndex = (label: string, fallbackIdx: number) => {
    const found = headerRow.indexOf(label.toLowerCase());
    return found >= 0 ? found : fallbackIdx;
  };

  const idxMap = {
    nis: colIndex('NIS', 0),
    full_name: colIndex('Nama Lengkap', 1),
    birth_place: colIndex('Tempat Lahir', 2),
    birth_date: colIndex('Tanggal Lahir', 3),
    gender: colIndex('Jenis Kelamin', 4),
    child_order: colIndex('Anak Ke', 5),
    siblings_count: colIndex('Jumlah Saudara', 6),
    nik: colIndex('NIK', 7),
    kk_number: colIndex('No. KK', 8),
    entry_date: colIndex('Tanggal Registrasi', 9),
    kelas_diniyah: colIndex('Kelas Diniyah', 10),
    asrama: colIndex('Asrama', 11),
    previous_school: colIndex('Asal Sekolah', 12),
    previous_school_npsn: colIndex('NPSN Asal', 13),
    previous_school_address: colIndex('Alamat Sekolah Asal', 14),
    nisn: colIndex('NISN', 15),
    formal_education_level: colIndex('Jenjang Pendidikan', 16),
    formal_class: colIndex('Kelas Formal', 17),
    address_street: colIndex('Alamat', 18),
    address_rt: colIndex('RT', 19),
    address_rw: colIndex('RW', 20),
    address_village: colIndex('Desa', 21),
    address_district: colIndex('Kecamatan', 22),
    address_city: colIndex('Kabupaten/Kota', 23),
    address_province: colIndex('Provinsi', 24),
    address_postal_code: colIndex('Kode Pos', 25),
    father_name: colIndex('Nama Ayah', 26),
    father_nik: colIndex('NIK Ayah', 27),
    father_status: colIndex('Status Ayah', 28),
    father_birth_place: colIndex('Tempat Lahir Ayah', 29),
    father_birth_date: colIndex('Tanggal Lahir Ayah', 30),
    father_education: colIndex('Pendidikan Ayah', 31),
    father_occupation: colIndex('Pekerjaan Ayah', 32),
    father_income: colIndex('Rata-Rata Penghasilan Ayah', 33),
    father_phone: colIndex('No. HP Ayah', 34),
    mother_name: colIndex('Nama Ibu', 35),
    mother_nik: colIndex('NIK Ibu', 36),
    mother_status: colIndex('Status Ibu', 37),
    mother_birth_place: colIndex('Tempat Lahir Ibu', 38),
    mother_birth_date: colIndex('Tanggal Lahir Ibu', 39),
    mother_education: colIndex('Pendidikan Ibu', 40),
    mother_occupation: colIndex('Pekerjaan Ibu', 41),
    mother_income: colIndex('Rata-Rata Penghasilan Ibu', 42),
    mother_phone: colIndex('No. HP Ibu', 43),
    guardian_name: colIndex('Nama Wali', 44),
    guardian_nik: colIndex('NIK Wali', 45),
    guardian_birth_place: colIndex('Tempat Lahir Wali', 46),
    guardian_birth_date: colIndex('Tanggal Lahir Wali', 47),
    guardian_education: colIndex('Pendidikan Wali', 48),
    guardian_occupation: colIndex('Pekerjaan Wali', 49),
    guardian_income: colIndex('Rata-Rata Penghasilan Wali', 50),
    guardian_phone: colIndex('No. HP Wali', 51),
    guardian_wa: colIndex('Nomor WhatsApp Aktif', 52),
    email: colIndex('Email', 53),
  };

  const classByName = new Map(classes.map((c) => [normalizeClassKey(c.name), c.id]));
  const classByLooseName = new Map(classes.map((c) => [normalizeLooseClassKey(c.name), c.id]));
  const preview: StudentImportPreviewRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) {
      continue;
    }

    const str = (idx: number) => String(row[idx] ?? '').trim();
    const num = (idx: number) => {
      const v = str(idx);
      if (!v) return null;
      const n = Number(v);
      return Number.isNaN(n) ? null : n;
    };

    const rawNis = normalizeNisValue(row[idxMap.nis]);
    const rawName = str(idxMap.full_name);
    const rawGender = str(idxMap.gender).toUpperCase();
    const gender = /^P/i.test(rawGender) || /WANITA|PUTRI/i.test(rawGender) ? 'P' : 'L';
    const rawClassName = str(idxMap.kelas_diniyah);
    const classId =
      classByName.get(normalizeClassKey(rawClassName)) ??
      classByLooseName.get(normalizeLooseClassKey(rawClassName)) ??
      '';

    const candidate: Partial<Student> = {
      e_id: null,
      nis: rawNis,
      full_name: rawName,
      birth_place: str(idxMap.birth_place) || null,
      birth_date: str(idxMap.birth_date) || null,
      gender,
      child_order: num(idxMap.child_order),
      siblings_count: num(idxMap.siblings_count),
      nik: str(idxMap.nik) || null,
      kk_number: str(idxMap.kk_number) || null,
      entry_date: str(idxMap.entry_date) || null,
      class_id: classId,
      asrama: str(idxMap.asrama) || null,
      previous_school: str(idxMap.previous_school) || null,
      previous_school_npsn: str(idxMap.previous_school_npsn) || null,
      previous_school_address: str(idxMap.previous_school_address) || null,
      nisn: str(idxMap.nisn) || null,
      formal_education_level: str(idxMap.formal_education_level) || null,
      formal_class: str(idxMap.formal_class) || null,
      address_street: str(idxMap.address_street) || null,
      address_rt: str(idxMap.address_rt) || null,
      address_rw: str(idxMap.address_rw) || null,
      address_village: str(idxMap.address_village) || null,
      address_district: str(idxMap.address_district) || null,
      address_city: str(idxMap.address_city) || null,
      address_province: str(idxMap.address_province) || null,
      address_postal_code: str(idxMap.address_postal_code) || null,
      father_name: str(idxMap.father_name) || null,
      father_nik: str(idxMap.father_nik) || null,
      father_status: str(idxMap.father_status) || null,
      father_birth_place: str(idxMap.father_birth_place) || null,
      father_birth_date: str(idxMap.father_birth_date) || null,
      father_education: str(idxMap.father_education) || null,
      father_occupation: str(idxMap.father_occupation) || null,
      father_income: str(idxMap.father_income) || null,
      father_phone: str(idxMap.father_phone) || null,
      mother_name: str(idxMap.mother_name) || null,
      mother_nik: str(idxMap.mother_nik) || null,
      mother_status: str(idxMap.mother_status) || null,
      mother_birth_place: str(idxMap.mother_birth_place) || null,
      mother_birth_date: str(idxMap.mother_birth_date) || null,
      mother_education: str(idxMap.mother_education) || null,
      mother_occupation: str(idxMap.mother_occupation) || null,
      mother_income: str(idxMap.mother_income) || null,
      mother_phone: str(idxMap.mother_phone) || null,
      guardian_name: str(idxMap.guardian_name) || null,
      guardian_nik: str(idxMap.guardian_nik) || null,
      guardian_birth_place: str(idxMap.guardian_birth_place) || null,
      guardian_birth_date: str(idxMap.guardian_birth_date) || null,
      guardian_education: str(idxMap.guardian_education) || null,
      guardian_occupation: str(idxMap.guardian_occupation) || null,
      guardian_income: str(idxMap.guardian_income) || null,
      guardian_phone: str(idxMap.guardian_phone) || null,
      guardian_wa: str(idxMap.guardian_wa) || null,
      email: str(idxMap.email) || null,
      active_status: 'AKTIF',
      document_verified: false,
    };

    const validation = validateAndNormalizeStudent(candidate, { allowResiduDigits: true });
    const errors = [...validation.errors];
    if (!classId && rawClassName) {
      errors.push(`Kelas "${rawClassName}" tidak ditemukan di Master Kelas.`);
    }

    preview.push({
      rowNumber: i + 1,
      rawNis,
      rawName: validation.normalized.full_name ?? rawName,
      className: rawClassName,
      validToImport: errors.length === 0,
      errors,
      normalizedStudent: validation.normalized,
    });
  }

  return preview;
}

export function parseStudentCsvText(
  csvText: string,
  classes: ClassRoom[]
): StudentImportPreviewRow[] {
  const wb = XLSX.read(csvText, { type: 'string', raw: true });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet], {
    header: 1,
    defval: '',
    raw: false,
  });
  return parseStudentRowsFromAoa(rows, classes);
}

export async function parseStudentImportFile(
  file: File,
  classes: ClassRoom[]
): Promise<StudentImportPreviewRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];

  const rows = trimSheetToUsedRows(wb.Sheets[firstSheet]);

  return parseStudentRowsFromAoa(rows, classes);
}

// ============================================================================
// EKSPOR & IMPOR NILAI MAPEL (1 MAPEL ATAU MULTI-MAPEL)
// ============================================================================

export interface GradeExportColumnMeta {
  subjectId: string;
  subjectLabel: string;
  componentCode: string;
  componentLabel: string;
  header: string;
}

function normalizeHeaderText(val: string): string {
  return val
    .trim()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function normalizeNisValue(val: unknown): string {
  return String(val ?? '')
    .trim()
    .replace(/\.0$/, '')
    .replace(/[\s,]+/g, '');
}

function trimSheetToUsedRows(sheet: XLSX.WorkSheet, raw = false): unknown[][] {
  const ref = sheet['!ref'];
  if (ref) {
    const range = XLSX.utils.decode_range(ref);
    if (range.e.r - range.s.r > 2000 || range.e.c - range.s.c > 200) {
      let maxR = range.s.r;
      let maxC = range.s.c;
      for (const key of Object.keys(sheet)) {
        if (key.startsWith('!')) continue;
        const cell = sheet[key] as XLSX.CellObject | undefined;
        if (!cell || cell.v === undefined || cell.v === '') continue;
        const pos = XLSX.utils.decode_cell(key);
        if (pos.r > maxR) maxR = pos.r;
        if (pos.c > maxC) maxC = pos.c;
      }
      sheet['!ref'] = XLSX.utils.encode_range({
        s: range.s,
        e: { r: maxR, c: maxC },
      });
    }
  }
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw,
  });
}

export function buildGradeExportMatrix(
  activeStudents: Student[],
  selectedSubjects: Subject[],
  activeComponents: ExamComponentConfig[],
  existingGrades: SubjectGrade[]
): { headers: string[]; rows: Array<Array<string | number>>; columns: GradeExportColumnMeta[] } {
  const columns: GradeExportColumnMeta[] = [];
  for (const sub of selectedSubjects) {
    const subLabel = formatSubjectDisplayName(sub);
    for (const comp of activeComponents) {
      const cleanCompLabel = comp.label.replace(/kitabah?/gi, 'Katabah');
      columns.push({
        subjectId: sub.id,
        subjectLabel: subLabel,
        componentCode: comp.code,
        componentLabel: cleanCompLabel,
        header: `${subLabel} - ${cleanCompLabel}`,
      });
    }
  }

  const gradeMap = new Map<string, SubjectGrade>();
  for (const g of existingGrades) {
    gradeMap.set(`${g.student_id}::${g.subject_id}`, g);
  }

  const headers = ['NO', 'NIS', 'NAMA SANTRI', ...columns.map((c) => c.header)];
  const rows = activeStudents.map((st, idx) => {
    const scoreCells = columns.map((col) => {
      const g = gradeMap.get(`${st.id}::${col.subjectId}`);
      const val =
        g?.component_scores[col.componentCode] ??
        (col.componentCode === 'KATABAH' ? g?.component_scores['KITABAH'] : undefined);
      return typeof val === 'number' ? val : '';
    });
    return [idx + 1, st.nis, st.full_name, ...scoreCells];
  });

  return { headers, rows, columns };
}

export function exportClassGradesToSpreadsheet(
  activeStudents: Student[],
  selectedSubjects: Subject[],
  activeComponents: ExamComponentConfig[],
  existingGrades: SubjectGrade[],
  className: string,
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const { headers, rows } = buildGradeExportMatrix(
    activeStudents,
    selectedSubjects,
    activeComponents,
    existingGrades
  );

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map((h, i) => ({
    wch: i === 0 ? 6 : i === 1 ? 14 : i === 2 ? 32 : Math.max(22, Math.min(46, h.length + 4)),
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Input Nilai');

  const safeClass = className
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const scopeLabel =
    selectedSubjects.length === 1
      ? selectedSubjects[0].subject_name
          .trim()
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
      : `${selectedSubjects.length}_Mapel`;
  const fileName = `Template_Nilai_${safeClass}_${scopeLabel}`;

  if (format === 'csv') {
    XLSX.writeFile(wb, `${fileName}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  }
}

export interface GradeImportRowItem {
  rowNumber: number;
  nis: string;
  studentId: string | null;
  studentName: string;
  validToImport: boolean;
  errors: string[];
  updatedSubjectsCount: number;
  gradePayloads: Array<{
    subject_id: string;
    subject_label: string;
    component_scores: Record<string, number | null>;
    final_score: number | null;
    predicate: string | null;
    description: string | null;
  }>;
}

export interface GradeImportParseResult {
  matchedColumnsCount: number;
  unrecognizedHeaders: string[];
  rows: GradeImportRowItem[];
}

function resolveHeaderColumn(
  headerText: string,
  subjects: Subject[],
  activeComponents: ExamComponentConfig[]
): { subjectId: string; subjectLabel: string; componentCode: string } | null {
  const bracketMatch = headerText.match(/\[([^:\]]+)::([^\]]+)\]\s*$/);
  if (bracketMatch) {
    const subId = bracketMatch[1].trim();
    const rawCompCode = bracketMatch[2].trim();
    const mappedCompCode = rawCompCode.toUpperCase() === 'KITABAH' ? 'KATABAH' : rawCompCode;
    const sub = subjects.find((s) => s.id === subId);
    const comp = activeComponents.find(
      (c) =>
        c.code.toLowerCase() === mappedCompCode.toLowerCase() ||
        c.code.toLowerCase() === rawCompCode.toLowerCase()
    );
    if (sub && comp) {
      return {
        subjectId: sub.id,
        subjectLabel: formatSubjectDisplayName(sub),
        componentCode: comp.code,
      };
    }
  }

  const strippedHeader = headerText
    .replace(/\[[^:\]]+::[^\]]+\]\s*$/, '')
    .replace(/\(\s*bobot[^)]*\)\s*$/i, '')
    .trim();
  const normalizedHeader = normalizeHeaderText(strippedHeader).replace(/kitabah?/g, 'katabah');
  const normalizedWithoutParens = normalizedHeader.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const looseHeader = normalizedHeader.replace(/[^a-z0-9]/g, '');
  const looseWithoutParens = normalizedWithoutParens.replace(/[^a-z0-9]/g, '');
  for (const sub of subjects) {
    const display = normalizeHeaderText(formatSubjectDisplayName(sub)).replace(/kitabah?/g, 'katabah');
    const simple = normalizeHeaderText(sub.subject_name).replace(/kitabah?/g, 'katabah');
    const kitab = sub.kitab_name ? normalizeHeaderText(sub.kitab_name).replace(/kitabah?/g, 'katabah') : '';
    const teacher = sub.teacher_name ? normalizeHeaderText(sub.teacher_name).replace(/kitabah?/g, 'katabah') : '';
    for (const comp of activeComponents) {
      const compLabel = normalizeHeaderText(comp.label).replace(/kitabah?/g, 'katabah');
      const compCode = normalizeHeaderText(comp.code).replace(/kitabah?/g, 'katabah');
      const candidates = [
        `${display} - ${compLabel}`,
        `${display} - ${compCode}`,
        `${display} (${compLabel})`,
        `${simple} - ${compLabel}`,
        `${simple} - ${compCode}`,
        `${simple} (${compLabel})`,
      ];
      if (kitab) {
        candidates.push(`${kitab} - ${compLabel}`, `${kitab} - ${compCode}`);
      }
      if (teacher) {
        candidates.push(
          `${display} (${teacher}) - ${compLabel}`,
          `${simple} (${teacher}) - ${compLabel}`
        );
      }
      if (
        candidates.includes(normalizedHeader) ||
        candidates.includes(normalizedWithoutParens) ||
        candidates.some((cand) => {
          const looseCand = cand.replace(/[^a-z0-9]/g, '');
          return looseCand === looseHeader || looseCand === looseWithoutParens;
        })
      ) {
        return {
          subjectId: sub.id,
          subjectLabel: formatSubjectDisplayName(sub),
          componentCode: comp.code,
        };
      }
    }
  }

  return null;
}

const IGNORED_GRADE_HEADERS = new Set([
  'NO',
  'NIS',
  'NO. INDUK',
  'NAMA',
  'NAMA SANTRI',
  'NAMA LENGKAP',
  'L/P',
  'GENDER',
  'JENIS KELAMIN',
  'NILAI AKHIR',
  'PREDIKAT',
  'KETERANGAN',
]);

export function parseClassGradesImportBuffer(
  buffer: ArrayBuffer,
  activeStudents: Student[],
  classSubjects: Subject[],
  existingGrades: SubjectGrade[],
  examSettings: ExamSettings
): GradeImportParseResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const activeComponents = examSettings.components.filter((c) => c.active);

  let rawRows: unknown[][] = [];
  let rawNumericRows: unknown[][] = [];
  let headerRowIdx = 0;
  let colMappings: Array<{
    colIdx: number;
    subjectId: string;
    subjectLabel: string;
    componentCode: string;
  }> = [];
  let unrecognizedHeaders: string[] = [];
  let effectiveNisIdx = 1;
  let effectiveNameIdx = 2;

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const candidateRows = trimSheetToUsedRows(sheet);
    if (candidateRows.length <= 1) continue;

    const foundHeaderIdx = Math.max(
      0,
      candidateRows.findIndex(
        (r) =>
          Array.isArray(r) &&
          r.some((cell) => {
            const up = String(cell ?? '').trim().toUpperCase();
            return (
              up === 'NIS' ||
              up === 'NO. INDUK' ||
              up === 'NAMA SANTRI' ||
              up === 'NAMA LENGKAP' ||
              up === 'NAMA'
            );
          })
      )
    );
    if (foundHeaderIdx >= candidateRows.length - 1) continue;

    const headerRow = candidateRows[foundHeaderIdx].map((cell) => String(cell ?? '').trim());
    const nisColIdx = headerRow.findIndex((h) => {
      const u = h.toUpperCase();
      return u === 'NIS' || u === 'NO. INDUK';
    });
    const nameColIdx = headerRow.findIndex((h) => {
      const u = h.toUpperCase();
      return u === 'NAMA SANTRI' || u === 'NAMA LENGKAP' || u === 'NAMA';
    });

    const mappings: typeof colMappings = [];
    const unknown: string[] = [];

    for (let c = 0; c < headerRow.length; c++) {
      const h = headerRow[c];
      const upper = h.toUpperCase();
      if (!h || IGNORED_GRADE_HEADERS.has(upper)) continue;

      const resolved = resolveHeaderColumn(h, classSubjects, activeComponents);
      if (resolved) {
        mappings.push({ colIdx: c, ...resolved });
      } else {
        unknown.push(h);
      }
    }

    rawRows = candidateRows;
    rawNumericRows = trimSheetToUsedRows(sheet, true);
    headerRowIdx = foundHeaderIdx;
    colMappings = mappings;
    unrecognizedHeaders = unknown;
    effectiveNisIdx = nisColIdx >= 0 ? nisColIdx : 1;
    effectiveNameIdx = nameColIdx >= 0 ? nameColIdx : 2;
    if (mappings.length > 0) break;
  }

  if (rawRows.length <= 1 || headerRowIdx >= rawRows.length - 1) {
    return { matchedColumnsCount: 0, unrecognizedHeaders, rows: [] };
  }

  const studentByNis = new Map(activeStudents.map((s) => [s.nis.trim(), s]));
  const studentByNormalizedNis = new Map(
    activeStudents.map((s) => [s.nis.trim().replace(/^0+/, ''), s])
  );
  const studentByName = new Map(
    activeStudents.map((s) => [s.full_name.trim().replace(/\s+/g, ' ').toUpperCase(), s])
  );
  const existingMap = new Map<string, SubjectGrade>();
  for (const g of existingGrades) {
    existingMap.set(`${g.student_id}::${g.subject_id}`, g);
  }

  const parsedRows: GradeImportRowItem[] = [];

  for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

    const rawNis = normalizeNisValue(row[effectiveNisIdx]);
    const rawNameUpper = String(row[effectiveNameIdx] ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .toUpperCase();
    const student =
      studentByNis.get(rawNis) ??
      (rawNis ? studentByNormalizedNis.get(rawNis.replace(/^0+/, '')) : undefined) ??
      (rawNameUpper ? studentByName.get(rawNameUpper) : undefined) ??
      null;
    const errors: string[] = [];

    if (!student) {
      errors.push(`NIS "${rawNis}" tidak ditemukan sebagai santri AKTIF di kelas ini.`);
      parsedRows.push({
        rowNumber: r + 1,
        nis: rawNis,
        studentId: null,
        studentName: rawNameUpper || 'TIDAK DIKENAL',
        validToImport: false,
        errors,
        updatedSubjectsCount: 0,
        gradePayloads: [],
      });
      continue;
    }

    const bySubject = new Map<
      string,
      { label: string; scores: Record<string, number | null> }
    >();

    for (const map of colMappings) {
      const exactRaw = rawNumericRows[r]?.[map.colIdx];
      const rawCell = String(row[map.colIdx] ?? '').trim();
      let parsedScore: number | null = null;
      if (typeof exactRaw === 'number' && !Number.isNaN(exactRaw)) {
        if (exactRaw < 0 || exactRaw > 100) {
          errors.push(
            `${map.subjectLabel} (${map.componentCode}): nilai "${exactRaw}" harus angka 0–100.`
          );
          continue;
        }
        parsedScore = Math.round(exactRaw * 100) / 100;
      } else if (rawCell !== '' && rawCell !== '-' && rawCell !== '—') {
        const num = Number(rawCell.replace(',', '.'));
        if (Number.isNaN(num) || num < 0 || num > 100) {
          errors.push(
            `${map.subjectLabel} (${map.componentCode}): nilai "${rawCell}" harus angka 0–100.`
          );
          continue;
        }
        parsedScore = Math.round(num * 100) / 100;
      }

      if (!bySubject.has(map.subjectId)) {
        const existing = existingMap.get(`${student.id}::${map.subjectId}`);
        bySubject.set(map.subjectId, {
          label: map.subjectLabel,
          scores: { ...(existing?.component_scores ?? {}) },
        });
      }

      const entry = bySubject.get(map.subjectId)!;
      entry.scores[map.componentCode] = parsedScore;
    }

    const gradePayloads: GradeImportRowItem['gradePayloads'] = [];
    for (const [subId, entry] of bySubject.entries()) {
      const finalScore = calculateFinalScore(
        entry.scores,
        examSettings.components,
        examSettings.calculation_mode
      );
      const { predicate, description } = resolvePredicate(
        finalScore,
        examSettings.predicate_rules
      );
      gradePayloads.push({
        subject_id: subId,
        subject_label: entry.label,
        component_scores: entry.scores,
        final_score: finalScore,
        predicate,
        description,
      });
    }

    parsedRows.push({
      rowNumber: r + 1,
      nis: rawNis,
      studentId: student.id,
      studentName: student.full_name,
      validToImport: errors.length === 0 && gradePayloads.length > 0,
      errors,
      updatedSubjectsCount: gradePayloads.length,
      gradePayloads,
    });
  }

  return {
    matchedColumnsCount: colMappings.length,
    unrecognizedHeaders,
    rows: parsedRows,
  };
}

export async function parseClassGradesImportFile(
  file: File,
  activeStudents: Student[],
  classSubjects: Subject[],
  existingGrades: SubjectGrade[],
  examSettings: ExamSettings
): Promise<GradeImportParseResult> {
  const buffer = await file.arrayBuffer();
  return parseClassGradesImportBuffer(
    buffer,
    activeStudents,
    classSubjects,
    existingGrades,
    examSettings
  );
}

// ============================================================
// IMPOR & EKSPOR DATA MAPEL & KITAB (XLSX / CSV)
// ============================================================

export const SUBJECT_EXCEL_HEADERS = [
  'Kelas Diniyah',
  'Mata Pelajaran',
  'Kitab',
  'Pengampu',
  'Urutan',
  'Status Aktif',
];

export interface SubjectImportPreviewRow {
  rowNumber: number;
  className: string;
  subjectName: string;
  kitabName: string;
  teacherName: string;
  validToImport: boolean;
  errors: string[];
  payload?: Omit<Subject, 'id' | 'created_at' | 'updated_at'>;
}

export function downloadSubjectTemplate(classes: ClassRoom[], format: 'xlsx' | 'csv' = 'xlsx'): void {
  const sampleClass = classes[0]?.name ?? '1 TSANAWIYAH (PA)';
  const sampleRow = [sampleClass, 'NAHWU', 'Roudothul Atfal', 'UST. WIJI', '1', 'AKTIF'];
  const ws = XLSX.utils.aoa_to_sheet([SUBJECT_EXCEL_HEADERS, sampleRow]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Mapel');

  if (format === 'csv') {
    XLSX.writeFile(wb, 'Template_Impor_Mapel.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'Template_Impor_Mapel.xlsx');
  }
}

export function exportSubjectsToSpreadsheet(
  subjects: Subject[],
  classes: ClassRoom[],
  filenamePrefix = 'data_mapel_mywhi',
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const rows = subjects.map((s) => [
    classMap.get(s.class_id) ?? s.class_id,
    s.subject_name,
    s.kitab_name ?? '',
    s.teacher_name ?? '',
    s.sort_order,
    s.is_active ? 'AKTIF' : 'NONAKTIF',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([SUBJECT_EXCEL_HEADERS, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Mapel');

  if (format === 'csv') {
    XLSX.writeFile(wb, `${filenamePrefix}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${filenamePrefix}.xlsx`);
  }
}

export async function parseSubjectImportFile(
  file: File,
  classes: ClassRoom[]
): Promise<SubjectImportPreviewRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];

  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[firstSheet], {
    header: 1,
    defval: '',
    raw: false,
  });
  if (rows.length <= 1) return [];

  const headerRow = rows[0].map((c) => String(c ?? '').trim().toLowerCase());
  const colIdx = (label: string, fallback: number) => {
    const i = headerRow.indexOf(label.toLowerCase());
    return i >= 0 ? i : fallback;
  };

  const idx = {
    kelas: colIdx('Kelas Diniyah', 0),
    mapel: colIdx('Mata Pelajaran', 1),
    kitab: colIdx('Kitab', 2),
    pengampu: colIdx('Pengampu', 3),
    urutan: colIdx('Urutan', 4),
    status: colIdx('Status Aktif', 5),
  };

  const classByName = new Map(classes.map((c) => [normalizeClassKey(c.name), c.id]));
  const classByLooseName = new Map(classes.map((c) => [normalizeLooseClassKey(c.name), c.id]));
  const preview: SubjectImportPreviewRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const str = (pos: number) => String(row[pos] ?? '').trim();
    const rawClass = str(idx.kelas);
    const rawSubject = str(idx.mapel).toUpperCase();
    const rawKitab = str(idx.kitab);
    const rawTeacher = str(idx.pengampu).toUpperCase();
    const rawOrder = Number(str(idx.urutan));
    const rawStatus = str(idx.status).toUpperCase();

    const classId =
      classByName.get(normalizeClassKey(rawClass)) ??
      classByLooseName.get(normalizeLooseClassKey(rawClass)) ??
      '';
    const errors: string[] = [];
    if (!classId) errors.push(`Kelas "${rawClass || '-'}" tidak ditemukan di Master Kelas.`);
    if (!rawSubject) errors.push('Nama Mata Pelajaran wajib diisi.');

    const isActive = rawStatus !== 'NONAKTIF' && rawStatus !== 'FALSE' && rawStatus !== '0';

    preview.push({
      rowNumber: i + 1,
      className: rawClass,
      subjectName: rawSubject,
      kitabName: rawKitab,
      teacherName: rawTeacher,
      validToImport: errors.length === 0,
      errors,
      payload:
        errors.length === 0
          ? {
              class_id: classId,
              subject_name: rawSubject,
              kitab_name: rawKitab || null,
              teacher_name: rawTeacher || null,
              sort_order: Number.isFinite(rawOrder) && rawOrder > 0 ? rawOrder : i,
              is_active: isActive,
            }
          : undefined,
    });
  }

  return preview;
}

// ============================================================
// IMPOR & EKSPOR ASPEK TARGET, CATATAN WALI KELAS, & KENAIKAN
// ============================================================

export const TARGET_ASPECT_HEADERS = [
  'NIS',
  'Nama Santri',
  'Status Kitab',
  'Catatan Kitab',
  'Progres Hafalan',
  'Catatan Hafalan',
  'Pelanggaran Keamanan (YA/TIDAK)',
  'Selesai Dibina (YA/TIDAK)',
  'Catatan Keamanan',
  'Sakit',
  'Izin',
  'Alpa',
  'Catatan Kedisiplinan',
  "Nilai Tashihul Qur'an",
  "Catatan Tashihul Qur'an",
  'Nilai Setoran Hafalan',
];

export interface TargetAspectDraftPayload {
  target_kitab_status: string;
  target_kitab_note: string;
  target_hafalan_score: string;
  target_hafalan_progress: string;
  target_hafalan_note: string;
  target_security_has_violation: boolean;
  target_security_resolved: boolean;
  target_security_note: string;
  target_attendance_sakit: number;
  target_attendance_izin: number;
  target_attendance_alpa: number;
  target_discipline_note: string;
  target_tashih_score: string;
  target_tashih_note: string;
  custom_target_values?: Record<string, string>;
}

export interface TargetImportPreviewRow {
  rowNumber: number;
  nis: string;
  studentId: string;
  studentName: string;
  validToImport: boolean;
  errors: string[];
  payload?: Partial<TargetAspectDraftPayload>;
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[:\\/?*\[\]]/g, ' ').trim();
  return (cleaned || 'Aspek Target').slice(0, 31);
}

function getAspectColumnsAndValues(
  aspectKey: string,
  aspectLabel: string,
  d: Partial<TargetAspectDraftPayload> | undefined,
  isTemplate: boolean
): { headers: string[]; values: (string | number)[] } {
  switch (aspectKey) {
    case 'tashihul_qur_an':
      return {
        headers: ["Nilai Tashihul Qur'an", "Catatan Tashihul Qur'an"],
        values: isTemplate ? ['', ''] : [d?.target_tashih_score ?? '', d?.target_tashih_note ?? ''],
      };
    case 'kitab':
      return {
        headers: ['Status Kitab', 'Catatan Kitab'],
        values: isTemplate ? ['LENGKAP', ''] : [d?.target_kitab_status ?? 'LENGKAP', d?.target_kitab_note ?? ''],
      };
    case 'hafalan':
      return {
        headers: ['Nilai Setoran Hafalan', 'Progres Hafalan', 'Catatan Hafalan'],
        values: isTemplate
          ? ['', '', '']
          : [
              d?.target_hafalan_score ?? '',
              d?.target_hafalan_progress ?? '',
              d?.target_hafalan_note ?? '',
            ],
      };
    case 'keamanan':
      return {
        headers: [
          'Pelanggaran Keamanan (YA/TIDAK)',
          'Selesai Dibina (YA/TIDAK)',
          'Catatan Keamanan',
        ],
        values: isTemplate
          ? ['TIDAK', 'YA', '']
          : [
              d?.target_security_has_violation ? 'YA' : 'TIDAK',
              d?.target_security_resolved ? 'YA' : 'TIDAK',
              d?.target_security_note ?? '',
            ],
      };
    case 'kehadiran':
      return {
        headers: ['Sakit', 'Izin', 'Alpa', 'Catatan Kedisiplinan'],
        values: isTemplate
          ? [0, 0, 0, '']
          : [
              d?.target_attendance_sakit ?? 0,
              d?.target_attendance_izin ?? 0,
              d?.target_attendance_alpa ?? 0,
              d?.target_discipline_note ?? '',
            ],
      };
    default:
      return {
        headers: [aspectLabel || aspectKey],
        values: isTemplate ? [''] : [d?.custom_target_values?.[aspectKey] ?? ''],
      };
  }
}

export function exportTargetAspectsToSpreadsheet(
  students: Student[],
  drafts: Record<string, Partial<TargetAspectDraftPayload>>,
  className: string,
  format: 'xlsx' | 'csv' = 'xlsx',
  isTemplate = false,
  aspectFilter?: { key: string; label?: string },
  customAspects: { key: string; label: string }[] = []
): void {
  const aspectKey = aspectFilter?.key ?? 'ALL';
  const isSingleAspect = aspectKey !== 'ALL';

  const customHeaders = customAspects.map((a) => a.label);
  const singleHeaders = isSingleAspect
    ? getAspectColumnsAndValues(aspectKey, aspectFilter?.label ?? aspectKey, undefined, true).headers
    : [];

  const headers = isSingleAspect
    ? ['NIS', 'Nama Santri', ...singleHeaders]
    : [...TARGET_ASPECT_HEADERS, ...customHeaders];

  const rows = students.map((st) => {
    const d = drafts[st.id];
    if (isSingleAspect) {
      const { values } = getAspectColumnsAndValues(
        aspectKey,
        aspectFilter?.label ?? aspectKey,
        d,
        isTemplate
      );
      return [st.nis, st.full_name, ...values];
    }
    if (isTemplate) {
      return [
        st.nis,
        st.full_name,
        'LENGKAP',
        '',
        '',
        '',
        'TIDAK',
        'YA',
        '',
        0,
        0,
        0,
        '',
        '',
        '',
        '',
        ...customAspects.map(() => ''),
      ];
    }
    return [
      st.nis,
      st.full_name,
      d?.target_kitab_status ?? 'LENGKAP',
      d?.target_kitab_note ?? '',
      d?.target_hafalan_progress ?? '',
      d?.target_hafalan_note ?? '',
      d?.target_security_has_violation ? 'YA' : 'TIDAK',
      d?.target_security_resolved ? 'YA' : 'TIDAK',
      d?.target_security_note ?? '',
      d?.target_attendance_sakit ?? 0,
      d?.target_attendance_izin ?? 0,
      d?.target_attendance_alpa ?? 0,
      d?.target_discipline_note ?? '',
      d?.target_tashih_score ?? '',
      d?.target_tashih_note ?? '',
      d?.target_hafalan_score ?? '',
      ...customAspects.map((a) => d?.custom_target_values?.[a.key] ?? ''),
    ];
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  const sheetName = isSingleAspect
    ? sanitizeSheetName(aspectFilter?.label ?? aspectKey)
    : 'Aspek Target';
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const slug = className
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const aspectSlug = isSingleAspect
    ? (aspectFilter?.label ?? aspectKey)
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
    : '';
  const prefix = isTemplate ? 'Template_Aspek_Target' : 'Data_Aspek_Target';
  const fname = isSingleAspect
    ? `${prefix}_${aspectSlug}_${slug}.${format}`
    : `${prefix}_${slug}.${format}`;
  XLSX.writeFile(wb, fname, format === 'csv' ? { bookType: 'csv' } : undefined);
}

export async function parseTargetAspectsImportFile(
  file: File,
  activeStudents: Student[],
  customAspects: { key: string; label: string }[] = []
): Promise<TargetImportPreviewRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0] ?? ''];
  if (!sheet) return [];
  const rows = trimSheetToUsedRows(sheet);
  if (rows.length <= 1) return [];

  const headerRow = (rows[0] ?? []).map((c) => String(c ?? '').trim().toLowerCase());
  const colIndex = (label: string): number => headerRow.indexOf(label.toLowerCase());

  const knownCols = {
    kitabStatus: colIndex('Status Kitab'),
    kitabNote: colIndex('Catatan Kitab'),
    hafalanScore: colIndex('Nilai Setoran Hafalan'),
    hafalanProgress: colIndex('Progres Hafalan'),
    hafalanNote: colIndex('Catatan Hafalan'),
    secViolation: colIndex('Pelanggaran Keamanan (YA/TIDAK)'),
    secResolved: colIndex('Selesai Dibina (YA/TIDAK)'),
    secNote: colIndex('Catatan Keamanan'),
    sakit: colIndex('Sakit'),
    izin: colIndex('Izin'),
    alpa: colIndex('Alpa'),
    disciplineNote: colIndex('Catatan Kedisiplinan'),
    tashihScore: colIndex("Nilai Tashihul Qur'an"),
    tashihNote: colIndex("Catatan Tashihul Qur'an"),
  };

  const customColPairs = customAspects
    .map((a) => ({ key: a.key, idx: colIndex(a.label) }))
    .filter((p) => p.idx >= 0);

  const hasHeaderMatch =
    Object.values(knownCols).some((idx) => idx >= 0) || customColPairs.length > 0;

  const studentByNis = new Map(activeStudents.map((s) => [s.nis.trim(), s]));
  const studentByNormalizedNis = new Map(
    activeStudents.map((s) => [s.nis.trim().replace(/^0+/, ''), s])
  );
  const studentByName = new Map(
    activeStudents.map((s) => [s.full_name.trim().replace(/\s+/g, ' ').toUpperCase(), s])
  );
  const preview: TargetImportPreviewRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;
    const str = (pos: number) => (pos >= 0 ? String(row[pos] ?? '').trim() : '');
    const nis = normalizeNisValue(row[0]);
    const nameUpper = str(1).replace(/\s+/g, ' ').toUpperCase();
    const st =
      studentByNis.get(nis) ??
      (nis ? studentByNormalizedNis.get(nis.replace(/^0+/, '')) : undefined) ??
      (nameUpper ? studentByName.get(nameUpper) : undefined);
    const errors: string[] = [];
    if (!st) errors.push(`NIS "${nis}" tidak ditemukan di kelas ini.`);

    let payload: Partial<TargetAspectDraftPayload> | undefined;
    if (st) {
      if (hasHeaderMatch) {
        payload = {};
        if (knownCols.kitabStatus >= 0) {
          payload.target_kitab_status = str(knownCols.kitabStatus) || 'LENGKAP';
        }
        if (knownCols.kitabNote >= 0) {
          payload.target_kitab_note = str(knownCols.kitabNote);
        }
        if (knownCols.hafalanScore >= 0) {
          payload.target_hafalan_score = str(knownCols.hafalanScore);
        }
        if (knownCols.hafalanProgress >= 0) {
          payload.target_hafalan_progress = str(knownCols.hafalanProgress);
        }
        if (knownCols.hafalanNote >= 0) {
          payload.target_hafalan_note = str(knownCols.hafalanNote);
        }
        if (knownCols.secViolation >= 0) {
          const hasViolation = ['YA', 'TRUE', '1'].includes(str(knownCols.secViolation).toUpperCase());
          payload.target_security_has_violation = hasViolation;
          if (knownCols.secResolved >= 0) {
            const resolved = !['TIDAK', 'FALSE', '0'].includes(str(knownCols.secResolved).toUpperCase());
            payload.target_security_resolved = hasViolation ? resolved : true;
          } else {
            payload.target_security_resolved = !hasViolation;
          }
        } else if (knownCols.secResolved >= 0) {
          payload.target_security_resolved = !['TIDAK', 'FALSE', '0'].includes(
            str(knownCols.secResolved).toUpperCase()
          );
        }
        if (knownCols.secNote >= 0) {
          payload.target_security_note = str(knownCols.secNote);
        }
        if (knownCols.sakit >= 0) {
          payload.target_attendance_sakit = Math.max(0, Number(str(knownCols.sakit)) || 0);
        }
        if (knownCols.izin >= 0) {
          payload.target_attendance_izin = Math.max(0, Number(str(knownCols.izin)) || 0);
        }
        if (knownCols.alpa >= 0) {
          payload.target_attendance_alpa = Math.max(0, Number(str(knownCols.alpa)) || 0);
        }
        if (knownCols.disciplineNote >= 0) {
          payload.target_discipline_note = str(knownCols.disciplineNote);
        }
        if (knownCols.tashihScore >= 0) {
          payload.target_tashih_score = str(knownCols.tashihScore);
        }
        if (knownCols.tashihNote >= 0) {
          payload.target_tashih_note = str(knownCols.tashihNote);
        }
        if (customColPairs.length > 0) {
          payload.custom_target_values = {};
          for (const cp of customColPairs) {
            payload.custom_target_values[cp.key] = str(cp.idx);
          }
        }
      } else {
        const hasViolation = ['YA', 'TRUE', '1'].includes(str(6).toUpperCase());
        const resolved = !['TIDAK', 'FALSE', '0'].includes(str(7).toUpperCase());
        payload = {
          target_kitab_status: str(2) || 'LENGKAP',
          target_kitab_note: str(3),
          target_hafalan_progress: str(4),
          target_hafalan_note: str(5),
          target_security_has_violation: hasViolation,
          target_security_resolved: hasViolation ? resolved : true,
          target_security_note: str(8),
          target_attendance_sakit: Math.max(0, Number(str(9)) || 0),
          target_attendance_izin: Math.max(0, Number(str(10)) || 0),
          target_attendance_alpa: Math.max(0, Number(str(11)) || 0),
          target_discipline_note: str(12),
          target_tashih_score: str(13),
          target_tashih_note: str(14),
        };
      }
    }

    preview.push({
      rowNumber: i + 1,
      nis,
      studentId: st?.id ?? '',
      studentName: st?.full_name ?? str(1),
      validToImport: errors.length === 0,
      errors,
      payload,
    });
  }
  return preview;
}

export interface SimpleTextImportPreviewRow {
  rowNumber: number;
  nis: string;
  studentId: string;
  studentName: string;
  value: string;
  validToImport: boolean;
  errors: string[];
}

export function exportSimpleStudentTextSpreadsheet(
  students: Student[],
  drafts: Record<string, string>,
  columnLabel: string,
  filenamePrefix: string,
  format: 'xlsx' | 'csv' = 'xlsx',
  isTemplate = false
): void {
  const headers = ['NIS', 'Nama Santri', columnLabel];
  const rows = students.map((st) => [st.nis, st.full_name, isTemplate ? '' : (drafts[st.id] ?? '')]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, `${filenamePrefix}.${format}`, format === 'csv' ? { bookType: 'csv' } : undefined);
}

export async function parseSimpleStudentTextImportFile(
  file: File,
  activeStudents: Student[],
  uppercaseValue = false
): Promise<SimpleTextImportPreviewRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0] ?? ''];
  if (!sheet) return [];
  const rows = trimSheetToUsedRows(sheet);
  if (rows.length <= 1) return [];

  const studentByNis = new Map(activeStudents.map((s) => [s.nis.trim(), s]));
  const studentByNormalizedNis = new Map(
    activeStudents.map((s) => [s.nis.trim().replace(/^0+/, ''), s])
  );
  const studentByName = new Map(
    activeStudents.map((s) => [s.full_name.trim().replace(/\s+/g, ' ').toUpperCase(), s])
  );
  const preview: SimpleTextImportPreviewRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;
    const nis = normalizeNisValue(row[0]);
    const rawName = String(row[1] ?? '').trim();
    const rawVal = String(row[2] ?? '').trim();
    const nameUpper = rawName.replace(/\s+/g, ' ').toUpperCase();
    const st =
      studentByNis.get(nis) ??
      (nis ? studentByNormalizedNis.get(nis.replace(/^0+/, '')) : undefined) ??
      (nameUpper ? studentByName.get(nameUpper) : undefined);
    const errors: string[] = [];
    if (!st) errors.push(`NIS "${nis}" tidak ditemukan di kelas ini.`);

    preview.push({
      rowNumber: i + 1,
      nis,
      studentId: st?.id ?? '',
      studentName: st?.full_name ?? rawName,
      value: uppercaseValue ? rawVal.toUpperCase() : rawVal,
      validToImport: errors.length === 0,
      errors,
    });
  }
  return preview;
}

export interface LedgerExportRow {
  rank: number;
  student: Student;
  scoresBySubjectId: Record<string, number | null>;
  total_score: number;
  average_score: number;
  filled_count: number;
}

export function exportClassLedgerToExcel(params: {
  className: string;
  academicYear: string;
  semester: string;
  institutionName: string;
  foundationName?: string | null;
  address?: string | null;
  subjects: Subject[];
  rows: LedgerExportRow[];
}): void {
  const {
    className,
    academicYear,
    semester,
    institutionName,
    foundationName,
    address,
    subjects,
    rows,
  } = params;

  const subjectHeaders = subjects.map((s) =>
    s.kitab_name ? `${s.subject_name} (${s.kitab_name})` : s.subject_name
  );
  const tableHeaders = ['Rank', 'NIS', 'Nama Santri', ...subjectHeaders, 'Total', 'Rata-Rata', 'Status'];
  const totalCols = tableHeaders.length;

  const kopRows: unknown[][] = [
    [foundationName ? foundationName.toUpperCase() : 'YAYASAN PONDOK PESANTREN WAHYU HIDAYATUL ISLAM'],
    [institutionName.toUpperCase()],
    [address || ''],
    [`LEGER NILAI RAPOR DIGITAL — KELAS ${className.toUpperCase()}`],
    [`Tahun Pelajaran ${academicYear} • Semester ${semester === '1' ? '1 (Ganjil)' : '2 (Genap)'}`],
    [],
    tableHeaders,
  ];

  const dataRows = rows.map((r) => [
    r.rank,
    r.student.nis,
    r.student.full_name,
    ...subjects.map((sub) => {
      const val = r.scoresBySubjectId[sub.id];
      return val !== null && val !== undefined ? val : '';
    }),
    r.total_score,
    r.average_score,
    subjects.length > 0 && r.filled_count === subjects.length
      ? 'Lengkap'
      : `${r.filled_count}/${subjects.length}`,
  ]);

  const ws = XLSX.utils.aoa_to_sheet([...kopRows, ...dataRows]);
  ws['!merges'] = [0, 1, 2, 3, 4].map((rIdx) => ({
    s: { r: rIdx, c: 0 },
    e: { r: rIdx, c: Math.max(0, totalCols - 1) },
  }));
  ws['!cols'] = [
    { wch: 7 },
    { wch: 13 },
    { wch: 28 },
    ...subjects.map(() => ({ wch: 14 })),
    { wch: 10 },
    { wch: 11 },
    { wch: 12 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Leger Nilai');
  const safeClass = className.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `Leger_Nilai_${safeClass}_${academicYear.replace('/', '-')}_Smt${semester}.xlsx`);
}

// ============================================================
// IMPOR & EKSPOR NOMOR UJIAN & STATUS KARTU UJIAN (XLSX / CSV)
// ============================================================

export interface ExamCardExportRowInput {
  student: Student;
  className: string;
  examCardNumber: string;
  examCardTaken: boolean;
}

export interface ExamCardImportPreviewRow {
  rowNumber: number;
  nis: string;
  studentId: string | null;
  studentName: string;
  examCardNumber: string | null;
  examCardTaken: boolean | null;
  validToImport: boolean;
  errors: string[];
}

function formatExportTimestampYyyymmddHm(d = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}-${hh}${min}`;
}

export function exportExamCardsToSpreadsheet(
  rows: ExamCardExportRowInput[],
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const headers = [
    'NO',
    'NIS',
    'NAMA SANTRI',
    'L/P',
    'KELAS',
    'NOMOR UJIAN',
    'STATUS KARTU UJIAN',
  ];
  const body = rows.map((r, idx) => [
    idx + 1,
    r.student.nis,
    r.student.full_name,
    r.student.gender,
    r.className,
    r.examCardNumber,
    r.examCardTaken ? 'Sudah Mengambil Kartu Ujian' : 'Belum Mengambil Kartu Ujian',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...body]);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 32 },
    { wch: 6 },
    { wch: 22 },
    { wch: 20 },
    { wch: 30 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kartu Ujian');
  const fileName = `Kartu_Ujian_${formatExportTimestampYyyymmddHm()}`;
  if (format === 'csv') {
    XLSX.writeFile(wb, `${fileName}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  }
}

export async function parseExamCardsImportFile(
  file: File,
  activeStudents: Student[]
): Promise<ExamCardImportPreviewRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];

  const rows = trimSheetToUsedRows(wb.Sheets[firstSheet], false);
  if (rows.length <= 1) return [];

  const headerIdx = Math.max(
    0,
    rows.findIndex(
      (r) =>
        Array.isArray(r) &&
        r.some((cell) => {
          const up = String(cell ?? '').trim().toUpperCase();
          return up === 'NIS' || up === 'NO. INDUK' || up === 'NAMA SANTRI' || up === 'NAMA';
        })
    )
  );
  if (headerIdx >= rows.length - 1) return [];

  const headerRow = rows[headerIdx].map((h) => String(h ?? '').trim().toUpperCase());
  const nisCol = headerRow.findIndex((h) => h === 'NIS' || h === 'NO. INDUK');
  const nameCol = headerRow.findIndex((h) => h === 'NAMA SANTRI' || h === 'NAMA LENGKAP' || h === 'NAMA');
  const cardNoCol = headerRow.findIndex(
    (h) =>
      h === 'NOMOR UJIAN' ||
      h === 'NO UJIAN' ||
      h === 'NO. UJIAN' ||
      h === 'NOMOR KARTU' ||
      h === 'NOMOR KARTU UJIAN'
  );
  const statusCol = headerRow.findIndex(
    (h) => h === 'STATUS KARTU UJIAN' || h === 'STATUS' || h === 'STATUS KARTU'
  );

  const studentByNis = new Map(activeStudents.map((s) => [s.nis.trim(), s]));
  const studentByNormalizedNis = new Map(
    activeStudents.map((s) => [s.nis.trim().replace(/^0+/, ''), s])
  );
  const studentByName = new Map(
    activeStudents.map((s) => [s.full_name.trim().replace(/\s+/g, ' ').toUpperCase(), s])
  );

  const parsed: ExamCardImportPreviewRow[] = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

    const rawNis = nisCol >= 0 ? normalizeNisValue(row[nisCol]) : '';
    const rawName = nameCol >= 0 ? String(row[nameCol] ?? '').trim() : '';
    const rawNameUpper = rawName.replace(/\s+/g, ' ').toUpperCase();
    const student =
      (rawNis ? studentByNis.get(rawNis) : undefined) ??
      (rawNis ? studentByNormalizedNis.get(rawNis.replace(/^0+/, '')) : undefined) ??
      (rawNameUpper ? studentByName.get(rawNameUpper) : undefined) ??
      null;

    const errors: string[] = [];
    if (!student) {
      errors.push(`Santri dengan NIS "${rawNis || '-'}" tidak ditemukan.`);
    }

    const rawCardNo = cardNoCol >= 0 ? String(row[cardNoCol] ?? '').trim() : '';
    const examCardNumber = cardNoCol >= 0 ? (rawCardNo === '-' ? '' : rawCardNo) : null;

    let examCardTaken: boolean | null = null;
    if (statusCol >= 0) {
      const rawStatus = String(row[statusCol] ?? '').trim().toUpperCase();
      if (rawStatus !== '' && rawStatus !== '-') {
        if (
          rawStatus === 'SUDAH' ||
          rawStatus === 'SUDAH AMBIL' ||
          rawStatus === 'SUDAH MENGAMBIL' ||
          rawStatus === 'SUDAH MENGAMBIL KARTU UJIAN' ||
          rawStatus === 'YA' ||
          rawStatus === 'Y' ||
          rawStatus === 'TRUE' ||
          rawStatus === '1'
        ) {
          examCardTaken = true;
        } else if (
          rawStatus === 'BELUM' ||
          rawStatus === 'BELUM AMBIL' ||
          rawStatus === 'BELUM MENGAMBIL' ||
          rawStatus === 'BELUM MENGAMBIL KARTU UJIAN' ||
          rawStatus === 'TIDAK' ||
          rawStatus === 'T' ||
          rawStatus === 'FALSE' ||
          rawStatus === '0'
        ) {
          examCardTaken = false;
        } else {
          errors.push(`Status "${row[statusCol]}" tidak dikenali (gunakan Sudah / Belum).`);
        }
      }
    }

    if (cardNoCol < 0 && statusCol < 0) {
      errors.push('Kolom NOMOR UJIAN atau STATUS KARTU UJIAN tidak ditemukan.');
    }

    parsed.push({
      rowNumber: r + 1,
      nis: student?.nis ?? rawNis,
      studentId: student?.id ?? null,
      studentName: student?.full_name ?? (rawName || 'TIDAK DIKENAL'),
      examCardNumber,
      examCardTaken,
      validToImport: errors.length === 0 && Boolean(student),
      errors,
    });
  }

  return parsed;
}
