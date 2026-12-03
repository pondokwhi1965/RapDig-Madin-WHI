import { describe, it, expect } from 'vitest';
import { DEFAULT_CLASSES } from '../../constants';
import { INITIAL_STUDENTS_CSV } from '../../constants/initialStudentsCsv';
import type { ClassRoom } from '../../types';
import { parseStudentCsvText, STUDENT_EXCEL_HEADERS } from '../excelHelper';
import { normalizeAndValidateWa, validateAndNormalizeStudent } from '../validators';

describe('validators — Standar Data MyWHI', () => {
  it('mengonversi nama ke HURUF KAPITAL dan menormalisasi No. WA', () => {
    const wa = normalizeAndValidateWa('0812-3456-7890');
    expect(wa.valid).toBe(true);
    expect(wa.normalized).toBe('6281234567890');

    const emptyWa = normalizeAndValidateWa('');
    expect(emptyWa.valid).toBe(true);
    expect(emptyWa.normalized).toBeNull();
  });

  it('menghitung status VALID vs RESIDU secara otomatis', () => {
    const residu = validateAndNormalizeStudent({
      nis: '20250001',
      full_name: 'ahmad fauzi',
      class_id: 'cls-1-tsanawiyah-pa',
      guardian_wa: '',
    });
    expect(residu.isValidToSave).toBe(true);
    expect(residu.validationStatus).toBe('RESIDU');
    expect(residu.normalized.full_name).toBe('AHMAD FAUZI');

    const valid = validateAndNormalizeStudent({
      nis: '20250002',
      full_name: 'siti aminah',
      class_id: 'cls-1-tsanawiyah-pi',
      nik: '3508123456780001',
      kk_number: '3508123456780002',
      birth_place: 'Lumajang',
      birth_date: '2011-05-14',
      father_name: 'abdul rahman',
      mother_name: 'fatimah',
      guardian_wa: '081234567890',
    });
    expect(valid.isValidToSave).toBe(true);
    expect(valid.validationStatus).toBe('VALID');
    expect(valid.normalized.father_name).toBe('ABDUL RAHMAN');
    expect(valid.normalized.guardian_wa).toBe('6281234567890');
  });

  it('menolak NIS bukan 8 digit dan NIK bukan 16 digit', () => {
    const bad = validateAndNormalizeStudent({
      nis: '1234',
      full_name: 'SANTRI',
      class_id: 'cls-1-tsanawiyah-pa',
      nik: '123',
    });
    expect(bad.isValidToSave).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('memvalidasi header 54 kolom dan seluruh baris CSV santri terpetakan ke 10 kelas', () => {
    expect(STUDENT_EXCEL_HEADERS.length).toBe(54);
    const seedClasses: ClassRoom[] = DEFAULT_CLASSES.map((c) => ({
      ...c,
      created_at: '',
      updated_at: '',
    }));
    const rows = parseStudentCsvText(INITIAL_STUDENTS_CSV, seedClasses);
    expect(rows.length).toBeGreaterThan(200);
    const invalidRows = rows.filter((r) => !r.validToImport);
    expect(invalidRows).toEqual([]);
  });
});
