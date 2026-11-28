import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';

export async function downloadElementAsPng(element: HTMLElement, fileName: string): Promise<void> {
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 3,
    cacheBust: true,
  });
  const link = document.createElement('a');
  link.download = `${fileName}.png`;
  link.href = dataUrl;
  link.click();
}

/**
 * Generates an exact ID-1 standard (85.60 x 53.98 mm) 2-page PDF (Front & Back) from rendered card DOM nodes.
 */
export async function downloadMemberCardPdf(
  frontElement: HTMLElement,
  backElement: HTMLElement,
  fileName: string
): Promise<void> {
  const [frontPng, backPng] = await Promise.all([
    toPng(frontElement, { quality: 1, pixelRatio: 3, cacheBust: true }),
    toPng(backElement, { quality: 1, pixelRatio: 3, cacheBust: true }),
  ]);

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [85.6, 53.98],
  });

  pdf.addImage(frontPng, 'PNG', 0, 0, 85.6, 53.98);
  pdf.addPage([85.6, 53.98], 'landscape');
  pdf.addImage(backPng, 'PNG', 0, 0, 85.6, 53.98);
  pdf.save(`${fileName}.pdf`);
}

export function exportRowsToCsv(
  headers: string[],
  rows: (string | number)[][],
  fileName: string
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  // UTF-8 BOM for clean Excel compatibility
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportRowsToExcel(
  sheetName: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string
): void {
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

export function exportReportToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string,
  gymInfo: { name: string; address?: string; whatsapp?: string }
): void {
  const pdf = new jsPDF({
    orientation: headers.length > 6 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;

  // Header bar in SUNS GYM black & gold
  pdf.setFillColor(17, 17, 17);
  pdf.rect(0, 0, pageWidth, 24, 'F');
  pdf.setFillColor(212, 175, 55);
  pdf.rect(0, 24, pageWidth, 1.5, 'F');

  pdf.setTextColor(212, 175, 55);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text(gymInfo.name || 'SUNS GYM', margin, 11);

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  const infoLine = [gymInfo.address, gymInfo.whatsapp ? `WA: ${gymInfo.whatsapp}` : ''].filter(Boolean).join(' · ');
  if (infoLine) {
    pdf.text(infoLine, margin, 17);
  }

  pdf.setTextColor(220, 220, 220);
  pdf.setFontSize(8);
  pdf.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`, pageWidth - margin, 11, { align: 'right' });

  // Report title
  let y = 34;
  pdf.setTextColor(17, 17, 17);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(title, margin, y);
  y += 5;
  pdf.setTextColor(100, 100, 100);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(subtitle, margin, y);
  y += 7;

  const usableWidth = pageWidth - margin * 2;
  const colWidth = usableWidth / Math.max(headers.length, 1);

  const drawHeaderRow = (startY: number) => {
    pdf.setFillColor(24, 24, 27);
    pdf.rect(margin, startY, usableWidth, 8, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    headers.forEach((h, idx) => {
      const text = String(h).slice(0, 24);
      pdf.text(text, margin + idx * colWidth + 2, startY + 5.2);
    });
    return startY + 8;
  };

  y = drawHeaderRow(y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);

  rows.forEach((row, rowIdx) => {
    if (y > pageHeight - 16) {
      pdf.addPage();
      y = 14;
      y = drawHeaderRow(y);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
    }

    if (rowIdx % 2 === 1) {
      pdf.setFillColor(248, 247, 244);
      pdf.rect(margin, y, usableWidth, 7, 'F');
    }

    pdf.setTextColor(30, 30, 30);
    row.forEach((cell, idx) => {
      const val = String(cell ?? '-').slice(0, 26);
      pdf.text(val, margin + idx * colWidth + 2, y + 4.8);
    });

    pdf.setDrawColor(230, 228, 222);
    pdf.line(margin, y + 7, margin + usableWidth, y + 7);
    y += 7;
  });

  pdf.save(`${fileName}.pdf`);
}
