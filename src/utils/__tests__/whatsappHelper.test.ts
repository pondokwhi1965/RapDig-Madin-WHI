import { describe, it, expect } from 'vitest';
import { DEFAULT_REPORT_STATUSES } from '../../constants';
import type { AcademicPeriod, ReportStatusMaster, Student } from '../../types';
import {
  buildReportDeepLink,
  buildReportWhatsappMessage,
  buildWhatsappUrl,
} from '../whatsappHelper';

const student: Student = {
  id: 'st-1',
  e_id: null,
  nis: '20250001',
  nik: null,
  kk_number: null,
  nisn: null,
  full_name: 'AHMAD FAUZI',
  gender: 'L',
  birth_place: null,
  birth_date: null,
  child_order: null,
  siblings_count: null,
  entry_date: null,
  asrama: null,
  previous_school: null,
  previous_school_npsn: null,
  previous_school_address: null,
  formal_education_level: null,
  formal_class: null,
  address_street: null,
  address_rt: null,
  address_rw: null,
  address_village: null,
  address_district: null,
  address_city: null,
  address_province: null,
  address_postal_code: null,
  father_name: 'ABDUL RAHMAN',
  father_nik: null,
  father_status: null,
  father_birth_place: null,
  father_birth_date: null,
  father_education: null,
  father_occupation: null,
  father_income: null,
  father_phone: null,
  mother_name: null,
  mother_nik: null,
  mother_status: null,
  mother_birth_place: null,
  mother_birth_date: null,
  mother_education: null,
  mother_occupation: null,
  mother_income: null,
  mother_phone: null,
  guardian_name: null,
  guardian_nik: null,
  guardian_birth_place: null,
  guardian_birth_date: null,
  guardian_education: null,
  guardian_occupation: null,
  guardian_income: null,
  guardian_phone: null,
  guardian_wa: '6281234567890',
  email: null,
  class_id: 'cls-1-tsanawiyah-pa',
  active_status: 'AKTIF',
  validation_status: 'RESIDU',
  document_verified: false,
  created_at: '',
  updated_at: '',
};

const period: AcademicPeriod = {
  id: 'p-1',
  academic_year: '2025/2026',
  semester: '1',
  exam_title_label: 'PAS GANJIL',
  is_active: true,
  created_at: '',
  updated_at: '',
};

const statusMaster: ReportStatusMaster = {
  ...DEFAULT_REPORT_STATUSES[0],
  id: 'TERBIT',
  created_at: '',
  updated_at: '',
};

describe('whatsappHelper — Deep Link & Pesan Rapor', () => {
  it('membentuk deep link Rapdig dan URL wa.me yang valid', () => {
    const link = buildReportDeepLink('https://rapdig.mywhi.id', 'cls-1-tsanawiyah-pa', '20250001');
    expect(link).toBe('https://rapdig.mywhi.id/?kelas=cls-1-tsanawiyah-pa&nis=20250001');

    const msg = buildReportWhatsappMessage({
      student,
      className: '1 TSANAWIYAH (PA)',
      period,
      statusMaster,
      schoolName: 'MADIN PP. WHI',
      deepLink: link,
    });
    expect(msg).toContain('AHMAD FAUZI');
    expect(msg).toContain('20250001');
    expect(msg).toContain('Rapor Telah Terbit');
    expect(msg).toContain(link);

    const waUrl = buildWhatsappUrl('6281234567890', msg);
    expect(waUrl.startsWith('https://wa.me/6281234567890?text=')).toBe(true);
  });
});
