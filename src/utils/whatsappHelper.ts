import type { AcademicPeriod, ReportStatusMaster, Student } from '../types';

export function buildReportDeepLink(origin: string, classId: string, nis: string): string {
  return `${origin}/?kelas=${encodeURIComponent(classId)}&nis=${encodeURIComponent(nis)}`;
}

export function buildWhatsappUrl(phone62: string, message: string): string {
  let digits = phone62.replace(/\D/g, '');
  if (digits.startsWith('08')) {
    digits = '628' + digits.slice(2);
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface ReportWaMessageParams {
  student: Student;
  className: string;
  period: AcademicPeriod | null;
  statusMaster: ReportStatusMaster | null;
  schoolName: string;
  deepLink: string;
  customIntro?: string;
}

export function buildReportWhatsappMessage({
  student,
  className,
  period,
  statusMaster,
  schoolName,
  deepLink,
  customIntro,
}: ReportWaMessageParams): string {
  const sapaan = student.guardian_name
    ? `Bapak/Ibu ${student.guardian_name}`
    : student.father_name
      ? `Bapak/Ibu ${student.father_name}`
      : 'Bapak/Ibu Wali Santri';

  const periodeText = period
    ? `TP ${period.academic_year} Semester ${period.semester}`
    : 'Periode Berjalan';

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
