import type { AcademicPeriod, ReportStatusMaster, Student } from '../types';

export function buildReportDeepLink(origin: string, _classId: string, nis: string): string {
  return `${origin}/?nis=${encodeURIComponent(nis)}`;
}

export function buildWhatsappUrl(phone62: string, message: string): string {
  let digits = phone62.replace(/\D/g, '');
  if (digits.startsWith('08')) {
    digits = '628' + digits.slice(2);
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const DEFAULT_WA_MESSAGE_TEMPLATE = [
  "Assalamu'alaikum Wr. Wb. Yth. {sapaan}, berikut informasi Rapdig (Rapor Digital) ananda dari {sekolah}:",
  '',
  'Nama Santri: *{nama}*',
  'NIS: {nis}',
  'Kelas: {kelas}',
  'Periode: {periode}',
  'Status Rapor: *{status}*',
  '',
  'Silakan buka tautan Rapdig berikut untuk melihat laporan belajar ananda:',
  '{link}',
  '',
  "Wassalamu'alaikum Wr. Wb.",
].join('\n');

export interface ReportWaMessageParams {
  student: Student;
  className: string;
  period: AcademicPeriod | null;
  statusMaster: ReportStatusMaster | null;
  schoolName: string;
  deepLink: string;
  customIntro?: string;
  customTemplate?: string;
}

export function buildReportWhatsappMessage({
  student,
  className,
  period,
  statusMaster,
  schoolName,
  deepLink,
  customIntro,
  customTemplate,
}: ReportWaMessageParams): string {
  const sapaan = student.guardian_name
    ? `Bapak/Ibu ${student.guardian_name}`
    : student.father_name
      ? `Bapak/Ibu ${student.father_name}`
      : 'Bapak/Ibu Wali Santri';

  const periodeText = period
    ? `TP ${period.academic_year} Semester ${period.semester}`
    : 'Periode Berjalan';

  const statusTitle = statusMaster?.title ?? 'Tersedia';

  if (customTemplate?.trim()) {
    return customTemplate
      .replace(/\{sapaan\}/gi, sapaan)
      .replace(/\{sekolah\}/gi, schoolName)
      .replace(/\{nama\}/gi, student.full_name)
      .replace(/\{nis\}/gi, student.nis)
      .replace(/\{kelas\}/gi, className)
      .replace(/\{periode\}/gi, periodeText)
      .replace(/\{status\}/gi, statusTitle)
      .replace(/\{link\}/gi, deepLink);
  }

  const statusLine = statusMaster
    ? `Status Rapor: *${statusMaster.title}*`
    : 'Status Rapor: *Tersedia*';

  const intro =
    customIntro?.trim() ||
    `Assalamu'alaikum Wr. Wb. Yth. ${sapaan}, berikut informasi Rapdig (Rapor Digital) ananda dari ${schoolName}:`;

  return [
    intro,
    '',
    `Nama Santri: *${student.full_name}*`,
    `NIS: ${student.nis}`,
    `Kelas: ${className}`,
    `Periode: ${periodeText}`,
    statusLine,
    '',
    `Silakan buka tautan Rapdig berikut untuk melihat laporan belajar ananda:`,
    deepLink,
    '',
    `Wassalamu'alaikum Wr. Wb.`,
  ].join('\n');
}
