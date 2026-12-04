import type { Student, ValidationStatus } from '../types';

export function toUppercaseName(value: string | null | undefined): string {
  if (!value) return '';
  return value.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function toOptionalUppercase(value: string | null | undefined): string | null {
  const cleaned = toUppercaseName(value);
  if (!cleaned || cleaned === '-') return null;
  return cleaned;
}

export function toOptionalText(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.trim();
  if (!cleaned || cleaned === '-') return null;
  return cleaned;
}

const INDONESIAN_MONTHS: Record<string, string> = {
  JANUARI: '01',
  FEBRUARI: '02',
  MARET: '03',
  APRIL: '04',
  MEI: '05',
  JUNI: '06',
  JULI: '07',
  AGUSTUS: '08',
  SEPTEMBER: '09',
  OKTOBER: '10',
  NOVEMBER: '11',
  DESEMBER: '12',
};

/**
 * Mengonversi tanggal format Indonesia ("18 SEPTEMBER 2006") atau "DD/MM/YY" menjadi "YYYY-MM-DD".
 * Jika tanggal tidak valid (misal "30 FEBRUARI 1979" atau "-"), mengembalikan null atau string bersih.
 */
export function normalizeDateString(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim().toUpperCase();
  if (!s || s === '-') return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 1900 && y <= 2100) {
      return s;
    }
    return null;
  }

  const idMatch = s.match(/^(\d{1,2})\s+([A-Z]+)\s+(\d{4})$/);
  if (idMatch) {
    const day = Number(idMatch[1]);
    const month = INDONESIAN_MONTHS[idMatch[2]];
    const year = Number(idMatch[3]);
    if (month && day >= 1 && day <= 31 && year >= 1900 && year <= 2100) {
      const dt = new Date(Date.UTC(year, Number(month) - 1, day));
      if (
        dt.getUTCFullYear() === year &&
        dt.getUTCMonth() === Number(month) - 1 &&
        dt.getUTCDate() === day
      ) {
        return `${year}-${month}-${String(day).padStart(2, '0')}`;
      }
    }
    return null;
  }

  return s;
}

/**
 * Menormalkan angka identitas (NIK/KK/NISN) termasuk menangani notasi ilmiah Excel ("3.50803040211002e+15").
 */
export function normalizeNumericId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s || s === '-') return null;

  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(s)) {
    const num = Number(s);
    if (!Number.isNaN(num) && Number.isFinite(num)) {
      const expanded = num.toLocaleString('en-US', {
        useGrouping: false,
        maximumFractionDigits: 0,
      });
      if (/^0+$/.test(expanded)) return null;
      return expanded;
    }
  }

  const digits = s.replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return null;
  return digits;
}

export function isValidNis(nis: string): boolean {
  return /^\d{8}$/.test(nis.trim());
}

export function isValidNikOrKk(value: string | null | undefined): boolean {
  if (!value || value.trim() === '') return false;
  return /^\d{16}$/.test(value.trim());
}

export function isValidNisn(value: string | null | undefined): boolean {
  if (!value || value.trim() === '') return true; // opsional
  return /^\d{10}$/.test(value.trim());
}

/**
 * Normalisasi nomor WhatsApp:
 * - Kosong / semua nol / '-' -> null (diizinkan sementara)
 * - Jika diisi: buang karakter non-digit, awalan 08 atau 8 -> 628, validasi 10-15 digit.
 */
export function normalizeAndValidateWa(raw: string | null | undefined): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  if (!raw || raw.trim() === '' || raw.trim() === '-') {
    return { valid: true, normalized: null };
  }
  // Jika ada huruf (salah ketik di CSV), tolak pada mode strict
  const rawTrimmed = raw.trim();
  let digits = rawTrimmed.replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) {
    return { valid: true, normalized: null };
  }
  if (digits.startsWith('08')) {
    digits = '628' + digits.slice(2);
  } else if (digits.startsWith('8')) {
    digits = '628' + digits.slice(1);
  }
  if (/[a-zA-Z`]/.test(rawTrimmed) || !/^\d{10,15}$/.test(digits)) {
    return {
      valid: false,
      normalized: digits,
      error:
        'Nomor WA harus terdiri dari 10 hingga 15 digit angka (misal 081234567890 atau +62 812-3456-7890).',
    };
  }
  return { valid: true, normalized: digits };
}

export interface StudentValidationResult {
  isValidToSave: boolean;
  errors: string[];
  validationStatus: ValidationStatus;
  normalized: Partial<Student>;
}

export interface StudentValidateOptions {
  /**
   * Saat impor massal CSV/XLSX dari sumber eksternal, kolom NIK/KK/NISN/WA yang formatnya
   * belum standar tetap disimpan dengan status otomatis `RESIDU` (sesuai PRD §4.5).
   */
  allowResiduDigits?: boolean;
}

/**
 * Validasi lengkap data santri sesuai standar MyWHI (Blueprint §5.1 & PRD §4).
 */
export function validateAndNormalizeStudent(
  input: Partial<Student>,
  options: StudentValidateOptions = {}
): StudentValidationResult {
  const { allowResiduDigits = false } = options;
  const errors: string[] = [];

  const nis = (input.nis ?? '').trim();
  const fullName = toUppercaseName(input.full_name);
  const nik = normalizeNumericId(input.nik);
  const kkNumber = normalizeNumericId(input.kk_number);
  const nisn = normalizeNumericId(input.nisn);
  const birthDate = normalizeDateString(input.birth_date);
  const entryDate = normalizeDateString(input.entry_date);

  const fatherName = toOptionalUppercase(input.father_name);
  const motherName = toOptionalUppercase(input.mother_name);
  const guardianName = toOptionalUppercase(input.guardian_name);
  const waCheck = normalizeAndValidateWa(input.guardian_wa);

  if (!isValidNis(nis)) {
    errors.push('NIS wajib diisi tepat 8 digit angka.');
  }
  if (!fullName) {
    errors.push('Nama lengkap santri wajib diisi.');
  }
  if (!input.class_id) {
    errors.push('Kelas / Rombongan Belajar wajib dipilih.');
  }

  if (!allowResiduDigits) {
    if (nik && !/^\d{16}$/.test(nik)) {
      errors.push('NIK jika diisi harus tepat 16 digit angka.');
    }
    if (kkNumber && !/^\d{16}$/.test(kkNumber)) {
      errors.push('Nomor KK jika diisi harus tepat 16 digit angka.');
    }
    if (nisn && !/^\d{10}$/.test(nisn)) {
      errors.push('NISN jika diisi harus tepat 10 digit angka.');
    }
    if (!waCheck.valid && waCheck.error) {
      errors.push(waCheck.error);
    }
  }

  const effectiveWa = waCheck.valid ? waCheck.normalized : null;

  const hasFatherInfo = Boolean(fatherName) || isParentExempt(fatherName, input.father_status);
  const hasMotherInfo = Boolean(motherName) || isParentExempt(motherName, input.mother_status);

  const hasCoreIdentity =
    isValidNis(nis) &&
    !/^0+$/.test(nis) &&
    fullName.length > 0 &&
    isValidNikOrKk(nik) &&
    isValidNikOrKk(kkNumber) &&
    Boolean(input.birth_place?.trim()) &&
    Boolean(birthDate) &&
    hasFatherInfo &&
    hasMotherInfo;

  const validationStatus: ValidationStatus = hasCoreIdentity ? 'VALID' : 'RESIDU';

  return {
    isValidToSave: errors.length === 0,
    errors,
    validationStatus,
    normalized: {
      ...input,
      nis,
      full_name: fullName,
      nik,
      kk_number: kkNumber,
      nisn,
      birth_place: toOptionalUppercase(input.birth_place),
      birth_date: birthDate,
      entry_date: entryDate,
      asrama: toOptionalUppercase(input.asrama),
      previous_school: toOptionalUppercase(input.previous_school),
      previous_school_npsn: toOptionalText(input.previous_school_npsn),
      previous_school_address: toOptionalUppercase(input.previous_school_address),
      formal_education_level: toOptionalUppercase(input.formal_education_level),
      formal_class: toOptionalUppercase(input.formal_class),
      address_street: toOptionalUppercase(input.address_street),
      address_rt: toOptionalText(input.address_rt),
      address_rw: toOptionalText(input.address_rw),
      address_village: toOptionalUppercase(input.address_village),
      address_district: toOptionalUppercase(input.address_district),
      address_city: toOptionalUppercase(input.address_city),
      address_province: toOptionalUppercase(input.address_province),
      address_postal_code: toOptionalText(input.address_postal_code),
      father_name: fatherName,
      father_nik: normalizeNumericId(input.father_nik),
      father_status: toOptionalUppercase(input.father_status),
      father_birth_place: toOptionalUppercase(input.father_birth_place),
      father_birth_date: normalizeDateString(input.father_birth_date),
      father_education: toOptionalUppercase(input.father_education),
      father_occupation: toOptionalUppercase(input.father_occupation),
      father_income: toOptionalText(input.father_income),
      father_phone: toOptionalText(input.father_phone),
      mother_name: motherName,
      mother_nik: normalizeNumericId(input.mother_nik),
      mother_status: toOptionalUppercase(input.mother_status),
      mother_birth_place: toOptionalUppercase(input.mother_birth_place),
      mother_birth_date: normalizeDateString(input.mother_birth_date),
      mother_education: toOptionalUppercase(input.mother_education),
      mother_occupation: toOptionalUppercase(input.mother_occupation),
      mother_income: toOptionalText(input.mother_income),
      mother_phone: toOptionalText(input.mother_phone),
      guardian_name: guardianName,
      guardian_nik: normalizeNumericId(input.guardian_nik),
      guardian_birth_place: toOptionalUppercase(input.guardian_birth_place),
      guardian_birth_date: normalizeDateString(input.guardian_birth_date),
      guardian_education: toOptionalUppercase(input.guardian_education),
      guardian_occupation: toOptionalUppercase(input.guardian_occupation),
      guardian_income: toOptionalText(input.guardian_income),
      guardian_phone: toOptionalText(input.guardian_phone),
      guardian_wa: effectiveWa,
      email: toOptionalText(input.email),
      validation_status: validationStatus,
    },
  };
}

export function isParentExempt(
  name: string | null | undefined,
  status: string | null | undefined
): boolean {
  const combined = `${name ?? ''} ${status ?? ''}`.toUpperCase();
  return (
    combined.includes('WAFAT') ||
    combined.includes('TIDAK TAHU') ||
    combined.includes('TIDAK DIKETAHUI') ||
    combined.includes('ALMARHUM') ||
    combined.includes('MENINGGAL')
  );
}

export interface ResiduClassification {
  nisDuplicateIds: Set<string>;
  incompleteDataIds: Set<string>;
  invalidFormatIds: Set<string>;
  allResiduIds: Set<string>;
  reasonsByStudentId: Map<string, string[]>;
}

/**
 * Mengelompokkan santri berdasarkan penyebab RESIDU:
 * 1. NIS Ganda (1 santri = 1 NIS unik)
 * 2. Data Belum Lengkap (kolom wajib kosong: NIS, Nama, NIK, KK, Tempat/Tgl Lahir, Ayah, Ibu)
 *    Catatan: jika status/nama orang tua/wali diisi WAFAT atau TIDAK TAHU, tidak dianggap residu.
 * 3. Format Tidak Sesuai (NIS != 8 digit, NIK != 16 digit, KK != 16 digit, atau NISN != 10 digit)
 */
export function classifyStudentsResidu(students: Student[]): ResiduClassification {
  const nisDuplicateIds = new Set<string>();
  const incompleteDataIds = new Set<string>();
  const invalidFormatIds = new Set<string>();
  const allResiduIds = new Set<string>();
  const reasonsByStudentId = new Map<string, string[]>();

  const nisCounts = new Map<string, number>();
  for (const s of students) {
    const cleanNis = (s.nis ?? '').trim();
    if (cleanNis) {
      nisCounts.set(cleanNis, (nisCounts.get(cleanNis) ?? 0) + 1);
    }
  }

  for (const s of students) {
    const reasons: string[] = [];
    const cleanNis = (s.nis ?? '').trim();
    const isDup = cleanNis.length > 0 && (nisCounts.get(cleanNis) ?? 0) > 1;
    if (isDup) {
      nisDuplicateIds.add(s.id);
      reasons.push('NIS Ganda');
    }

    const fatherOk = Boolean(s.father_name?.trim()) || isParentExempt(s.father_name, s.father_status);
    const motherOk = Boolean(s.mother_name?.trim()) || isParentExempt(s.mother_name, s.mother_status);

    let hasIncomplete = false;
    if (!cleanNis) {
      hasIncomplete = true;
      reasons.push('NIS kosong');
    }
    if (!s.full_name?.trim()) {
      hasIncomplete = true;
      reasons.push('Nama lengkap kosong');
    }
    if (!s.nik?.trim()) {
      hasIncomplete = true;
      reasons.push('NIK kosong');
    }
    if (!s.kk_number?.trim()) {
      hasIncomplete = true;
      reasons.push('No. KK kosong');
    }
    if (!s.birth_place?.trim()) {
      hasIncomplete = true;
      reasons.push('Tempat lahir kosong');
    }
    if (!s.birth_date?.trim()) {
      hasIncomplete = true;
      reasons.push('Tanggal lahir kosong');
    }
    if (!fatherOk) {
      hasIncomplete = true;
      reasons.push('Data Ayah kosong');
    }
    if (!motherOk) {
      hasIncomplete = true;
      reasons.push('Data Ibu kosong');
    }
    if (hasIncomplete) incompleteDataIds.add(s.id);

    let hasBadFormat = false;
    if (cleanNis.length > 0 && !isValidNis(cleanNis)) {
      hasBadFormat = true;
      reasons.push('NIS harus 8 digit');
    }
    if (Boolean(s.nik?.trim()) && !isValidNikOrKk(s.nik)) {
      hasBadFormat = true;
      reasons.push('NIK harus 16 digit');
    }
    if (Boolean(s.kk_number?.trim()) && !isValidNikOrKk(s.kk_number)) {
      hasBadFormat = true;
      reasons.push('No. KK harus 16 digit');
    }
    if (Boolean(s.nisn?.trim()) && !isValidNisn(s.nisn)) {
      hasBadFormat = true;
      reasons.push('NISN harus 10 digit');
    }
    if (hasBadFormat) invalidFormatIds.add(s.id);

    if (reasons.length > 0) {
      allResiduIds.add(s.id);
      reasonsByStudentId.set(s.id, reasons);
    }
  }

  return {
    nisDuplicateIds,
    incompleteDataIds,
    invalidFormatIds,
    allResiduIds,
    reasonsByStudentId,
  };
}

export const classifyStudentResidu = classifyStudentsResidu;
