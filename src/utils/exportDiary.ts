import { jsPDF } from 'jspdf';
import {
  ConversationSummary,
  DiaryEntry,
  DiaryMemory,
  DiarySettings,
} from '../types/diary';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportDiaryAsText(entries: DiaryEntry[]) {
  const sorted = [...entries].sort((a, b) => a.displayTimestamp - b.displayTimestamp);
  const lines: string[] = [
    "TOM RIDDLE'S DIARY — ARCHIVAL TRANSCRIPT",
    `Exported on ${new Date().toLocaleString('en-GB')}`,
    '====================================================\n',
  ];

  for (const entry of sorted) {
    const stamp = new Date(entry.displayTimestamp).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const authorLabel = entry.author === 'tom' ? 'T. M. Riddle' : 'Keeper';
    lines.push(`[Page ${entry.pageNumber} · ${stamp} · ${authorLabel}]`);
    lines.push(entry.content);
    lines.push('');
  }

  downloadBlob(
    new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
    `tom-riddles-diary-${Date.now()}.txt`,
  );
}

export function exportDiaryAsJson(params: {
  entries: DiaryEntry[];
  memories: DiaryMemory[];
  summaries: ConversationSummary[];
  settings: DiarySettings;
}) {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    entries: params.entries,
    memories: params.memories,
    summaries: params.summaries,
    settings: params.settings,
  };
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
    `tom-riddles-diary-backup-${Date.now()}.json`,
  );
}

export function exportDiaryAsPdf(entries: DiaryEntry[]) {
  const sorted = [...entries].sort((a, b) => a.displayTimestamp - b.displayTimestamp);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;

  const paintParchment = () => {
    doc.setFillColor(238, 226, 202);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setDrawColor(196, 178, 144);
    doc.setLineWidth(0.3);
    doc.rect(8, 8, pageWidth - 16, pageHeight - 16);
  };

  paintParchment();
  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(36, 28, 22);
  doc.text("Tom Riddle's Diary", pageWidth / 2, 34, { align: 'center' });

  doc.setFont('times', 'italic');
  doc.setFontSize(10);
  doc.setTextColor(92, 74, 56);
  doc.text(`Archival Edition · ${sorted.length} Entries`, pageWidth / 2, 42, { align: 'center' });

  let y = 56;
  let pdfPageNum = 1;

  for (const entry of sorted) {
    const stamp = new Date(entry.displayTimestamp).toLocaleString('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const header = `${entry.author === 'tom' ? 'T. M. Riddle' : 'Writer'} · ${stamp}`;
    const wrapped = doc.splitTextToSize(entry.content, maxWidth) as string[];
    const neededHeight = 7 + wrapped.length * 5.2 + 6;

    if (y + neededHeight > pageHeight - 18) {
      doc.setFont('times', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(120, 102, 82);
      doc.text(String(pdfPageNum), pageWidth / 2, pageHeight - 10, { align: 'center' });
      doc.addPage();
      pdfPageNum++;
      paintParchment();
      y = 20;
    }

    doc.setFont('times', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(112, 92, 70);
    doc.text(header, margin, y);
    y += 5.5;

    doc.setFont('times', entry.author === 'tom' ? 'italic' : 'normal');
    doc.setFontSize(11);
    if (entry.author === 'tom') {
      doc.setTextColor(22, 36, 28);
    } else {
      doc.setTextColor(40, 28, 20);
    }

    for (const line of wrapped) {
      if (y > pageHeight - 18) {
        doc.setFont('times', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(120, 102, 82);
        doc.text(String(pdfPageNum), pageWidth / 2, pageHeight - 10, { align: 'center' });
        doc.addPage();
        pdfPageNum++;
        paintParchment();
        y = 20;
        doc.setFont('times', entry.author === 'tom' ? 'italic' : 'normal');
        doc.setFontSize(11);
        if (entry.author === 'tom') {
          doc.setTextColor(22, 36, 28);
        } else {
          doc.setTextColor(40, 28, 20);
        }
      }
      doc.text(line, margin, y);
      y += 5.2;
    }
    y += 5;
  }

  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(120, 102, 82);
  doc.text(String(pdfPageNum), pageWidth / 2, pageHeight - 10, { align: 'center' });

  doc.save(`tom-riddles-diary-${Date.now()}.pdf`);
}
