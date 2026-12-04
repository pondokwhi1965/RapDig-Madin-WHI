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
 * menjadi satu file PDF sesuai ukuran kertas pilihan (default A4),
 * tanpa frame margin luar dan beresolusi tinggi agar tetap tajam saat di-zoom.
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

  // Simpan & bersihkan frame border/radius sementara agar PDF bebas frame margin luar
  const savedStyles = targets.map((node) => ({
    node,
    border: node.style.border,
    borderRadius: node.style.borderRadius,
    boxShadow: node.style.boxShadow,
  }));

  for (const item of savedStyles) {
    item.node.style.border = 'none';
    item.node.style.borderRadius = '0';
    item.node.style.boxShadow = 'none';
  }

  // Gunakan resolusi tinggi (2.5x) untuk dokumen satuan/sedikit agar sangat tajam saat di-zoom,
  // dan 2.0x untuk paket massal besar agar tetap cepat dan ringan di memori.
  const pixelRatio = targets.length <= 6 ? 2.5 : 2;

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: paperSize === 'A4' ? 'a4' : [pageWidthMm, pageHeightMm],
      compress: true,
    });

    for (let i = 0; i < targets.length; i += 1) {
      options?.onProgress?.(i + 1, targets.length);
      const node = targets[i];

      const dataUrl = await toJpeg(node, {
        pixelRatio,
        quality: 0.96,
        backgroundColor: '#ffffff',
        cacheBust: false,
      });

      const imgProps = pdf.getImageProperties(dataUrl);
      const ratio = Math.min(pageWidthMm / imgProps.width, pageHeightMm / imgProps.height);
      const renderW = imgProps.width * ratio;
      const renderH = imgProps.height * ratio;
      const offsetX = (pageWidthMm - renderW) / 2;
      const offsetY = 0;

      if (i > 0) {
        pdf.addPage([pageWidthMm, pageHeightMm], 'portrait');
      }
      pdf.addImage(dataUrl, 'JPEG', offsetX, offsetY, renderW, renderH, undefined, 'FAST');
    }

    pdf.save(fileName);
  } finally {
    for (const item of savedStyles) {
      item.node.style.border = item.border;
      item.node.style.borderRadius = item.borderRadius;
      item.node.style.boxShadow = item.boxShadow;
    }
    containerEl.style.zoom = prevZoom;
    containerEl.style.transform = prevTransform;
  }
}
