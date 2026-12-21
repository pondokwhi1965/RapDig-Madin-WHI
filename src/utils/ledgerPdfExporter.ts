import { jsPDF } from 'jspdf';
import type { AcademicPeriod, Institution, Subject } from '../types';
import type { ClassLedgerRow } from './gradeCalculator';

export interface ExportLedgerPdfParams {
  rows: ClassLedgerRow[];
  subjects: Subject[];
  className: string;
  period: AcademicPeriod | null;
  institution: Institution | null;
  kopDataUrl?: string | null;
  logoDataUrl?: string | null;
  redThreshold?: number | null;
}

function fitTextToWidth(pdf: jsPDF, text: string, maxWidth: number): string {
  if (!text) return '';
  if (pdf.getTextWidth(text) <= maxWidth) return text;
  const ellipsis = '…';
  let trimmed = text;
  while (trimmed.length > 1 && pdf.getTextWidth(`${trimmed}${ellipsis}`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}${ellipsis}`;
}

function getImageFormat(dataUrl: string): 'PNG' | 'JPEG' {
  return dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')
    ? 'JPEG'
    : 'PNG';
}

export function exportClassLedgerToPdf({
  rows,
  subjects,
  className,
  period,
  institution,
  kopDataUrl,
  logoDataUrl,
  redThreshold = 50,
}: ExportLedgerPdfParams): void {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 297mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 210mm
  const marginX = 10;
  const marginTop = 10;
  const marginBottom = 10;
  const usableWidth = pageWidth - marginX * 2; // 277mm

  let y = marginTop;

  // 1. Kop Lembaga / Header
  if (kopDataUrl) {
    try {
      const props = pdf.getImageProperties(kopDataUrl);
      const maxKopH = 22;
      const ratio = props.width / Math.max(1, props.height);
      const drawH = Math.min(maxKopH, usableWidth / Math.max(0.1, ratio));
      const drawW = drawH * ratio;
      pdf.addImage(
        kopDataUrl,
        getImageFormat(kopDataUrl),
        marginX + (usableWidth - drawW) / 2,
        y,
        drawW,
        drawH
      );
      y += drawH + 2;
    } catch {
      // fallback below if image fails
    }
  } else {
    if (logoDataUrl) {
      try {
        pdf.addImage(logoDataUrl, getImageFormat(logoDataUrl), marginX, y, 14, 14);
      } catch {
        // ignore logo error
      }
    }
    pdf.setTextColor(15, 70, 36);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(
      (institution?.foundation_name || 'YAYASAN WAHYU HIDAYATUL ISLAM').toUpperCase(),
      pageWidth / 2,
      y + 4,
      { align: 'center' }
    );
    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(11);
    pdf.text(
      (institution?.school_name || 'MADRASAH DINIYAH WAHYU HIDAYATUL ISLAM').toUpperCase(),
      pageWidth / 2,
      y + 9,
      { align: 'center' }
    );
    if (institution?.address) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(institution.address, pageWidth / 2, y + 13.5, { align: 'center' });
    }
    y += 16;
  }

  pdf.setDrawColor(15, 82, 40);
  pdf.setLineWidth(0.5);
  pdf.line(marginX, y, pageWidth - marginX, y);
  y += 4.5;

  // Judul Leger
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.text(`LEGER NILAI RAPOR — KELAS ${className.toUpperCase()}`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.2;

  const semesterLabel = period?.semester === '2' ? '2 (Genap)' : '1 (Ganjil)';
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    `Tahun Pelajaran: ${period?.academic_year ?? '-'}   |   Semester: ${semesterLabel}   |   Jumlah Santri: ${rows.length}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 4.5;

  // 2. Kalkulasi lebar kolom dinamis agar pas 277mm tanpa menumpuk
  const rankW = 9;
  const nisW = 19;
  const genderW = 8;
  const totalW = 13;
  const avgW = 13;
  const statusW = 15;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  const longestNameWidth = rows.reduce(
    (max, r) => Math.max(max, pdf.getTextWidth(r.student.full_name)),
    pdf.getTextWidth('Nama Santri')
  );
  const maxAllowedNameW = subjects.length >= 10 ? 44 : 56;
  const nameW = Math.max(34, Math.min(maxAllowedNameW, longestNameWidth + 4));

  const fixedSum = rankW + nisW + nameW + genderW + totalW + avgW + statusW;
  const remainingForSubjects = Math.max(40, usableWidth - fixedSum);
  const subjectCount = Math.max(1, subjects.length);
  const subW = remainingForSubjects / subjectCount;

  const headerH = subjects.some((s) => Boolean(s.kitab_name)) ? 10.5 : 8;
  const rowH = 6.2;

  const subjectFontSize =
    subW >= 22 ? 7 : subW >= 16 ? 6.2 : subW >= 12 ? 5.6 : 5;

  const drawTableHeader = (startY: number): number => {
    pdf.setFillColor(15, 82, 40);
    pdf.rect(marginX, startY, usableWidth, headerH, 'F');
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.2);

    let x = marginX;
    const drawHeaderCell = (
      w: number,
      title: string,
      subtitle?: string | null,
      fontSize = 7.2
    ) => {
      pdf.rect(x, startY, w, headerH, 'S');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(fontSize);
      const pad = 1.5;
      const t = fitTextToWidth(pdf, title, w - pad);
      if (subtitle) {
        pdf.text(t, x + w / 2, startY + 4.3, { align: 'center' });
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(Math.max(4.5, fontSize - 1.2));
        pdf.setTextColor(209, 250, 229);
        const sub = fitTextToWidth(pdf, subtitle, w - pad);
        pdf.text(sub, x + w / 2, startY + 8.3, { align: 'center' });
      } else {
        pdf.text(t, x + w / 2, startY + headerH / 2 + 1.1, { align: 'center' });
      }
      x += w;
    };

    drawHeaderCell(rankW, 'Rank');
    drawHeaderCell(nisW, 'NIS');
    drawHeaderCell(nameW, 'Nama Santri');
    drawHeaderCell(genderW, 'L/P');
    for (const sub of subjects) {
      drawHeaderCell(subW, sub.subject_name, sub.kitab_name, subjectFontSize);
    }
    drawHeaderCell(totalW, 'Total');
    drawHeaderCell(avgW, 'Rata2');
    drawHeaderCell(statusW, 'Status');

    return startY + headerH;
  };

  const now = new Date();
  const printStamp = `${String(now.getDate()).padStart(2, '0')}/${String(
    now.getMonth() + 1
  ).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const drawFooter = (pageNum: number) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Dicetak: ${printStamp}`, marginX, pageHeight - 5);
    pdf.text(`Halaman ${pageNum}`, pageWidth - marginX, pageHeight - 5, { align: 'right' });
  };

  let pageNum = 1;
  y = drawTableHeader(y);

  for (let i = 0; i < rows.length; i++) {
    if (y + rowH > pageHeight - marginBottom - 4) {
      drawFooter(pageNum);
      pdf.addPage();
      pageNum += 1;
      y = drawTableHeader(marginTop);
    }

    const row = rows[i];
    const isEven = i % 2 === 1;
    if (isEven) {
      pdf.setFillColor(246, 251, 246);
      pdf.rect(marginX, y, usableWidth, rowH, 'F');
    }

    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.18);

    let x = marginX;
    const textY = y + rowH / 2 + 1;

    // Rank
    pdf.rect(x, y, rankW, rowH, 'S');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(15, 70, 36);
    pdf.text(`#${row.rank}`, x + rankW / 2, textY, { align: 'center' });
    x += rankW;

    // NIS
    pdf.rect(x, y, nisW, rowH, 'S');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(51, 65, 85);
    pdf.text(fitTextToWidth(pdf, row.student.nis, nisW - 1.5), x + nisW / 2, textY, {
      align: 'center',
    });
    x += nisW;

    // Nama Santri
    pdf.rect(x, y, nameW, rowH, 'S');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.setTextColor(15, 23, 42);
    pdf.text(fitTextToWidth(pdf, row.student.full_name, nameW - 2.5), x + 1.5, textY);
    x += nameW;

    // Gender
    pdf.rect(x, y, genderW, rowH, 'S');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.setTextColor(row.student.gender === 'L' ? 3 : 190, row.student.gender === 'L' ? 105 : 24, row.student.gender === 'L' ? 161 : 93);
    pdf.text(row.student.gender, x + genderW / 2, textY, { align: 'center' });
    x += genderW;

    // Nilai tiap mapel
    for (const sub of subjects) {
      const score = row.scoresBySubjectId[sub.id];
      if (score === null) {
        pdf.setFillColor(254, 243, 199);
        pdf.rect(x, y, subW, rowH, 'FD');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);
        pdf.setTextColor(180, 83, 9);
        pdf.text('—', x + subW / 2, textY, { align: 'center' });
      } else {
        const isRed = redThreshold !== null && redThreshold !== undefined && score < redThreshold;
        pdf.rect(x, y, subW, rowH, 'S');
        pdf.setFont('helvetica', isRed ? 'bold' : 'normal');
        pdf.setFontSize(7.2);
        if (isRed) {
          pdf.setTextColor(220, 38, 38);
        } else {
          pdf.setTextColor(15, 23, 42);
        }
        pdf.text(String(score), x + subW / 2, textY, { align: 'center' });
      }
      x += subW;
    }

    // Total
    pdf.setFillColor(232, 244, 232);
    pdf.rect(x, y, totalW, rowH, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(15, 70, 36);
    pdf.text(String(row.total_score), x + totalW / 2, textY, { align: 'center' });
    x += totalW;

    // Rata-rata
    pdf.setFillColor(232, 244, 232);
    pdf.rect(x, y, avgW, rowH, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(15, 82, 40);
    pdf.text(String(row.average_score), x + avgW / 2, textY, { align: 'center' });
    x += avgW;

    // Status
    const complete = subjects.length > 0 && row.filled_count >= subjects.length;
    pdf.rect(x, y, statusW, rowH, 'S');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.6);
    if (complete) {
      pdf.setTextColor(6, 95, 70);
      pdf.text('Lengkap', x + statusW / 2, textY, { align: 'center' });
    } else {
      pdf.setTextColor(180, 83, 9);
      pdf.text(`${row.filled_count}/${subjects.length}`, x + statusW / 2, textY, {
        align: 'center',
      });
    }

    y += rowH;
  }

  drawFooter(pageNum);

  const safeClass = (className || 'Kelas').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const safeYear = (period?.academic_year || '').replace(/[^0-9-]+/g, '-');
  const fileStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  pdf.save(`Leger_Rapor_${safeClass}_${safeYear}_${fileStamp}.pdf`);
}
