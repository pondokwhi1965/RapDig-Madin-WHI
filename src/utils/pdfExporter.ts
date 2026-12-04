import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { PaperSize } from '../types';

export interface ExportPdfOptions {
  paperSize?: PaperSize;
  onProgress?: (current: number, total: number) => void;
}

const PAPER_DIMENSIONS_MM: Record<PaperSize, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  F4: { width: 215, height: 330 },
};

function overlaySearchableTextLayer(
  pdf: jsPDF,
  node: HTMLElement,
  offsetXMm: number,
  offsetYMm: number,
  renderWMm: number,
  renderHMm: number
): void {
  const nodeRect = node.getBoundingClientRect();
  if (nodeRect.width <= 0 || nodeRect.height <= 0) return;

  const scaleX = renderWMm / nodeRect.width;
  const scaleY = renderHMm / nodeRect.height;

  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();

  while (current) {
    const raw = current.nodeValue ?? '';
    const trimmed = raw.replace(/\s+/g, ' ').trim();
    const parent = current.parentElement;

    if (trimmed && parent) {
      const style = window.getComputedStyle(parent);
      if (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.opacity !== '0'
      ) {
        try {
          const range = document.createRange();
          range.selectNodeContents(current);
          const rects = range.getClientRects();
          const rect = rects.length > 0 ? rects[0] : range.getBoundingClientRect();

          if (rect.width > 0 && rect.height > 0) {
            const fontSizePx = parseFloat(style.fontSize) || 12;
            const fontSizePt = Math.max(4, Math.min(48, fontSizePx * scaleY * 2.83465));
            const xMm = offsetXMm + Math.max(0, rect.left - nodeRect.left) * scaleX;
            const baselineMm =
              offsetYMm +
              Math.max(0, rect.bottom - nodeRect.top) * scaleY -
              fontSizePx * scaleY * 0.18;

            pdf.setFont('helvetica', Number(style.fontWeight) >= 600 ? 'bold' : 'normal');
            pdf.setFontSize(fontSizePt);
            pdf.text(trimmed, xMm, baselineMm, {
              renderingMode: 'invisible',
              maxWidth: Math.max(10, (nodeRect.right - rect.left) * scaleX),
            });
          }
        } catch {
          // Ignore individual text node measurement errors so export stays resilient
        }
      }
    }

    current = walker.nextNode();
  }
}

async function renderSheetsToJsPdf(
  targets: HTMLElement[],
  paperSize: PaperSize,
  pixelRatio: number,
  onStepDone?: () => void
): Promise<jsPDF> {
  const { width: pageWidthMm, height: pageHeightMm } = PAPER_DIMENSIONS_MM[paperSize];
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: paperSize === 'A4' ? 'a4' : [pageWidthMm, pageHeightMm],
    compress: true,
  });

  for (let i = 0; i < targets.length; i += 1) {
    const node = targets[i];
    const dataUrl = await toPng(node, {
      pixelRatio,
      backgroundColor: '#ffffff',
      cacheBust: false,
    });

    const imgProps = pdf.getImageProperties(dataUrl);
    const ratio = Math.min(pageWidthMm / imgProps.width, pageHeightMm / imgProps.height);
    const renderW = imgProps.width * ratio;
    const renderH = imgProps.height * ratio;
    const offsetX = (pageWidthMm - renderW) / 2;

    if (i > 0) {
      pdf.addPage([pageWidthMm, pageHeightMm], 'portrait');
    }
    pdf.addImage(dataUrl, 'PNG', offsetX, 0, renderW, renderH, undefined, 'MEDIUM');
    overlaySearchableTextLayer(pdf, node, offsetX, 0, renderW, renderH);
    onStepDone?.();
  }

  return pdf;
}

function temporarilyResetContainerAndBorders(
  containerEl: HTMLElement,
  targets: HTMLElement[]
): () => void {
  const prevZoom = containerEl.style.zoom;
  const prevTransform = containerEl.style.transform;
  containerEl.style.zoom = '1';
  containerEl.style.transform = 'none';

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

  return () => {
    for (const item of savedStyles) {
      item.node.style.border = item.border;
      item.node.style.borderRadius = item.borderRadius;
      item.node.style.boxShadow = item.boxShadow;
    }
    containerEl.style.zoom = prevZoom;
    containerEl.style.transform = prevTransform;
  };
}

/**
 * Mengekspor seluruh elemen halaman `.print-page-sheet` di dalam container
 * menjadi satu file PDF sesuai ukuran kertas pilihan (default A4).
 */
export async function exportReportSheetsToPdf(
  containerEl: HTMLElement,
  fileName: string,
  options?: ExportPdfOptions
): Promise<void> {
  const paperSize: PaperSize = options?.paperSize ?? 'A4';
  const sheetNodes = Array.from(
    containerEl.querySelectorAll<HTMLElement>('.print-page-sheet')
  );
  const targets = sheetNodes.length > 0 ? sheetNodes : [containerEl];

  const restore = temporarilyResetContainerAndBorders(containerEl, targets);
  const pixelRatio = targets.length <= 6 ? 3 : 2.5;
  let doneCount = 0;

  try {
    const pdf = await renderSheetsToJsPdf(targets, paperSize, pixelRatio, () => {
      doneCount += 1;
      options?.onProgress?.(doneCount, targets.length);
    });
    pdf.save(fileName);
  } finally {
    restore();
  }
}

/**
 * Mengekspor tiap grup santri (`[data-student-group]`) menjadi file PDF individual
 * lalu membungkus semuanya ke dalam satu arsip `.zip` dan langsung mengunduhnya.
 */
export async function exportReportBatchToZip(
  containerEl: HTMLElement,
  zipFileName: string,
  options?: ExportPdfOptions
): Promise<void> {
  const paperSize: PaperSize = options?.paperSize ?? 'A4';
  const groupNodes = Array.from(
    containerEl.querySelectorAll<HTMLElement>('[data-student-group]')
  );
  const allSheets = Array.from(
    containerEl.querySelectorAll<HTMLElement>('.print-page-sheet')
  );

  const restore = temporarilyResetContainerAndBorders(containerEl, allSheets);
  const zip = new JSZip();

  try {
    const totalGroups = groupNodes.length;
    for (let i = 0; i < totalGroups; i += 1) {
      options?.onProgress?.(i + 1, totalGroups);
      const group = groupNodes[i];
      const sheets = Array.from(group.querySelectorAll<HTMLElement>('.print-page-sheet'));
      if (sheets.length === 0) continue;

      const fileName =
        group.dataset.studentFilename || `Rapor_Santri_${i + 1}.pdf`;
      const pdf = await renderSheetsToJsPdf(sheets, paperSize, 2);
      const blob = pdf.output('blob');
      zip.file(fileName, blob);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = zipFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } finally {
    restore();
  }
}
