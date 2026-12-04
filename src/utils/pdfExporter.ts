import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

/**
 * Mengekspor seluruh elemen halaman `.print-page-sheet` di dalam container
 * menjadi satu file PDF A4 dan langsung mengunduhnya ke perangkat pengguna.
 */
export async function exportReportSheetsToPdf(
  containerEl: HTMLElement,
  fileName: string
): Promise<void> {
  const sheetNodes = Array.from(
    containerEl.querySelectorAll<HTMLElement>('.print-page-sheet')
  );
  const targets = sheetNodes.length > 0 ? sheetNodes : [containerEl];

  const prevZoom = containerEl.style.zoom;
  containerEl.style.zoom = '1';

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const marginMm = 6;
    const maxRenderWidthMm = pageWidthMm - marginMm * 2;
    const maxRenderHeightMm = pageHeightMm - marginMm * 2;

    for (let i = 0; i < targets.length; i += 1) {
      const node = targets[i];
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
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
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');
    }

    pdf.save(fileName);
  } finally {
    containerEl.style.zoom = prevZoom;
  }
}
