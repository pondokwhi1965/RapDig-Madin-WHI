import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { PaperSize } from '../types';

export interface ExportPdfOptions {
  paperSize?: PaperSize;
  onProgress?: (current: number, total: number) => void;
}

const PAPER_DIMENSIONS_MM: Record<PaperSize, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  F4: { width: 215, height: 330 },
};

/**
 * Mengekspor seluruh elemen halaman `.print-page-sheet` di dalam container
 * menjadi satu file PDF sesuai ukuran kertas pilihan (default A4)
 * dengan proses cepat (JPEG terkompresi) dan margin minimal agar tidak boros ruang.
 */
export async function exportReportSheetsToPdf(
  containerEl: HTMLElement,
  fileName: string,
  options?: ExportPdfOptions
): Promise<void> {
  const paperSize: PaperSize = options?.paperSize ?? 'A4';
  const { width: pageWidthMm, height: pageHeightMm } = PAPER_DIMENSIONS_MM[paperSize];

  const sheetNodes = Array.from(
    containerEl.querySelectorAll<HTMLElement>('.print-page-sheet')
  );
  const targets = sheetNodes.length > 0 ? sheetNodes : [containerEl];

  const prevZoom = containerEl.style.zoom;
  const prevTransform = containerEl.style.transform;
  containerEl.style.zoom = '1';
  containerEl.style.transform = 'none';

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: paperSize === 'A4' ? 'a4' : [pageWidthMm, pageHeightMm],
      compress: true,
    });

    // Margin tipis 2 mm karena setiap .print-page-sheet sudah memiliki padding internal
    const marginMm = 2;
    const maxRenderWidthMm = pageWidthMm - marginMm * 2;
    const maxRenderHeightMm = pageHeightMm - marginMm * 2;

    for (let i = 0; i < targets.length; i += 1) {
      options?.onProgress?.(i + 1, targets.length);
      const node = targets[i];

      const dataUrl = await toJpeg(node, {
        pixelRatio: 1.5,
        quality: 0.92,
        backgroundColor: '#ffffff',
        cacheBust: false,
      });

      const imgProps = pdf.getImageProperties(dataUrl);
      const ratio = Math.min(
        maxRenderWidthMm / imgProps.width,
        maxRenderHeightMm / imgProps.height
      );
      const renderW = imgProps.width * ratio;
      const renderH = imgProps.height * ratio;
      const offsetX = (pageWidthMm - renderW) / 2;
      const offsetY = marginMm;

      if (i > 0) {
        pdf.addPage([pageWidthMm, pageHeightMm], 'portrait');
      }
      pdf.addImage(dataUrl, 'JPEG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');
    }

    pdf.save(fileName);
  } finally {
    containerEl.style.zoom = prevZoom;
    containerEl.style.transform = prevTransform;
  }
}
